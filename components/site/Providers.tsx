"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { I18nProvider } from "@/lib/i18n";
import { applyA11y, shouldReduceMotion, useA11yStore } from "@/lib/a11y/store";

const MQ = "(prefers-reduced-motion: reduce)";
const subscribeMq = (cb: () => void) => {
  const m = window.matchMedia(MQ);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** True when motion should be reduced (OS setting, overridden by the user's choice either way). */
export function useReducedMotion(): boolean {
  const osReduced = useSyncExternalStore(subscribeMq, () => window.matchMedia(MQ).matches, () => false);
  const motion = useA11yStore((s) => s.motion);
  const simpleView = useA11yStore((s) => s.simpleView);
  return shouldReduceMotion({ motion, simpleView }, osReduced);
}

function A11yApplier() {
  useEffect(() => {
    void useA11yStore.persist.rehydrate();
    applyA11y(useA11yStore.getState());
    return useA11yStore.subscribe((s) => applyA11y(s));
  }, []);
  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <I18nProvider>
      <A11yApplier />
      <MotionConfig reducedMotion={reduced ? "always" : "never"} transition={{ ease: [0.16, 1, 0.3, 1], duration: 0.6 }}>
        <TooltipProvider delayDuration={300}>
          {children}
          <Toaster position="bottom-center" richColors closeButton />
        </TooltipProvider>
      </MotionConfig>
    </I18nProvider>
  );
}
