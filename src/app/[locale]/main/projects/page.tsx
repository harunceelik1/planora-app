"use client";

import useSWR from "swr";
import { Link } from "@/i18n/routing";
import { Spinner } from "@/components/ui/spinner";
import { ProjectList } from "@/features/components/project/project-list";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";
import { ROUTES } from "@/constants/routest";

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.error || "Veri çekilirken bir hata oluştu.");
  }
  return res.json();
};

export default function Projects() {
  const t = useTranslations("Projects");
  const {
    data: projects,
    error,
    isLoading,
  } = useSWR("/api/project", fetcher, {
    revalidateOnFocus: true,
  });

  // ⭐ Tam ekran, ortalanmış profesyonel yükleme ekranı (Önceki sayfa ile aynı tasarım)
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center space-y-4">
        <Spinner className="size-12 text-primary" />
        <p className="text-sm text-muted-foreground animate-pulse">
          {t("loadingProjects")} {/* Çeviri Dosyasına Eklenecek */}
        </p>
      </div>
    );
  }

  // Hata durumu
  if (error) {
    const errorMessage = error.message || t("error.unknown");

    return (
      <div className="flex items-center justify-center h-screen bg-gray-50 dark:bg-gray-900 p-8">
        <div className="w-full max-w-md bg-white dark:bg-gray-800 p-8 rounded-lg shadow-xl border border-red-200 dark:border-red-800/50">
          <h2 className="text-2xl font-bold text-red-600 dark:text-red-400 mb-4 flex items-center">
            {t("error.title")}
          </h2>

          <p className="text-base text-gray-700 dark:text-gray-300 mb-6">
            {errorMessage}
          </p>

          {errorMessage.includes("Giriş") ||
          errorMessage.includes("Unauthorized") ? (
            <Link href={ROUTES.SIGN_IN}>
              <Button className="w-full bg-blue-600 hover:bg-blue-700">
                {t("error.signInButton")}
              </Button>
            </Link>
          ) : (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => window.location.reload()}
            >
              {t("error.retryButton")}
            </Button>
          )}

          <p className="text-xs text-center text-gray-500 dark:text-gray-400 mt-4">
            {t("error.support")}
          </p>
        </div>
      </div>
    );
  }

  // Başarılı Veri
  return (
    <div className="animate-in fade-in duration-700">
      {" "}
      {/* Ufak bir fade-in animasyonu ekledik */}
      <ProjectList projects={projects} />
    </div>
  );
}
