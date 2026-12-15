import { z } from "zod";
import { SUPPORTED_LOCALES } from "@/lib/locale";

export const decomposeBodySchema = z.object({
  title: z.string().min(1),
  projectId: z.string().min(1),
  sprintId: z.string().nullable().optional(),
  locale: z.string().nullable().optional(),
});

export const createProjectSchema = z.object({
  name: z.string().min(1),
  projectKey: z.string().min(1),
  // İsteğe bağlı görünüm: ikon adı, hex renk ya da yüklenmiş resim adresi
  icon: z.string().max(40).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  image: z.string().url().max(500).optional(),
});

/** Kayıt şifresi kuralı: en az 6 karakter, 1 büyük harf, 1 küçük harf, 1 rakam. Özel karakterlere izin verilir. */
export const REGISTER_MIN_PASSWORD_LENGTH = 6;
export function isValidRegisterPassword(password: string): boolean {
  return (
    password.length >= REGISTER_MIN_PASSWORD_LENGTH &&
    password.length <= 200 &&
    /\p{Lu}/u.test(password) &&
    /\p{Ll}/u.test(password) &&
    /\d/.test(password)
  );
}

export const registerSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().max(200).refine(isValidRegisterPassword),
  locale: z.enum(SUPPORTED_LOCALES).optional(),
});

export const projectMembersAddSchema = z.object({
  projectId: z.string().min(1),
  userIds: z.array(z.string().min(1)).min(1),
});

export const projectMemberPatchSchema = z.object({
  projectId: z.string().min(1),
  userId: z.string().min(1),
  role: z.enum(["ADMIN", "MEMBER"]).optional(),
});

export const projectMemberDeleteSchema = z.object({
  projectId: z.string().min(1),
  userId: z.string().min(1),
});

export const notificationsReadSchema = z.object({
  notificationId: z.string().optional(),
  markAll: z.boolean().optional(),
});

export const newVerificationSchema = z.object({
  email: z.string().email(),
  token: z.string().regex(/^\d{6}$/),
});
export const MIN_PASSWORD_LENGTH = 8;
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(MIN_PASSWORD_LENGTH).max(200),
});

export const acceptInviteSchema = z.object({ token: z.string().min(20).max(200) });
export const resendSchema = z.object({ email: z.string().email() });

const optionalDate = z
  .union([z.string().datetime({ offset: true }), z.null()])
  .optional();

// Görev güncellemede yalnızca bu alanlar değiştirilebilir (projectId, assigneeId vb. buradan değişmez).
export const updateIssueDataSchema = z
  .object({
    description: z.string().max(20000).optional(),
    startDate: optionalDate,
    dueDate: optionalDate,
    status: z.enum(["TODO", "IN_PROGRESS", "DONE", "CANCELLED"]).optional(),
    priority: z.enum(["LOW", "MEDIUM", "HIGH", "HIGHEST"]).optional(),
    storyPoints: z.number().int().min(0).max(1000).nullable().optional(),
    labels: z.array(z.string().max(50)).max(20).optional(),
  })
  .strict();

export const bulkDeleteSchema = z.object({ ids: z.array(z.string().min(1)).min(1) });

export function parseSafe<T extends z.ZodTypeAny>(schema: T, data: unknown): { ok: true; data: z.infer<T> } | { ok: false; error: any } {
  const res = schema.safeParse(data);
  if (!res.success) return { ok: false, error: res.error.format() };
  return { ok: true, data: res.data } as { ok: true; data: z.infer<T> };
}

export default { decomposeBodySchema, createProjectSchema, parseSafe };
