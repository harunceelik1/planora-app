import { describe, expect, it } from "vitest";
import { isValidRegisterPassword, registerSchema } from "@/lib/validation";

describe("Kayıt şifresi kuralı", () => {
  it.each(["Abc123", "Besiktas.1903", "Sifre_123!", "Ğüşiöç1Aa", "aA1bbb"])("%s geçerli (özel karakterler dahil)", (p) => {
    expect(isValidRegisterPassword(p)).toBe(true);
  });

  it.each(["abc123", "ABC123", "Abcdef", "Ab1", "", "a".repeat(201) + "A1"])("%s geçersiz", (p) => {
    expect(isValidRegisterPassword(p)).toBe(false);
  });

  it("sunucu şeması aynı kuralı uygular", () => {
    const ok = registerSchema.safeParse({ name: "Ada", email: "ada@test.dev", password: "Besiktas.1903" });
    const weak = registerSchema.safeParse({ name: "Ada", email: "ada@test.dev", password: "besiktas" });
    expect(ok.success).toBe(true);
    expect(weak.success).toBe(false);
  });
});
