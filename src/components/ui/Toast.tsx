import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useToastStore, ToastType } from "../../stores/toastStore";
import { Button } from "./primitives";

const ICON: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle2 size={15} className="text-ok" />,
  error: <XCircle size={15} className="text-danger" />,
  warning: <AlertTriangle size={15} className="text-warn" />,
  info: <Info size={15} className="text-fg-3" />,
};

export function ToastContainer() {
  const { toasts, dismiss } = useToastStore();
  return (
    <div className="pointer-events-none fixed bottom-9 right-4 z-[9000] flex w-[380px] max-w-[calc(100vw-32px)] flex-col gap-2" role="status" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.slice(-4).map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto relative flex items-start gap-2.5 overflow-hidden rounded-md bg-raised py-2.5 pl-3 pr-2 shadow-lift"
          >
            <span className="mt-px shrink-0">{ICON[t.type]}</span>
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-semibold leading-snug ${t.type === "error" ? "text-danger" : "text-fg"}`}>{t.title}</p>
              {t.message && <p className="selectable mt-0.5 whitespace-pre-line break-words text-xs leading-snug text-fg-3">{t.message}</p>}
            </div>
            {t.action && (
              <Button size="xs" variant="secondary" onClick={() => { t.action!.run(); dismiss(t.id); }}>
                {t.action.label}
              </Button>
            )}
            <button
              onClick={() => dismiss(t.id)}
              className="shrink-0 rounded-xs p-0.5 text-fg-3 transition-colors duration-ui hover:bg-hover hover:text-fg"
              title="Dismiss"
              aria-label="Dismiss"
            >
              <X size={13} />
            </button>
            {t.duration > 0 && (
              <motion.span
                aria-hidden
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: t.duration / 1000, ease: "linear" }}
                className="absolute inset-x-0 bottom-0 h-px origin-left bg-accent/60"
              />
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
