import type { AuthOptions } from "next-auth";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { db } from "./prisma";
import { checkRateLimit, resetRateLimit } from "./rateLimiter";
import { headers } from "next/headers";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      hasPassword: boolean;
      sid?: string;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    sessionVersion?: number;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    hasPassword: boolean;
    sid?: string;
  }
}

class SessionRevokedError extends Error {
  constructor() {
    super("Session revoked: password was changed or the device was signed out.");
  }
}

const SESSION_TOUCH_MS = 5 * 60 * 1000;

/** Girişin yapıldığı cihaz bilgisi (tarayıcı ve IP); alınamazsa boş döner. */
async function requestMeta() {
  try {
    const h = await headers();
    return {
      userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
      ip: h.get("x-forwarded-for")?.split(",")[0]?.trim().slice(0, 64) ?? null,
    };
  } catch {
    return { userAgent: null, ip: null };
  }
}

const prismaAdapter = PrismaAdapter(db);
type LinkAccountInput = Parameters<NonNullable<typeof prismaAdapter.linkAccount>>[0];

export const authOptions: AuthOptions = {
  adapter: {
    ...prismaAdapter,
    // GitHub, token yanıtında `refresh_token_expires_in` da döndürür; Account tablosunda
    // bu sütun yok ve Prisma bilinmeyen alanı reddeder. Kaydetmeden önce çıkarılır.
    linkAccount: (account: LinkAccountInput) => {
      const { refresh_token_expires_in: _drop, ...rest } = account as LinkAccountInput & {
        refresh_token_expires_in?: number;
      };
      void _drop;
      return prismaAdapter.linkAccount!(rest as LinkAccountInput);
    },
  },
  session: { strategy: "jwt" },
  pages: { signIn: "/sign-in" },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      allowDangerousEmailAccountLinking: true,
    }),
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      // Aynı e-postayla açılmış hesaba bağlanır; bu yüzden signIn callback'i
      // e-postanın GitHub'da doğrulanmış olduğunu şart koşar.
      allowDangerousEmailAccountLinking: true,
    }),
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        if (
          typeof credentials.email !== "string" ||
          typeof credentials.password !== "string"
        ) {
          return null;
        }

        // Şifre deneme yanılmasına karşı: e-posta başına 15 dakikada 10 deneme.
        const limitKey = `login:${credentials.email.toLowerCase()}`;
        const limit = await checkRateLimit(
          limitKey,
          10,
          15 * 60 * 1000,
        );
        if (limit.limited) {
          throw new Error("Çok fazla başarısız deneme. Lütfen 15 dakika sonra tekrar deneyin.");
        }

        const user = await db.user.findUnique({
          where: { email: credentials.email },
          select: {
            id: true,
            email: true,
            name: true,
            image: true,
            password: true,
            emailVerified: true,
          },
        });

        if (!user || !user.password) return null;

        const ok = await bcrypt.compare(credentials.password, user.password);
        if (!ok) return null;
        if (!user.emailVerified) {
          throw new Error("Lütfen önce e-posta adresinizi doğrulayın.");
        }

        // Başarılı girişte sayaç sıfırlanır; yalnızca hatalı denemeler sayılır.
        resetRateLimit(limitKey);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ account, user }) {
      if (account?.provider !== "github") return true;
      // GitHub e-postaları doğrulanmamış olabilir. Doğrulanmamış bir adresle giriş,
      // aynı e-postalı başka bir hesabın ele geçirilmesine yol açar; bu yüzden reddedilir.
      if (!account.access_token) {
        console.warn("[github-login] reddedildi: access token yok");
        return false;
      }
      if (!user.email) {
        console.warn("[github-login] reddedildi: GitHub hesabından e-posta alınamadı (user:email izni?)");
        return false;
      }
      try {
        const res = await fetch("https://api.github.com/user/emails", {
          headers: {
            Authorization: `Bearer ${account.access_token}`,
            Accept: "application/vnd.github+json",
          },
        });
        if (!res.ok) {
          console.warn(`[github-login] reddedildi: /user/emails ${res.status} döndü`);
          return false;
        }
        const emails = (await res.json()) as { email: string; verified: boolean }[];
        const mine = user.email.toLowerCase();
        const ok = emails.some((e) => e.verified && e.email.toLowerCase() === mine);
        if (!ok) console.warn("[github-login] reddedildi: profildeki e-posta GitHub'da doğrulanmış değil");
        return ok;
      } catch (e) {
        console.warn("[github-login] reddedildi: e-posta kontrolü hata verdi", e instanceof Error ? e.message : e);
        return false;
      }
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.name = user.name;
        token.email = user.email;
        token.image = user.image;
      }

      if (!token.id) {
        throw new Error("User not found in database.");
      }

      try {
        const dbUser = await db.user.findUnique({
          where: { id: token.id as string },
          select: {
            id: true,
            password: true,
            name: true,
            email: true,
            image: true,
            sessionVersion: true,
          },
        });

        if (!dbUser) {
          throw new Error("User not found in database.");
        }

        if (user) {
          // Yeni giriş: oturum, kullanıcının o anki oturum sürümüne bağlanır.
          token.sessionVersion = dbUser.sessionVersion;
        } else if ((token.sessionVersion ?? 0) !== dbUser.sessionVersion) {
          // Şifre değişmiş: bu oturum eski sürümde kaldı. Hata fırlatmak NextAuth'un
          // oturum çerezini silmesini sağlar, yani kullanıcı bu cihazda çıkış yapmış olur.
          throw new SessionRevokedError();
        }

        // Cihaz kaydı: yeni girişte (ya da bu özellikten önce açılmış oturumda) kayıt açılır;
        // kayıt başka cihazdan silindiyse bu oturum da geçersiz olur.
        if (user || !token.sid) {
          const created = await db.userSession.create({
            data: { userId: dbUser.id, ...(await requestMeta()) },
            select: { id: true },
          });
          token.sid = created.id;
        } else {
          const row = await db.userSession.findUnique({
            where: { id: token.sid },
            select: { lastActive: true },
          });
          if (!row) throw new SessionRevokedError();
          if (Date.now() - row.lastActive.getTime() > SESSION_TOUCH_MS) {
            await db.userSession.update({ where: { id: token.sid }, data: { lastActive: new Date() } });
          }
        }

        token.name = dbUser.name;
        token.email = dbUser.email;
        token.image = dbUser.image;
        token.hasPassword = !!dbUser.password;
      } catch (error) {
        if (error instanceof SessionRevokedError) throw error;
        console.error("JWT oturum kontrolü veritabanı hatası:", error);
        throw new Error("User not found in database.");
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && token?.id) {
        session.user.id = token.id as string;
        session.user.name = token.name;
        session.user.email = token.email;
        session.user.image = token.image;
        session.user.hasPassword = token.hasPassword as boolean;
        session.user.sid = token.sid;
      }
      return session;
    },
    async redirect({ url, baseUrl }) {
      // Giriş sonrası istenen sayfaya (ör. davet linki) dönülür; sadece site içi adreslere izin verilir.
      if (url.startsWith("/") && !url.startsWith("//")) return `${baseUrl}${url}`;
      try {
        if (new URL(url).origin === baseUrl) return url;
      } catch {
        // geçersiz URL: varsayılana düş
      }
      return baseUrl;
    },
  },
};
