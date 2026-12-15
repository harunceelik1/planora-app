"use client";
import { useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { ArrowLeft, Info, Loader2, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import useSWR from "swr";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Aurora from "@/components/Aurora";
import { ProjectAvatar } from "@/components/project-icon";
import { ProjectIconPicker } from "@/features/components/project/project-data/project-icon-picker";
import { DEFAULT_PROJECT_COLOR, DEFAULT_PROJECT_ICON } from "@/constants/project";
import { useRouter } from "@/i18n/routing";
import { ROUTES } from "@/constants/routest";
import { useCreateProject } from "@/hooks/useCreateProject";
import { cn, getInitials } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;
const PREVIEW_ROWS = [78, 56, 88, 64, 72];

/** Anahtar harfleri değiştikçe yukarı doğru dönerek yer değiştirir. */
function RollingKey({ value, reduce }: { value: string; reduce: boolean | null }) {
  return (
    <span className="inline-flex overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        {value.split("").map((ch, i) => (
          <motion.span
            key={`${i}-${ch}`}
            initial={reduce ? false : { y: "100%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduce ? undefined : { y: "-100%", opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="inline-block"
          >
            {ch}
          </motion.span>
        ))}
      </AnimatePresence>
    </span>
  );
}

/** Çubuk genişliği imlecin yatay konumuna göre yayla uzar/kısalır. */
function PreviewBar({
  base,
  index,
  pointer,
  reduce,
}: {
  base: number;
  index: number;
  pointer: MotionValue<number>;
  reduce: boolean | null;
}) {
  // pointer: -0.5 .. 0.5; her satır farklı oranda tepki verir
  const width = useTransform(pointer, (p) =>
    `${Math.min(96, Math.max(18, base + p * (28 + index * 8)))}%`,
  );
  return (
    <motion.span
      className="h-2.5 rounded-full bg-muted-foreground/25"
      style={reduce ? { width: `${base}%` } : { width }}
      initial={reduce ? false : { scaleX: 0 }}
      animate={{ scaleX: 1 }}
      transition={{ duration: 0.6, delay: 0.3 + index * 0.1, ease: EASE }}
    />
  );
}

// Ad yazılırken anahtar önerisi: kelimelerin baş harfleri, en çok 4 karakter.
const suggestKey = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .toLocaleUpperCase("en")
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4);

const KEY_PATTERN = /^[A-Z0-9]{2,10}$/;

