"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { useSession, signOut } from "next-auth/react";
import { Link, useRouter } from "@/i18n/routing";
import { motion, useScroll } from "motion/react";
import { BrandMark } from "@/components/brand-mark";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Spinner } from "@/components/ui/spinner";
import { LogOut, Settings, Menu, Home, Bell } from "lucide-react";
import { cn, formatName, getInitials } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useLocale, useTranslations } from "next-intl";
import { ROUTES } from "@/constants/routest";
import { LanguageSwitcher } from "../language-switcher/language-switcher";
import useSWR from "swr";
import { ModeToggle } from "../theme/mode-toggle";

type ReminderType = "DUE_IN_3_DAYS" | "DUE_TOMORROW" | "DUE_TODAY" | "OVERDUE";

interface NavbarNotification {
  id: string;
  type: ReminderType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  issue?: {
    number: number;
    title: string;
    project: {
      id: string;
      projectKey: string;
    };
  } | null;
}

interface NotificationsResponse {
  notifications: NavbarNotification[];
  unreadCount: number;
}

export const Navbar = ({ variant = "app" }: { variant?: "site" | "app" }) => {
  const { scrollYProgress } = useScroll();
  const fetcher = (url: string) => fetch(url).then((res) => res.json());

  const { data: session, status } = useSession();
  const router = useRouter();

  const { data: user } = useSWR(session?.user ? "/api/profile" : null, fetcher);
  const { data: notificationsData, mutate: mutateNotifications } = useSWR<NotificationsResponse>(
    session?.user ? "/api/notifications" : null,
    fetcher,
    {
      // Bildirimler günde bir çalışan hatırlatma işiyle oluşur; 5 sn'de bir sorgulamak
      // her açık sekme için dakikada 12 istek demekti. Sekmeye dönünce de yenilenir.
      refreshInterval: 60_000,
      revalidateOnFocus: true,
      dedupingInterval: 10_000,
    },
  );

  const t = useTranslations("Navbar");
  const tNotif = useTranslations("Notifications");

  // Bildirim metni, kaydedildiği dilde değil o anki arayüz dilinde gösterilir.
  // Görev bilgisi yoksa (silinmiş vb.) veritabanındaki metne düşülür.
  const notificationText = (n: NavbarNotification) => {
    if (!n.issue) return { title: n.title, message: n.message };
    const code = `${n.issue.project.projectKey}-${n.issue.number}`;
    return {
      title: tNotif(`reminder.${n.type}.title`),
      message: tNotif(`reminder.${n.type}.message`, { code }),
    };
  };
  const locale = useLocale();

  // Arayüz dili kayıtlı tercihten farklıysa kaydet: bildirimler ve e-postalar
  // sunucuda üretildiği için kullanıcının dilini veritabanından okur.
  const userLocale: string | undefined = user?.locale;
  useEffect(() => {
    if (!userLocale || userLocale === locale) return;
    void fetch("/api/profile/locale", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale }),
    }).catch(() => {});
  }, [userLocale, locale]);

  const initials = getInitials(session?.user.name, session?.user.email);
  const name = formatName(session?.user.name);

  const navLinks = [{ name: t("links.home"), href: "/", icon: Home }];

  const displayImage = user?.image || session?.user?.image;
  const notifications = notificationsData?.notifications || [];
  const unreadCount = notificationsData?.unreadCount || 0;

  const formatNotificationTime = (value: string) => {
    const createdAt = new Date(value);
    const diffMs = createdAt.getTime() - Date.now();
    const diffHours = Math.round(diffMs / (1000 * 60 * 60));

    if (Math.abs(diffHours) < 24) {
      return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
        diffHours,
        "hour",
      );
    }

    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
    return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
      diffDays,
      "day",
    );
  };

  const markNotificationAsRead = async (notificationId?: string) => {
    await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        notificationId ? { notificationId } : { markAll: true },
      ),
    });
    mutateNotifications();
  };

  // Tüm üst bar kontrolleri aynı aileden: 40px yuvarlak hap, ince kenar, üzerine gelince yarım adım yukarı.
  const pill =
    "inline-flex h-10 items-center justify-center rounded-full border border-border bg-transparent text-foreground transition-[transform,background-color,border-color] duration-150 hover:-translate-y-0.5 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--thread)] active:translate-y-0";
  const isSite = variant === "site";
  const brandHref = session?.user ? ROUTES.MAIN : ROUTES.HOME;

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b border-border/70 backdrop-blur-md",
        isSite
          ? "bg-[color-mix(in_oklab,var(--paper)_82%,transparent)]"
          : "bg-[color-mix(in_oklab,var(--background)_85%,transparent)]",
      )}
    >
      <nav
        className={cn(
          "flex h-16 items-center justify-between gap-4",
          isSite ? "mx-auto w-full max-w-6xl px-6" : "px-4 sm:px-6 lg:px-8",
        )}
      >
        {/* Marka: uygulamada masaüstünde kenar çubuğunda durduğu için burada yalnız mobilde görünür */}
        <Link
          href={brandHref}
          aria-label="Planora"
          className={cn(
            "rounded-lg text-foreground transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--thread)]",
            !isSite && "md:invisible",
          )}
        >
          <BrandMark />
        </Link>

        <div className="flex items-center justify-end gap-2 sm:gap-2.5">
          <div className="hidden md:block">
            <LanguageSwitcher />
          </div>

          <div className="hidden sm:block">
            <ModeToggle />
          </div>

          {status === "loading" ? (
            <div className="flex h-10 items-center gap-2 px-2 text-sm text-muted-foreground">
              <Spinner className="size-4 animate-spin text-muted-foreground" />
              <span className="sr-only">{t("auth.loading")}</span>
            </div>
          ) : session?.user ? (
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    aria-label={t("aria.notifications")}
                    className={cn(pill, "relative w-10 text-muted-foreground hover:text-foreground")}
                  >
                    <Bell className="h-[18px] w-[18px]" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-[var(--thread)] px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-[#10262b] ring-2 ring-background">
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </span>
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-80 rounded-2xl border-border bg-popover p-0 text-popover-foreground shadow-[0_24px_48px_-24px_rgba(36,43,52,0.45)]"
                  sideOffset={10}
                >
                  <DropdownMenuLabel className="flex items-center justify-between gap-3 p-4">
                    <div>
                      <div className="font-display text-xl font-extrabold leading-none [font-stretch:72%]">
                        {t("notifications.title")}
                      </div>
                      <div className="mt-1 text-xs font-normal text-muted-foreground">
                        {unreadCount > 0
                          ? t("notifications.unreadCount", { count: unreadCount })
                          : t("notifications.empty")}
                      </div>
                    </div>
                    {unreadCount > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 rounded-full px-3 text-xs"
                        onClick={() => markNotificationAsRead()}
                      >
                        {t("notifications.markAll")}
                      </Button>
                    )}
                  </DropdownMenuLabel>

                  <DropdownMenuSeparator className="m-0 bg-border" />

                  <div className="max-h-96 overflow-y-auto p-2">
                    {notifications.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
                        {t("notifications.empty")}
                      </div>
                    ) : (
                      notifications.map((notification) => (
                        <button
                          key={notification.id}
                          type="button"
                          className={cn(
                            "w-full rounded-xl px-3 py-3 text-left transition-colors hover:bg-accent",
                            notification.isRead ? "opacity-80" : "bg-accent/40",
                          )}
                          onClick={async () => {
                            await markNotificationAsRead(notification.id);
                            if (notification.issue?.project?.id) {
                              router.push(`/main/projects/${notification.issue.project.id}`);
                            }
                          }}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1">
                              <p className="text-sm font-medium text-foreground">
                                {notificationText(notification).title}
                              </p>
                              <p className="text-xs leading-5 text-muted-foreground">
                                {notificationText(notification).message}
                              </p>
                              {notification.issue?.title && (
                                <p className="text-xs font-medium text-foreground/80">
                                  <span className="font-mono text-muted-foreground">
                                    {notification.issue.project.projectKey}-{notification.issue.number}
                                  </span>{" "}
                                  {notification.issue.title}
                                </p>
                              )}
                            </div>
                            {!notification.isRead && (
                              <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--thread)]" />
                            )}
                          </div>
                          <div className="mt-2 text-[11px] text-muted-foreground">
                            {formatNotificationTime(notification.createdAt)}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    aria-label={t("aria.userMenu")}
                    className="group relative h-10 w-10 cursor-pointer overflow-hidden rounded-full ring-2 ring-border transition-[box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:ring-[var(--thread)] focus-visible:outline-none focus-visible:ring-[var(--thread)] active:translate-y-0"
                  >
                    <Avatar className="h-full w-full">
                      <AvatarImage
                        src={displayImage || undefined}
                        alt={session.user.name || "User Avatar"}
                        className="object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <AvatarFallback className="bg-muted text-xs font-semibold text-muted-foreground">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                  align="end"
                  className="w-64 rounded-2xl border-border bg-popover p-1.5 text-popover-foreground shadow-[0_24px_48px_-24px_rgba(36,43,52,0.45)] md:w-72"
                  sideOffset={10}
                >
                  <DropdownMenuLabel className="p-2.5">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-10 w-10">
                        <AvatarImage
                          src={displayImage || undefined}
                          alt={session.user.name || "User Avatar"}
                          referrerPolicy="no-referrer"
                        />
                        <AvatarFallback className="bg-muted text-sm font-semibold text-muted-foreground">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate text-sm font-bold leading-tight text-foreground">
                          {user?.name || name || "User"}
                        </span>
                        <span className="truncate text-xs font-normal text-muted-foreground">
                          {session.user.email}
                        </span>
                      </div>
                    </div>
                  </DropdownMenuLabel>

                  <DropdownMenuSeparator className="bg-border" />

                  <DropdownMenuItem
                    className="flex cursor-pointer items-center gap-2 rounded-lg focus:bg-accent focus:text-accent-foreground"
                    onSelect={() => router.push(ROUTES.PROFILE)}
                  >
                    <Settings className="h-4 w-4 text-muted-foreground" />
                    <span>{t("auth.profile")}</span>
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    className="flex cursor-pointer items-center gap-2 rounded-lg text-red-600 focus:bg-red-100 focus:text-red-600 dark:focus:bg-red-900/20"
                    onSelect={() => signOut({ callbackUrl: `/${locale}` })}
                  >
                    <LogOut className="h-4 w-4 text-red-600" />
                    <span>{t("auth.signOut")}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <button
              type="button"
              onClick={() => router.push(ROUTES.SIGN_IN)}
              className="inline-flex h-10 items-center justify-center rounded-full bg-slate-ink px-5 text-sm font-semibold text-paper transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--thread)] focus-visible:ring-offset-2 active:translate-y-0"
            >
              {t("auth.signIn")}
            </button>
          )}

          <div className="md:hidden">
            <Sheet>
              <SheetTrigger asChild>
                <button type="button" aria-label={t("aria.openMenu")} className={cn(pill, "w-10 text-muted-foreground")}>
                  <Menu className="h-5 w-5" />
                </button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[280px] border-l-border bg-background sm:w-[320px]">
                <SheetHeader>
                  <SheetTitle className="text-foreground">
                    <BrandMark />
                  </SheetTitle>
                </SheetHeader>

                <div className="mt-4 flex w-full flex-col gap-2 px-4">
                  <div className="mb-4 flex items-center justify-start gap-2.5">
                    <LanguageSwitcher />
                    <ModeToggle />
                  </div>

                  {navLinks.map((link) => (
                    <Button
                      key={link.href}
                      variant="ghost"
                      className="h-11 justify-start rounded-xl px-4 text-base font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                      onClick={() => router.push(session?.user ? ROUTES.MAIN : ROUTES.HOME)}
                    >
                      <link.icon className="mr-3 h-5 w-5" />
                      {link.name}
                    </Button>
                  ))}

                  <div className="my-4 border-t border-border" />

                  {session?.user ? (
                    <>
                      <div className="flex items-center gap-3 rounded-xl bg-muted/50 p-3">
                        <Avatar className="h-9 w-9">
                          <AvatarImage src={displayImage || undefined} alt="User Avatar" />
                          <AvatarFallback className="bg-muted text-xs font-semibold text-muted-foreground">
                            {initials}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex min-w-0 flex-col">
                          <span className="truncate text-sm font-bold leading-tight text-foreground">
                            {user?.name || name || "User"}
                          </span>
                          <span className="truncate text-xs text-muted-foreground">{session.user.email}</span>
                        </div>
                      </div>

                      <Button
                        variant="ghost"
                        className="h-11 justify-start rounded-xl px-4 text-base font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                        onClick={() => router.push(ROUTES.PROFILE)}
                      >
                        <Settings className="mr-3 h-5 w-5" />
                        {t("auth.profile")}
                      </Button>

                      <Button
                        variant="ghost"
                        className="mt-2 h-11 justify-start rounded-xl px-4 text-base font-medium text-red-600 transition-colors hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-900/20"
                        onClick={() => signOut({ callbackUrl: `/${locale}` })}
                      >
                        <LogOut className="mr-3 h-5 w-5 text-red-600" />
                        {t("auth.signOut")}
                      </Button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => router.push(ROUTES.SIGN_IN)}
                      className="inline-flex h-11 w-full items-center justify-center rounded-full bg-slate-ink text-base font-semibold text-paper transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0"
                    >
                      {t("auth.signIn")}
                    </button>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </nav>

      {/* Hikâyenin ipliği: ana sayfada kaydırma ilerlemesini barın alt kenarında çizer */}
      {isSite && (
        <motion.span
          aria-hidden
          className="absolute inset-x-0 -bottom-px h-[2px] origin-left bg-[var(--thread)]"
          style={{ scaleX: scrollYProgress }}
        />
      )}
    </header>
  );
};

export default Navbar;
