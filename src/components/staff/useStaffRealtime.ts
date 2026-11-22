"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

export type ConnectionState = "live" | "connecting" | "offline";

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

export function useStaffRealtime(
  channelName: string,
  tables: readonly string[]
): { state: ConnectionState; online: boolean } {
  const router = useRouter();
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true
  );
  const [subscribed, setSubscribed] = useState(false);
  const wasOnline = useRef(true);
  const tableKey = tables.join(",");

  // Refetch as soon as the connection comes back.
  useEffect(() => {
    if (online && !wasOnline.current) router.refresh();
    wasOnline.current = online;
  }, [online, router]);

  useEffect(() => {
    const supabase = createClient();
    let channel: RealtimeChannel | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const refresh = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        router.refresh();
      }, 250);
    };

    (async () => {
      // Realtime must carry the staff member's token, or row level security
      // would silently hide every event.
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (data.session) supabase.realtime.setAuth(data.session.access_token);

      let builder = supabase.channel(channelName);
      for (const table of tableKey.split(",")) {
        builder = builder.on(
          "postgres_changes",
          { event: "*", schema: "public", table },
          refresh
        );
      }

      channel = builder.subscribe((status) => {
        setSubscribed(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") refresh();
      });
    })();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      if (channel) supabase.removeChannel(channel);
    };
  }, [router, channelName, tableKey]);

  const state: ConnectionState = !online
    ? "offline"
    : subscribed
      ? "live"
      : "connecting";

  return { state, online };
}