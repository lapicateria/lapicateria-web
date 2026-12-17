"use client";

import Image from "next/image";
import { useEffect, useReducer } from "react";
import { getHolidayScene, paradePhase, type HolidayScene } from "@/lib/holiday-parade";
import styles from "./holiday-parade.module.css";

export function HolidayParade({ scene }: { scene: HolidayScene }) {
  const [phase, dispatch] = useReducer(paradePhase, "waiting");

  useEffect(() => {
    // History can restore the entire document without remounting the homepage.
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) dispatch("restore");
    }

    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  useEffect(() => {
    if (phase === "done") return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    function check() {
      if (motion.matches || getHolidayScene(new Date()) !== scene) {
        dispatch("finish");
        return;
      }
      if (!document.hidden) dispatch("visible");
    }

    const frame = requestAnimationFrame(check);
    document.addEventListener("visibilitychange", check);
    motion.addEventListener("change", check);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", check);
      motion.removeEventListener("change", check);
    };
  }, [phase, scene]);

  if (phase === "waiting" || phase === "done") return null;

  return (
    <div aria-hidden="true" className={styles.stage}>
      <Image
        src={`/images/holiday/${scene}.svg`}
        width={720}
        height={210}
        alt=""
        unoptimized
        loading="eager"
        draggable={false}
        className={`${styles.parade} ${styles[scene]} ${phase === "playing" ? styles.playing : ""}`}
        onLoad={() => dispatch(getHolidayScene(new Date()) === scene ? "loaded" : "finish")}
        onError={() => dispatch("finish")}
        onAnimationEnd={() => dispatch("finish")}
      />
    </div>
  );
}
