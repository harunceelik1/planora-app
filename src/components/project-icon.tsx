import {
  Award,
  Brain,
  Briefcase,
  Crown,
  DollarSign,
  Heart,
  Home,
  Layers,
  Layout,
  Moon,
  PenTool,
  Settings,
  Smile,
  Star,
  Sun,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { DEFAULT_PROJECT_COLOR, DEFAULT_PROJECT_ICON } from "@/constants/project";

/**
 * Projeler için seçilebilen ikonlar. Her ikon tek tek import edilir;
 * `import * as Icons from "lucide-react"` yapmak 1.500+ ikonun tamamını
 * (~740 KB) sayfaya yüklediği için kullanılmamalı.
 */
export const PROJECT_ICONS = {
  Zap,
  Home,
  Layout,
  Star,
  Heart,
  Briefcase,
  DollarSign,
  Crown,
  Award,
  Brain,
  Layers,
  PenTool,
  Settings,
  Users,
  Smile,
  Sun,
  Moon,
} satisfies Record<string, LucideIcon>;

export type ProjectIconName = keyof typeof PROJECT_ICONS;

export const PROJECT_ICON_NAMES = Object.keys(PROJECT_ICONS) as ProjectIconName[];

export function ProjectIcon({
  iconName,
  className,
}: {
  iconName?: string | null;
  className?: string;
}) {
  const Icon = PROJECT_ICONS[(iconName || DEFAULT_PROJECT_ICON) as ProjectIconName] ?? Layout;
  return <Icon className={className} />;
}

const AVATAR_SIZES = {
  xs: { box: "h-6 w-6 rounded-md", icon: "h-3 w-3" },
  sm: { box: "h-8 w-8 rounded-lg", icon: "h-4 w-4" },
  lg: { box: "h-12 w-12 rounded-xl", icon: "h-6 w-6" },
  xl: { box: "h-24 w-24 rounded-xl", icon: "h-10 w-10" },
} as const;

export type ProjectAvatarSize = keyof typeof AVATAR_SIZES;

/**
 * Projenin görünümü her yerde (sidebar, başlık, liste, ayarlar) aynı olsun diye tek bileşen:
 * yüklenmiş resim varsa o, yoksa seçilen renk üzerinde seçilen ikon.
 */
export function ProjectAvatar({
  image,
  icon,
  color,
  name,
  size = "sm",
  className,
}: {
  image?: string | null;
  icon?: string | null;
  color?: string | null;
  name?: string;
  size?: ProjectAvatarSize;
  className?: string;
}) {
  const s = AVATAR_SIZES[size];
  return (
    <Avatar className={cn("shrink-0", s.box, className)}>
      <AvatarImage src={image || undefined} alt={name ?? ""} className="object-cover" />
      <AvatarFallback
        className={cn("text-white", s.box)}
        style={{ backgroundColor: color || DEFAULT_PROJECT_COLOR }}
      >
        <ProjectIcon iconName={icon} className={s.icon} />
      </AvatarFallback>
    </Avatar>
  );
}
