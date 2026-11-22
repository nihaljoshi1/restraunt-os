"use client";

import { useCallback, useRef, useState } from "react";
import { playChime } from "@/components/kitchen/sound";

export function useChime() {
  const [soundOn, setSoundOn] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);

  const toggle = useCallback(async () => {
    if (soundOn) {
      setSoundOn(false);
      return;
    }
    try {
      audioRef.current ??= new AudioContext();
      await audioRef.current.resume();
      playChime(audioRef.current); // test chime
      setSoundOn(true);
    } catch {
      // audio unavailable on this device
    }
  }, [soundOn]);

  const chime = useCallback(() => {
    if (soundOn && audioRef.current) playChime(audioRef.current);
  }, [soundOn]);

  return { soundOn, toggle, chime };
}