import { vi, beforeEach } from "vitest";
import { db, getServerSession } from "./mocks";

// Gerçek veritabanı ve NextAuth yerine sahte (mock) sürümler kullanılır.
vi.mock("@/lib/prisma", () => ({ db }));
vi.mock("@/lib/auth-options", () => ({ authOptions: {} }));
vi.mock("next-auth", () => ({ getServerSession }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

beforeEach(() => {
  vi.clearAllMocks();
  db.userSession.create.mockResolvedValue({ id: "sid-1" });
  db.userSession.findUnique.mockResolvedValue({ lastActive: new Date() });
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
});
