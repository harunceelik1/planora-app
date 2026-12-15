import { describe, it, expect } from "vitest";
import tr from "../messages/tr.json";
import en from "../messages/en.json";

function keys(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const path = prefix ? `${prefix}.${k}` : k;
    return v && typeof v === "object" ? keys(v as Record<string, unknown>, path) : [path];
  });
}

describe("Çeviri dosyaları", () => {
  it("Türkçe ve İngilizce aynı anahtarlara sahip (eksik çeviri ekranda anahtar adı olarak görünür)", () => {
    const trKeys = new Set(keys(tr));
    const enKeys = new Set(keys(en));
    expect([...trKeys].filter((k) => !enKeys.has(k))).toEqual([]);
    expect([...enKeys].filter((k) => !trKeys.has(k))).toEqual([]);
  });
});
