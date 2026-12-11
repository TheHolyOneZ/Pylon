import { gsap } from "gsap";
import { motionAllowed } from "./theme";

export const DUR = { tap: 0.09, ui: 0.16, move: 0.24, scene: 0.42 };
export const EASE = { settle: "power3.out", exit: "power2.in", line: "sine.inOut", confirm: "back.out(1.6)" };

gsap.defaults({ duration: DUR.move, ease: EASE.settle });

export function glide(el: Element | null, vars: gsap.TweenVars) {
  if (!el) return;
  if (!motionAllowed()) {
    gsap.killTweensOf(el);
    gsap.set(el, vars);
    return;
  }
  gsap.to(el, { duration: DUR.move, ease: EASE.settle, overwrite: "auto", ...vars });
}

export const MODAL_MOTION = {
  initial: { opacity: 0, y: 8, scale: 0.985 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: 4, scale: 0.99 },
  transition: { duration: DUR.move, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] },
};

export const FADE_MOTION = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: DUR.ui },
};

export { gsap };
