import { vi } from "vitest";

const model = () => ({
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  findMany: vi.fn(),
  create: vi.fn(),
  createMany: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
  delete: vi.fn(),
  deleteMany: vi.fn(),
});

export const db = {
  user: model(),
  project: model(),
  projectMember: model(),
  issue: model(),
  issueActivity: model(),
  comment: model(),
  sprint: model(),
  verificationToken: model(),
  projectInvite: model(),
  favoriteProject: model(),
  userSession: model(),
  $transaction: vi.fn(async (arg: unknown) =>
    Array.isArray(arg) ? Promise.all(arg) : (arg as (tx: unknown) => unknown)(db),
  ),
};

export const getServerSession = vi.fn();

/** Oturumu açık bir kullanıcı gibi davran (id verilmezse oturum yok). */
export function signInAs(userId: string | null) {
  getServerSession.mockResolvedValue(
    userId ? { user: { id: userId, email: `${userId}@test.dev` } } : null,
  );
}

/** projectMember.findFirst çağrılarına verilen üyelik tablosuna göre cevap ver. */
export function setMemberships(rows: { userId: string; projectId: string; role: string }[]) {
  db.projectMember.findFirst.mockImplementation(async ({ where }: any) =>
    rows.find((r) => r.userId === where.userId && r.projectId === where.projectId) ?? null,
  );
}

export function jsonRequest(url: string, body?: unknown, init: RequestInit = {}) {
  return new Request(url, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    ...init,
  });
}
