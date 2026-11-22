"use client";

import { useEffect, useState } from "react";
import { getServerTime } from "@/app/(staff)/kitchen/actions";

// Server time minus device time, so timers ignore a wrong device clock.
export function useServerOffset(): number {
  const [offsetMs, setOffsetMs] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function sync() {
      try {
        const t0 = Date.now();
        const server = await getServerTime();
        const t1 = Date.now();
        if (!cancelled) setOffsetMs(server - (t0 + t1) / 2);
      } catch {
        // keep the previous offset
      }
    }

    sync();
    const id = setInterval(sync, 5 * 60_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return offsetMs;
}