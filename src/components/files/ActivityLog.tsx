import { useEffect, useRef } from "react";
import { Activity, CheckCircle, Info, Trash2, TriangleAlert, XCircle } from "lucide-react";
import { useActivityStore, ActivityEntry, ActivityType } from "../../stores/activityStore";
import { useTransferStore, isActive } from "../../stores/transferStore";
import { formatBytes, formatSpeed, formatETA } from "../../lib/format";
import { basename } from "../../lib/path";
import { EmptyState, IconButton } from "../ui/primitives";
import { TransferLine } from "../transfers/TransferRow";

function typeIcon(type: ActivityType) {
  switch (type) {
    case "success":  return <CheckCircle size={12} className="shrink-0 text-ok" />;
    case "error":    return <XCircle size={12} className="shrink-0 text-danger" />;
    case "warning":  return <TriangleAlert size={12} className="shrink-0 text-warn" />;
    case "transfer": return <Activity size={12} className="shrink-0 text-accent-text" />;
    default:         return <Info size={12} className="shrink-0 text-fg-3" />;
  }
}

function typeColor(type: ActivityType) {
  switch (type) {
    case "error":    return "text-danger";
    case "warning":  return "text-warn";
    default:         return "text-fg";
  }
}

function fmt(ts: number) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
}

function EntryRow({ entry }: { entry: ActivityEntry }) {
  return (
    <div className="flex items-start gap-2.5 px-3 py-1.5 transition-colors duration-ui hover:bg-hover">
      <span className="tabular mt-px w-[54px] shrink-0 font-mono text-2xs text-fg-3">{fmt(entry.ts)}</span>
      <span className="mt-[2px]">{typeIcon(entry.type)}</span>
      <span className="min-w-0 flex-1 text-xs leading-snug">
        <span className={typeColor(entry.type)}>{entry.message}</span>
        {entry.detail && <span className="selectable block whitespace-pre-line break-words font-mono text-2xs text-fg-3">{entry.detail}</span>}
      </span>
    </div>
  );
}

function LiveTransferRows() {
  const { transfers, progress, speedBps } = useTransferStore();
  const active = transfers.filter((t) => isActive(t.state));
  if (active.length === 0) return null;
  return (
    <div className="border-b border-line-1 pb-1">
      <div className="px-3 pb-1 pt-2 text-2xs font-semibold text-fg-3">Moving now</div>
      {active.map((t) => {
        const prog = progress[t.id];
        const pct = prog?.percent ?? (t.total_bytes > 0 ? (t.transferred_bytes / t.total_bytes) * 100 : 0);
        const bps = speedBps[t.id] ?? 0;
        const eta = prog?.eta_secs ?? null;
        const upload = t.direction === "upload";
        return (
          <div key={t.id} className="px-3 py-1.5">
            <div className="mb-1 flex items-center gap-2 text-2xs">
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-fg">{basename(upload ? t.local_path : t.remote_path)}</span>
              <span className="tabular shrink-0 text-fg-3">{formatBytes(t.transferred_bytes)} of {formatBytes(t.total_bytes)}</span>
              {t.state === "paused" ? <span className="shrink-0 text-warn">Paused</span> : bps > 0 && <span className="tabular shrink-0 text-fg-2">{formatSpeed(bps)}</span>}
              {t.state !== "paused" && eta != null && <span className="tabular shrink-0 text-fg-3">{formatETA(eta)}</span>}
            </div>
            <TransferLine pct={pct} upload={upload} state={t.state === "paused" ? "paused" : t.state === "queued" ? "queued" : "running"} verified={false} />
          </div>
        );
      })}
    </div>
  );
}

export function ActivityLog() {
  const { entries, clear } = useActivityStore();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = 0;
  }, [entries.length]);

  return (
    <div className="flex h-full flex-col bg-panel">
      <div className="flex h-8 shrink-0 items-center gap-2 border-b border-line-1 px-3">
        <span className="text-2xs font-semibold text-fg-3">Activity</span>
        <span className="tabular text-2xs text-fg-3">{entries.length ? `${entries.length} ${entries.length === 1 ? "entry" : "entries"}` : ""}</span>
        <div className="flex-1" />
        <IconButton onClick={clear} title="Clear the log" aria-label="Clear the log" className="h-6 w-6" disabled={!entries.length}>
          <Trash2 size={12} />
        </IconButton>
      </div>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        <LiveTransferRows />
        {entries.length === 0 ? (
          <EmptyState className="py-8" title="Nothing logged yet" hint="Connections, transfers, sync uploads and errors show up here, newest first." />
        ) : (
          [...entries].reverse().map((entry) => <EntryRow key={entry.id} entry={entry} />)
        )}
      </div>
    </div>
  );
}
