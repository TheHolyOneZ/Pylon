import { useEffect, useRef, useState } from "react";
import { gsap } from "./motion";
import { motionAllowed } from "./theme";
import { useSettingsStore } from "../stores/settingsStore";

export function usePulse(enabled: boolean, period: number, onFrame: (t: number) => void) {
  const cb = useRef(onFrame);
  cb.current = onFrame;
  const motion = useSettingsStore((s) => s.motion);
  useEffect(() => {
    if (!enabled || !motionAllowed()) {
      cb.current(-1);
      return;
    }
    const st = { t: 0 };
    const tween = gsap.to(st, { t: 1, duration: period, ease: "none", repeat: -1, onUpdate: () => cb.current(st.t) });
    return () => {
      tween.kill();
      cb.current(-1);
    };
  }, [enabled, period, motion]);
}

export function useNarrow(breakpoint = 1100) {
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.innerWidth < breakpoint);
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < breakpoint);
    window.addEventListener("resize", on);
    on();
    return () => window.removeEventListener("resize", on);
  }, [breakpoint]);
  return narrow;
}
