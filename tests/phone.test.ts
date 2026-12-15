import { describe, it, expect } from "vitest";
import { normalizePhone } from "../src/lib/phone";

describe("normalizePhone", () => {
  it("boşluk ve işaretleri temizler", () => {
    expect(normalizePhone("+90 (555) 123-45 67")).toBe("+905551234567");
  });
  it("00 önekini + yapar", () => {
    expect(normalizePhone("00905551234567")).toBe("+905551234567");
  });
  it("uluslararası olmayan veya kısa numarayı reddeder", () => {
    expect(normalizePhone("05551234567")).toBeNull();
    expect(normalizePhone("+123")).toBeNull();
    expect(normalizePhone("abc")).toBeNull();
    expect(normalizePhone("")).toBeNull();
  });
});
