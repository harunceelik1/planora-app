"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { toast } from "react-toastify";
import { Loader2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { normalizePhone } from "@/lib/phone";
import { useUploadThing } from "@/lib/uploadthing";
import { updateProfile } from "@/hooks/useUpdateProfile";
import type { UpdateProfileInput } from "@/types/shared";
import { FormDatePicker } from "../form/date-picker";
import { PhoneInput } from "@/components/ui/phone-input";
import { TimezoneSelect } from "../form/timezone-select";
import { User } from "@/types/user";

type ProfileFormValues = Omit<User, "birthdate"> & {
  birthdate: Date | null;
};

type Props = {
  user: User;
  initials: string;
  onSuccess?: () => void;
};

export default function ProfileForm({
  user,
  initials,
  onSuccess,
}: Props) {
  const t = useTranslations("ProfilePage");
  const { update } = useSession();
  const { startUpload } = useUploadThing("projectImage");
  const localTimezone = React.useMemo(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    []
  );
  const locationSuggestions = [
    "Istanbul, Turkey",
    "Ankara, Turkey",
    "Izmir, Turkey",
    "Berlin, Germany",
    "London, United Kingdom",
    "New York, USA",
  ];

  const [loading, setLoading] = React.useState(false);
  const [preview, setPreview] = React.useState<string>(user?.image || "");
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);

  const { register, handleSubmit, control, reset, watch, setError, formState: { errors, isDirty } } = useForm<ProfileFormValues>(
    {
      defaultValues: {
        name: user?.name || "",
        jobTitle: user?.jobTitle || "",
        timezone: user?.timezone || "",
        location: user?.location || "",
        phone: user?.phone || "",
        bio: user?.bio || "",
        birthdate: user?.birthdate ? new Date(user.birthdate) : null,
      },
    }
  );

  // Dialog açılınca verileri doldur
  React.useEffect(() => {
    if (user) {
      reset({
        name: user.name || "",
        jobTitle: user.jobTitle || "",
        timezone: user.timezone || localTimezone || "",
        location: user.location || "",
        phone: user.phone || "",
        bio: user.bio || "",
        birthdate: user.birthdate ? new Date(user.birthdate) : null,
      });
      setPreview(user.image || "");
      setSelectedFile(null);
    }
  }, [user, reset, localTimezone]);

  /* Avatar işlemleri */
  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreview(URL.createObjectURL(file));
  }

  function handleRemoveImage() {
    setPreview(""); // Görüntüyü kaldır
    setSelectedFile(null); // Seçili dosyayı iptal et
  }

  /* ---------------- SUBMIT ---------------- */
  const bioValue = watch("bio") || "";

  const onSubmit = async (data: ProfileFormValues) => {
    if (data.phone?.trim() && !normalizePhone(data.phone)) {
      setError("phone", { message: t("editProfile.phoneInvalid") });
      return;
    }
    setLoading(true);

    try {
      let finalImage = user.image; // Varsayılan: Eskisini koru

      if (selectedFile) {
        // Durum 1: Yeni resim yükleniyor
        const res = await startUpload([selectedFile]);
        if (res?.[0]?.url) {
          finalImage = res[0].url;
        }
      } else if (!preview || preview === "") {
        // Durum 2: Dosya seçili değil VE Preview boş -> Kullanıcı "Kaldır"a basmış
        finalImage = null;
      }
      // Durum 3: Hiçbir şeye dokunmadıysa (preview == user.image) -> finalImage zaten user.image idi.

      const payload = {
        id: user.id,
        // Input boşsa eskiyi al, doluysa yeniyi al mantığı metinler için OK
        name: data.name || user.name,
        // Alanlar boşaltılabilir: boş metin "sil" anlamına gelir.
        jobTitle: data.jobTitle?.trim() || null,
        timezone: data.timezone || user.timezone,
        location: data.location?.trim() || null,
        phone: data.phone?.trim() || null,
        bio: data.bio?.trim() || null,

        // Resim için yukarıda hesapladığımız finalImage değişkenini kullanıyoruz
        image: finalImage,

        birthdate: data.birthdate
          ? data.birthdate.toISOString()
          : user.birthdate,
      };

      const result = await updateProfile(payload as UpdateProfileInput);

      if (!result.success) {
        toast.error(result.error || "Hata oluştu");
        return;
      }

      await update();

      toast.success(t("editProfile.success"));
      if (onSuccess) onSuccess();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err || "Bir şeyler yanlış gitti");
      console.error(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
          {/* Fotoğraf */}
          <section className="flex items-center gap-4 rounded-xl border bg-muted/30 p-4">
            <Avatar className="h-20 w-20 border-2 border-background shadow-sm ring-4 ring-muted">
              <AvatarImage src={preview || undefined} className="object-cover" />
              <AvatarFallback className="text-xl">{initials}</AvatarFallback>
            </Avatar>

            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <label className="cursor-pointer">
                  <Input type="file" accept="image/*" className="hidden" onChange={onFileChange} />
                  <span className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                    {t("editProfile.buttons.upload")}
                  </span>
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-destructive hover:bg-destructive/10"
                  onClick={handleRemoveImage}
                >
                  {t("editProfile.buttons.remove")}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">{t("editProfile.helpText")}</p>
            </div>
          </section>

          {/* Temel bilgiler */}
          <section className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("editProfile.sections.basic")}
            </h3>
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("editProfile.labels.name")}</Label>
                <Input {...register("name")} placeholder={t("editProfile.placeholders.name")} />
              </div>
              <div className="space-y-1.5">
                <Label>{t("jobTitle")}</Label>
                <Input {...register("jobTitle")} placeholder={t("details.job.placeholder")} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <Label>{t("editProfile.labels.bio")}</Label>
                  <span className="text-xs text-muted-foreground">
                    {t("editProfile.bioCount", { count: bioValue.length })}
                  </span>
                </div>
                <Textarea
                  {...register("bio")}
                  maxLength={300}
                  rows={3}
                  className="resize-none"
                  placeholder={t("editProfile.placeholders.bio")}
                />
              </div>
            </div>
          </section>

          {/* İletişim */}
          <section className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("editProfile.sections.contact")}
            </h3>
            <div className="space-y-1.5">
              <Label>{t("phone")}</Label>
              <Controller
                control={control}
                name="phone"
                render={({ field }) => (
                  <PhoneInput
                    international
                    defaultCountry="TR"
                    countryCallingCodeEditable={false}
                    placeholder="555 123 45 67"
                    autoComplete="tel"
                    aria-invalid={!!errors.phone}
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />
              {errors.phone ? (
                <p className="text-xs text-destructive">{errors.phone.message}</p>
              ) : (
                <p className="text-xs text-muted-foreground">{t("details.phone.helper")}</p>
              )}
            </div>
          </section>

          {/* Konum ve zaman */}
          <section className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("editProfile.sections.locale")}
            </h3>
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("location")}</Label>
                <Input
                  {...register("location")}
                  list="location-suggestions"
                  placeholder={t("details.location.placeholder")}
                  autoComplete="street-address"
                />
                <datalist id="location-suggestions">
                  {locationSuggestions.map((location) => (
                    <option key={location} value={location} />
                  ))}
                </datalist>
              </div>

              <TimezoneSelect
                control={control}
                name="timezone"
                label={t("details.timezone.label")}
                placeholder={t("details.timezone.placeholder")}
              />

              <FormDatePicker
                control={control}
                name="birthdate"
                label={t("birthdate")}
                placeholder={t("details.birthdate.label")}
              />
            </div>
          </section>

          <div className="flex items-center justify-end gap-2 border-t pt-4">
            <Button
              type="button"
              variant="ghost"
              disabled={loading || !isDirty && !selectedFile && preview === (user.image || "")}
              onClick={() => {
                reset();
                setPreview(user.image || "");
                setSelectedFile(null);
              }}
            >
              {t("editProfile.buttons.cancel")}
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : t("editProfile.buttons.save")}
            </Button>
          </div>
        </form>
  );
}