const CreateProjectPage = () => {
  const { data: session } = useSession();
  const router = useRouter();
  const t = useTranslations("CreateProject");
  const reduce = useReducedMotion();
  const pointerRaw = useMotionValue(0);
  const pointer = useSpring(pointerRaw, { stiffness: 120, damping: 20 });

  const [projectName, setProjectName] = useState("");
  const [projectKey, setProjectKey] = useState("");
  const [keyTouched, setKeyTouched] = useState(false);
  const [errors, setErrors] = useState({ projectName: "", projectKey: "" });
  // Anahtar biçimi: yalnızca A-Z / 0-9, 2-10 karakter; "taken" sunucudan gelir
  const [look, setLook] = useState({ icon: DEFAULT_PROJECT_ICON, color: DEFAULT_PROJECT_COLOR, image: "" });
  const [keyError, setKeyError] = useState<"" | "invalid" | "taken">("");
  const { createProject, isLoading } = useCreateProject();

  // Geri/İptal: projesi olan kullanıcı proje listesine, hiç projesi olmayan ise
  // boş bir liste yerine Kontrol Paneli'ne döner. (Liste sidebar ile paylaşılan önbellekten gelir.)
  const { data: myProjects } = useSWR<unknown[]>("/api/project", (url: string) =>
    fetch(url).then((r) => (r.ok ? r.json() : [])),
  );
  const leaveHref =
    Array.isArray(myProjects) && myProjects.length > 0 ? ROUTES.PROJECTS.LIST : ROUTES.MAIN;

  const rise = (i: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.5, delay: 0.1 + i * 0.07, ease: EASE },
        };

  const handleCreateProject = async () => {
    const newErrors = { projectName: "", projectKey: "" };
    if (projectName.trim() === "") newErrors.projectName = "error";
    if (projectKey.trim() === "") newErrors.projectKey = "error";
    setErrors(newErrors);
    if (newErrors.projectName || newErrors.projectKey) return;
    if (!KEY_PATTERN.test(projectKey)) {
      setKeyError("invalid");
      return;
    }
    const result = await createProject({
      name: projectName.trim(),
      projectKey,
      icon: look.icon,
      color: look.color,
      ...(look.image && { image: look.image }),
    });
    if (result === "conflict") setKeyError("taken");
  };

  const shownName = projectName || t("preview.defaultName");
  const shownKey = projectKey || t("preview.defaultKey");

  return (
    <div className="relative isolate min-h-screen overflow-hidden">
      {/* Üstte akan aurora; alta doğru soluyor, form okunaklı kalıyor */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[70vh] opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)] dark:opacity-70"
      >
        <Aurora colorStops={["#22d3ee", "#6366f1", "#22d3ee"]} amplitude={0.9} blend={0.6} speed={0.2} />
      </div>
    <section className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col px-6">
      <nav className="pt-6">
        <Button
          onClick={() => router.push(leaveHref)}
          variant="ghost"
          className="-ml-3 gap-2 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={18} />
          {t("nav.back")}
        </Button>
      </nav>

      <main className="grid flex-1 items-center gap-16 py-10 lg:grid-cols-2 lg:gap-24">
        {/* Form */}
        <form
          className="mx-auto w-full max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            handleCreateProject();
          }}
          noValidate
        >
          <motion.div {...rise(0)} className="space-y-2 pb-8">
            <h1 className="text-3xl font-semibold tracking-tight">
              {t("header.title")}
            </h1>
            <p className="text-muted-foreground">{t("header.description")}</p>
          </motion.div>

          <div className="space-y-6">
            <motion.div {...rise(1)} className="flex items-center gap-4">
              <ProjectIconPicker
                image={look.image || null}
                currentIcon={look.icon}
                currentColor={look.color}
                name={projectName}
                onChange={(d) =>
                  setLook((prev) => ({
                    icon: d.icon ?? prev.icon,
                    color: d.color || prev.color,
                    image: d.image ?? prev.image,
                  }))
                }
              />
              <div>
                <p className="text-sm font-medium">{t("form.iconLabel")}</p>
                <p className="text-xs text-muted-foreground">{t("form.iconHint")}</p>
              </div>
            </motion.div>

            <motion.div {...rise(1)} className="space-y-2">
              <Label htmlFor="ad" className="font-medium">
                {t("form.nameLabel")}
                <span aria-hidden className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id="ad"
                type="text"
                autoFocus
                placeholder={t("form.namePlaceholder")}
                value={projectName}
                aria-invalid={!!errors.projectName}
                onChange={(e) => {
                  const value = e.target.value;
                  setProjectName(value);
                  if (!keyTouched) {
                    setProjectKey(suggestKey(value));
                    setKeyError("");
                  }
                  setErrors((prev) => ({
                    projectName: "",
                    projectKey: keyTouched ? prev.projectKey : "",
                  }));
                }}
                className="h-11"
              />
              {errors.projectName && (
                <p className="flex items-center gap-1.5 text-xs text-destructive">
                  <TriangleAlert size={14} />
                  {t("errors.nameRequired")}
                </p>
              )}
            </motion.div>

            <motion.div {...rise(2)} className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Label htmlFor="anahtar" className="font-medium">
                  {t("form.keyLabel")}
                  <span aria-hidden className="text-destructive">
                    *
                  </span>
                </Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5 rounded-full"
                      aria-label={t("popover.title")}
                    >
                      <Info size={14} className="text-muted-foreground" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-80">
                    <div className="grid gap-3">
                      <h4 className="font-medium leading-none">
                        {t("popover.title")}
                      </h4>
                      <p className="text-sm text-muted-foreground">
                        {t("popover.description")}
                      </p>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
              <Input
                id="anahtar"
                type="text"
                value={projectKey}
                maxLength={10}
                aria-invalid={!!errors.projectKey || !!keyError}
                aria-describedby="anahtar-hint"
                placeholder={t("form.keyPlaceholder")}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => {
                  setKeyTouched(true);
                  setProjectKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""));
                  setKeyError("");
                  setErrors((prev) => ({ ...prev, projectKey: "" }));
                }}
                className="h-11 font-mono tracking-wide"
              />
              {errors.projectKey || keyError ? (
                <p
                  id="anahtar-hint"
                  className="flex items-center gap-1.5 text-xs text-destructive"
                >
                  <TriangleAlert size={14} />
                  {errors.projectKey
                    ? t("errors.keyRequired")
                    : keyError === "taken"
                      ? t("errors.keyTaken")
                      : t("errors.keyInvalid")}
                </p>
              ) : (
                <p id="anahtar-hint" className="text-xs text-muted-foreground">
                  {t("form.keyHint", { example: `${projectKey || t("preview.defaultKey")}-1` })}
                </p>
              )}
            </motion.div>

            <motion.p {...rise(3)} className="text-xs text-muted-foreground">
              <span aria-hidden className="text-destructive">
                *{" "}
              </span>
              {t("form.requiredNote")}
            </motion.p>

            <motion.div
              {...rise(4)}
              className="flex items-center justify-end gap-2 border-t border-border pt-6"
            >
              <Button
                type="button"
                variant="ghost"
                onClick={() => router.push(leaveHref)}
              >
                {t("form.cancelButton")}
              </Button>
              <Button
                type="submit"
                disabled={isLoading}
                className="transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0"
              >
                {isLoading && <Loader2 size={16} className="mr-2 animate-spin" />}
                {isLoading ? t("form.creating") : t("form.createButton")}
              </Button>
            </motion.div>
          </div>
        </form>

        {/* Önizleme: uygulamadaki gerçek görünümün sadeleştirilmiş hali */}
        <motion.div
          {...rise(2)}
          aria-hidden
          className="hidden w-full max-w-lg justify-self-center lg:block"
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            pointerRaw.set((e.clientX - r.left) / r.width - 0.5);
          }}
          onPointerLeave={() => pointerRaw.set(0)}
        >
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <ProjectAvatar
                  image={look.image}
                  icon={look.icon}
                  color={look.color}
                  name={shownName}
                  size="sm"
                />
                <span className="truncate font-semibold tracking-tight">
                  {shownName}
                </span>
              </div>
              <Avatar className="h-7 w-7">
                <AvatarImage
                  src={session?.user?.image || ""}
                  className="object-cover"
                />
                <AvatarFallback className="text-[10px]">
                  {getInitials(session?.user?.name || "")}
                </AvatarFallback>
              </Avatar>
            </div>

            <div className="px-4 pb-4 pt-3">
              <p className="pb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                {t("preview.tasksTitle")}
              </p>
              <ul>
                {PREVIEW_ROWS.map((width, i) => (
                  <li
                    key={i}
                    className="group flex items-center gap-3 border-b border-border/60 py-3 transition-colors duration-150 last:border-b-0 hover:bg-accent/50"
                  >
                    <span className="flex w-20 shrink-0 font-mono text-xs text-muted-foreground">
                      <RollingKey value={shownKey} reduce={reduce} />
                      <span>-{i + 1}</span>
                    </span>
                    <PreviewBar
                      base={width}
                      index={i}
                      pointer={pointer}
                      reduce={reduce}
                    />
                    <span
                      className={cn(
                        "ml-auto h-2 w-2 shrink-0 rounded-full transition-transform duration-200 group-hover:scale-150",
                        i % 3 === 0
                          ? "bg-amber-500"
                          : i % 3 === 1
                            ? "bg-sky-500"
                            : "bg-orange-500",
                      )}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </motion.div>
      </main>
    </section>
    </div>
  );
};

export default CreateProjectPage;
