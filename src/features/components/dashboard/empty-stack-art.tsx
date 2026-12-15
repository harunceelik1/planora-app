"use client";

import type { CSSProperties } from "react";
import { Check, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { ROUTES } from "@/constants/routest";
import { LANES } from "@/features/components/layout/flow-logic";

/**
 * Boş durum süsü: henüz kurulmamış bir proje panosu.
 * Üstte kesikli "+" proje simgesi ve boş takım koltukları, altta Yapılacak / Devam / Tamamlandı şeritleri.
 * "+"tan inen camgöbeği iplikten (logodaki ok, `--thread`) görev kartları doğar, şeritler boyunca akar,
 * tamamlanınca söner ve döngü yeniden başlar; ana sayfadaki iş akışı sahnesinin küçük bir yankısıdır.
 * Hareket tamamen CSS ile (globals.css, `.eb-*`) yapılır; hareketi azalt açıksa kartlar sabit durur.
 * Tıklayınca yeni proje sayfası açılır. Dekoratiftir.
 */
// lane: hareket azaltıldığında kartın durduğu şerit.
const CARDS = [
  { row: 0, lane: 0, delay: "0s", bars: ["72%", "44%"] },
  { row: 1, lane: 2, delay: "-4.5s", bars: ["58%", "36%"] },
];

const LANE_DOT = ["eb-dot-todo", "eb-dot-doing", "eb-dot-done"];

export default function EmptyStackArt() {
  const router = useRouter();
  const t = useTranslations("HomePage.flow");

  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden
      onClick={() => router.push(ROUTES.CREATE_PROJECT)}
      className="eb-scene text-foreground outline-none"
    >
      <div className="eb-tilt">
        <div className="eb-board">
          {/* Proje başlığı: henüz adı, simgesi ve takımı yok */}
          <div className="eb-head">
            <span className="eb-avatar">
              <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            </span>
            <span className="flex flex-1 flex-col gap-1.5">
              <span className="eb-bar" style={{ width: "46%" }} />
              <span className="eb-bar eb-bar-faint" style={{ width: "28%" }} />
            </span>
            <span className="flex -space-x-1.5">
              {[0, 1, 2].map((s) => (
                <span key={s} className="eb-seat" style={{ "--s": s } as CSSProperties} />
              ))}
            </span>
          </div>

          {/* Şeritler */}
          <div className="eb-lanes">
            <span className="eb-thread" />
            {LANES.map((lane, idx) => (
              <div key={lane} className="eb-lane">
                <span className="eb-lane-label">
                  <span className={`eb-dot ${LANE_DOT[idx]}`} />
                  <span className="truncate">{t(`lanes.${lane}`)}</span>
                </span>
                <span className="eb-slot" style={{ top: "calc(var(--row-top) + 2 * var(--row))" }} />
              </div>
            ))}

            {CARDS.map((card) => (
              <div
                key={card.row}
                className="eb-card"
                data-lane={card.lane}
                style={{ "--r": card.row, animationDelay: card.delay } as CSSProperties}
              >
                <span className="eb-card-dot" style={{ animationDelay: card.delay }} />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="eb-bar" style={{ width: card.bars[0] }} />
                  <span className="eb-bar eb-bar-faint" style={{ width: card.bars[1] }} />
                </span>
                <span className="eb-check" style={{ animationDelay: card.delay }}>
                  <Check className="h-2.5 w-2.5" strokeWidth={3} />
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </button>
  );
}
