import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeftRight, X } from "lucide-react";
import { useTransferStore, isActive } from "../../stores/transferStore";
import { useUiStore } from "../../stores/uiStore";
import { TransferRow } from "./TransferRow";
import { Button, EmptyState, IconButton } from "../ui/primitives";
import { modKey } from "../../lib/path";

export function TransferDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { transfers, clearCompleted } = useTransferStore();
  const active = transfers.filter((t) => isActive(t.state));
  const recent = transfers.filter((t) => !isActive(t.state)).slice(0, 50);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={onClose} className="fixed inset-0 top-10 z-[150] bg-[rgb(var(--scrim-rgb)/0.3)]" />
          <motion.aside
            initial={{ x: 24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 24, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-label="Transfers"
            className="fixed bottom-7 right-0 top-10 z-[160] flex w-[400px] max-w-[92vw] flex-col bg-panel shadow-lift"
          >
            <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line-1 px-3">
              <span className="display text-lg text-fg">Transfers</span>
              {active.length > 0 && <span className="tabular rounded-full bg-accent-soft px-1.5 text-2xs font-semibold leading-[17px] text-accent-text">{active.length} active</span>}
              <div className="flex-1" />
              {recent.length > 0 && <Button size="sm" variant="ghost" onClick={clearCompleted}>Clear finished</Button>}
              <IconButton onClick={onClose} title={`Close (Esc or ${modKey()}+J)`} aria-label="Close"><X size={15} /></IconButton>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
              {transfers.length === 0 && (
                <EmptyState icon={<ArrowLeftRight size={18} />} title="Nothing on the line" hint="Drag files from one pane to the other to start a transfer." />
              )}
              {active.map((t) => <TransferRow key={t.id} t={t} dense />)}
              {recent.length > 0 && active.length > 0 && <div className="px-2.5 pb-1 pt-4 text-2xs font-semibold text-fg-3">Finished</div>}
              {recent.map((t) => <TransferRow key={t.id} t={t} dense />)}
            </div>
            <div className="shrink-0 border-t border-line-1 px-3 py-2">
              <Button size="sm" variant="quiet" className="-ml-2" onClick={() => { onClose(); useUiStore.getState().setActiveTab("transfers"); }}>
                Open the full transfer list
              </Button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
