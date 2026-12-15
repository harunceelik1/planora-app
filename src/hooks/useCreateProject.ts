import { useState } from "react";
import { useRouter } from "@/i18n/routing";
import { ROUTES } from "@/constants/routest";
import { toast } from "react-toastify";

export const useCreateProject = () => {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState("");

  // Dönüş: anahtar başkasında kullanılıyorsa "conflict" (toast yerine formda gösterilir).
  const createProject = async (data: { name: string; projectKey: string; icon?: string; color?: string; image?: string }): Promise<"ok" | "conflict" | "error"> => {
    setIsLoading(true);
    setApiError("");
    
    try {
      const response = await fetch("/api/project", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (response.status === 409) return "conflict";

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Bir hata oluştu.");
      }
      
      // Yeni projeye doğrudan git; id alınamazsa listeye dön.
      const created = (await response.json().catch(() => null)) as { project?: { id?: string } } | null;
      const newId = created?.project?.id;
      router.push(newId ? ROUTES.PROJECTS.DETAILS(newId) : ROUTES.PROJECTS.LIST);
      return "ok";

    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error || "Proje oluşturulamadı.");
      setApiError(message);
      toast.error(message);
      return "error";
    } finally {
      setIsLoading(false);
    }
  };

  // Hook, fonksiyonu ve state'leri dışarıya verir
  return { createProject, isLoading, apiError };
};