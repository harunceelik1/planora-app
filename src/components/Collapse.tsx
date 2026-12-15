"use client";
import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

interface CollapseProps {
  open: boolean;
  children: ReactNode;
  /** true: kapalıyken de DOM'da kalır (sürükle-bırak alanları için). */
  keepMounted?: boolean;
  className?: string;
}

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Açılıp kapanan bölüm. Yükseklik yumuşakça değişirken içerik, React Bits
 * "Animated Content" gibi hafif yukarıdan süzülür ve bulanıklıktan çıkar.
 * Hareketi azalt açıksa anında açılır/kapanır.
 */
export default function Collapse({ open, children, keepMounted = false, className }: CollapseProps) {
  const reduce = useReducedMotion();
  const dur = reduce ? 0 : 0.38;

  const body = (
    <motion.div
      key="collapse"
      initial={reduce ? false : { height: 0, opacity: 0 }}
      animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: dur, ease: EASE }}
      style={{ overflow: "hidden" }}
      inert={!open}
      className={className}
    >
      <motion.div
        initial={reduce ? false : { y: -12, filter: "blur(6px)" }}
        animate={{ y: open ? 0 : -12, filter: open ? "blur(0px)" : "blur(6px)" }}
        transition={{ duration: reduce ? 0 : 0.45, ease: EASE, delay: open && !reduce ? 0.05 : 0 }}
      >
        {children}
      </motion.div>
    </motion.div>
  );

  if (keepMounted) return body;
  return <AnimatePresence initial={false}>{open && body}</AnimatePresence>;
}
