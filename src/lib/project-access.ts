import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { db } from "@/lib/prisma";

/** Kullanıcı bilgisinin dışarıya açılabilecek güvenli alanları. */
export const publicUserSelect = {
  id: true,
  name: true,
  image: true,
} as const;

/** Oturumdaki kullanıcının id'sini döndürür; giriş yoksa null. */
export async function getSessionUserId(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  return session?.user?.id ?? null;
}

/** Kullanıcının projedeki üyelik kaydını döndürür; üye değilse null. */
export async function getProjectMembership(projectId: string, userId: string) {
  return db.projectMember.findFirst({
    where: { projectId, userId },
  });
}

/** Sprint verilmemişse (backlog) true; verilmişse o projeye ait olup olmadığını döndürür. */
export async function isSprintInProject(
  sprintId: string | null | undefined,
  projectId: string,
): Promise<boolean> {
  if (!sprintId) return true;
  const sprint = await db.sprint.findFirst({
    where: { id: sprintId, projectId },
    select: { id: true },
  });
  return !!sprint;
}
