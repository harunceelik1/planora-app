/** Ana sayfadaki iş akışı sahnesinin ortak verisi (three.js sahnesi ve CSS yedeği aynı mantığı kullanır). */

export const CARDS = [
  { k: "c1", id: "PLN-2", dot: "bg-rose-500", hex: "#f43f5e" },
  { k: "c2", id: "PLN-3", dot: "bg-orange-500", hex: "#f97316" },
  { k: "c3", id: "PLN-4", dot: "bg-amber-500", hex: "#f59e0b" },
  { k: "c4", id: "PLN-5", dot: "bg-amber-500", hex: "#f59e0b" },
  { k: "c5", id: "PLN-6", dot: "bg-sky-500", hex: "#0ea5e9" },
  { k: "c6", id: "PLN-7", dot: "bg-sky-500", hex: "#0ea5e9" },
] as const;

export const LANES = ["todo", "doing", "done"] as const;

const WINDOW = 0.2;

const smooth = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** i. kartın kaydırma ilerlemesine (0-1) göre şerit konumu: 0 = Yapılacak, 1 = Devam, 2 = Tamamlandı. */
export function laneOf(i: number, p: number) {
  const a = 0.04 + i * 0.07;
  const b = 0.42 + i * 0.07;
  return smooth((p - a) / WINDOW) + smooth((p - b) / WINDOW);
}

export function countsAt(p: number) {
  const counts = [0, 0, 0];
  for (let i = 0; i < CARDS.length; i++) {
    const l = laneOf(i, p);
    counts[l < 0.5 ? 0 : l < 1.5 ? 1 : 2]++;
  }
  return counts;
}
