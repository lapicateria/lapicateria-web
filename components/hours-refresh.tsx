"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function HoursRefresh({ refreshAt }: { refreshAt: number }) {
  const router = useRouter();

  useEffect(() => {
    function refreshIfDue() {
      if (Date.now() >= refreshAt && !document.hidden) router.refresh();
    }

    const timer = window.setTimeout(refreshIfDue, Math.max(0, refreshAt - Date.now()));
    document.addEventListener("visibilitychange", refreshIfDue);
    window.addEventListener("pageshow", refreshIfDue);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refreshIfDue);
      window.removeEventListener("pageshow", refreshIfDue);
    };
  }, [router, refreshAt]);

  return null;
}
