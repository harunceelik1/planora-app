"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { useSWRConfig } from "swr";

interface UpdateProjectValues {
  name?: string;
  key?: string;
  image?: string;
  icon?: string;
  color?: string;
}

// 👇 Yeni seçenekler interface'i
interface UpdateOptions {
  showToast?: boolean; // Varsayılan true olacak
}

export function useUpdateProject(projectId: string) {
  const [isUpdating, setIsUpdating] = useState(false);
  const router = useRouter();
  const { mutate } = useSWRConfig();

  // 👇 İkinci parametre olarak options ekledik
  const updateProject = async (
    values: UpdateProjectValues,
    options?: UpdateOptions
  ) => {
    // Varsayılan olarak toast göster, ama false geldiyse gösterme
    const showToast = options?.showToast ?? true;

    setIsUpdating(true);
    try {
      const response = await fetch(`/api/project/${projectId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(values),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 403) {
          toast.error(
            data.error || "Bu işlemi yapmak için proje sahibi olmalısınız."
          );
          return false;
        }
        if (response.status === 400 || response.status === 409) {
          toast.error(data.error || "Güncelleme başarısız.");
          return false;
        }
        throw new Error(data.error || "Güncelleme başarısız.");
      }

      // 👇 SADECE showToast TRUE İSE BİLDİRİM GÖSTER
      if (showToast) {
        toast.success("Proje güncellendi.");
      }

      // Sidebar, favoriler ve proje listesi SWR önbelleğinden okuyor: önce yerel listeleri hemen
      // güncelle (değişiklik anında görünsün), ardından sunucudan doğrula.
      const patch = {
        ...(values.name !== undefined && { projectName: values.name }),
        ...(values.key !== undefined && { projectKey: values.key }),
        ...(values.image !== undefined && { image: values.image }),
        ...(values.icon !== undefined && { icon: values.icon }),
        ...(values.color !== undefined && { color: values.color }),
      };
      await mutate(
        (key) =>
          typeof key === "string" &&
          (key.startsWith("/api/project") || key === "/api/dashboard"),
        (current: unknown) =>
          Array.isArray(current)
            ? current.map((p) => (p?.id === projectId ? { ...p, ...patch } : p))
            : current && typeof current === "object" && (current as { id?: string }).id === projectId
              ? { ...(current as object), ...patch }
              : current,
        { revalidate: true },
      );

      router.refresh();
      return true;
    } catch (error) {
      console.error(error);
      if (showToast) {
        toast.error("Bir hata oluştu.");
      }
      return false;
    } finally {
      setIsUpdating(false);
    }
  };

  return { updateProject, isUpdating };
}
