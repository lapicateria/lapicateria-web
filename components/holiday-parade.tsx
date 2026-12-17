"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { getHolidayScene, paradeSessionKey, type HolidayScene } from "@/lib/holiday-parade";
import styles from "./holiday-parade.module.css";

export function HolidayParade({ scene }: { scene: HolidayScene }) {
  const [phase, setPhase] = useState<"waiting" | "loading" | "playing" | "done">("waiting");
  const key = paradeSessionKey(scene);

  useEffect(() => {
    if (phase === "done") return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    function check() {
      if (motion.matches || getHolidayScene(new Date()) !== scene) {
        setPhase("done");
        return;
      }
      if (phase !== "waiting" || document.hidden) return;
      try {
        setPhase(sessionStorage.getItem(key) ? "done" : "loading");
      } catch {
        // Skip decoration when the browser blocks session storage.
        setPhase("done");
      }
    }

    const frame = requestAnimationFrame(check);
    document.addEventListener("visibilitychange", check);
    motion.addEventListener("change", check);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", check);
      motion.removeEventListener("change", check);
    };
  }, [key, phase, scene]);

  if (phase === "waiting" || phase === "done") return null;

  function start() {
    try {
      if (sessionStorage.getItem(key) || getHolidayScene(new Date()) !== scene) {
        setPhase("done");
        return;
      }
      sessionStorage.setItem(key, "1");
      setPhase("playing");
    } catch {
      setPhase("done");
    }
  }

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
        onLoad={start}
        onError={() => setPhase("done")}
        onAnimationEnd={() => setPhase("done")}
      />
    </div>
  );
}
