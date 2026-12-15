"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

const QUESTIONS = ["q1","q2","q3","q4","q5"] as const;

export function LandingFaq() {
  const t = useTranslations("HomePage.faq");
  return (
    <section className="mx-auto w-full max-w-6xl border-t border-border px-6 py-20">
      <div className="grid gap-10 lg:grid-cols-[5fr_7fr] lg:gap-20">
        <h2 className="font-display text-5xl font-extrabold leading-[0.92] tracking-[-0.005em] [font-stretch:70%] [word-spacing:0.06em] sm:text-6xl lg:text-7xl">
          {t("heading")}
        </h2>
        <div className="border-t border-border">
          {QUESTIONS.map((k) => (
            <details key={k} className="group border-b border-border">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-medium tracking-tight [&::-webkit-details-marker]:hidden">
                {t(`${k}.q`)}
                <Plus
                  className={cn(
                    "size-5 shrink-0 text-muted-foreground transition-transform duration-200",
                    "group-open:rotate-45",
                  )}
                />
              </summary>
              <p className="max-w-xl pb-5 text-sm leading-relaxed text-muted-foreground">
                {t(`${k}.a`)}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
