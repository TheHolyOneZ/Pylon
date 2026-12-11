import { useLayoutEffect, useRef, useState } from "react";
import { Info, Pause, Play, RotateCcw, ShieldCheck, X } from "lucide-react";
import { TransferRecord } from "../../types";
import { useTransferStore, isFailed } from "../../stores/transferStore";
import { useConnectionStore } from "../../stores/connectionStore";
import { formatBytes, formatETA, formatSpeed } from "../../lib/format";
import { basename } from "../../lib/path";
import { usePulse } from "../../lib/usePulse";
import { IconButton } from "../ui/primitives";
import { toast } from "../../stores/toastStore";
import { errMsg } from "../../lib/format";

type LineState = "running" | "paused" | "queued" | "failed" | "cancelled" | "completed";

const sagPath = (w: number, reversed: boolean) => (reversed ? `M${w} 3 Q${w / 2} 10 0 3` : `M0 3 Q${w / 2} 10 ${w} 3`);

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(600);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth || 600);
    const ro = new ResizeObserver(([e]) => setW(Math.max(1, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function sagY(t: number) {
  return 3 + 14 * t * (1 - t);
}

function TowerEnd({ lit, tone }: { lit: boolean; tone: "accent" | "warn" | "danger" | "ok" | "idle" }) {
  const fill = { accent: "text-accent", warn: "text-warn", danger: "text-danger", ok: "text-ok", idle: "text-fg-4" }[lit ? tone : "idle"];
  return (
    <svg width="9" height="14" viewBox="0 0 9 14" className="shrink-0 text-fg-3" aria-hidden>
      <path d="M4.5 3.5V13.5M1 13.5h7M1.5 3.5h6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" fill="none" />
      <rect x="3.3" y="0.8" width="2.4" height="3.2" rx="1" className={fill} fill="currentColor" />
    </svg>
  );
}

export function TransferLine({ pct, upload, state, verified }: { pct: number; upload: boolean; state: LineState; verified: boolean }) {
  const pulse = useRef<SVGPathElement>(null);
  const front = useRef<HTMLSpanElement>(null);
  const pctRef = useRef(pct);
  pctRef.current = pct;
  const energised = state === "running" || state === "paused" || state === "failed";
  const color = state === "paused" ? "rgb(var(--c-warn))" : state === "failed" ? "rgb(var(--c-danger))" : "rgb(var(--c-accent))";
  const [box, width] = useWidth<HTMLDivElement>();
  const path = sagPath(width, !upload);
  const shown = Math.max(0, Math.min(100, pct));
  const fx = upload ? shown / 100 : 1 - shown / 100;

  usePulse(state === "running", 1.5, (t) => {
    const el = pulse.current;
    if (!el) return;
    if (t < 0) {
      el.style.opacity = "0";
      return;
    }
    const span = Math.max(0, pctRef.current - 7);
    el.setAttribute("stroke-dashoffset", String(-t * span));
    el.style.opacity = span > 4 ? String(0.25 + Math.sin(Math.PI * t) * 0.75) : "0";
  });

  const sourceTone = state === "failed" ? "danger" : state === "paused" ? "warn" : "accent";
  const sourceLit = energised;
  const destLit = state === "completed" && verified;

  return (
    <div className="flex items-end gap-1" aria-hidden>
      <TowerEnd lit={upload ? sourceLit : destLit} tone={upload ? sourceTone : "ok"} />
      <div ref={box} className="relative h-3.5 min-w-0 flex-1">
        <svg className="absolute inset-x-0 top-0 h-3 w-full overflow-visible" viewBox={`0 0 ${width} 12`}>
          <path
            d={path}
            pathLength={100}
            fill="none"
            strokeWidth={state === "completed" ? 1.25 : 1}
            stroke={state === "completed" ? "rgb(var(--c-fg-4))" : "var(--line-3)"}
            strokeDasharray={state === "cancelled" || state === "failed" ? "1.2 1.2" : undefined}
          />
          {energised && shown > 0 && (
            <path
              d={path}
              pathLength={100}
              fill="none"
                strokeWidth={1.75}
              strokeLinecap="round"
              stroke={color}
              strokeDasharray={`${shown} 200`}
              className="transition-[stroke-dasharray] duration-move ease-settle"
            />
          )}
          <path
            ref={pulse}
            d={path}
            pathLength={100}
            fill="none"
            strokeWidth={3}
            strokeLinecap="round"
            stroke="rgb(var(--c-accent))"
            strokeDasharray="7 200"
            style={{ opacity: 0 }}
          />
        </svg>
        {energised && shown > 0 && shown < 100 && (
          <span
            ref={front}
            className={`absolute h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left,top] duration-move ease-settle ${
              state === "failed" ? "bg-panel shadow-[inset_0_0_0_1.5px_rgb(var(--c-danger))]" : state === "paused" ? "bg-warn" : "bg-accent"
            }`}
            style={{ left: `${fx * 100}%`, top: sagY(fx) }}
          />
        )}
      </div>
      <TowerEnd lit={upload ? destLit : sourceLit} tone={upload ? "ok" : sourceTone} />
    </div>
  );
}

export function TransferRow({ t, dense = false }: { t: TransferRecord; dense?: boolean }) {
  const { progress, speedBps, cancelTransfer, pauseTransfer, resumeTransfer, retryTransfer } = useTransferStore();
  const sessionLabel = useConnectionStore((s) => {
    const sid = s.resolveSessionId(t.session_id);
    return s.connections.find((c) => c.id === sid)?.label;
  });
  const p = progress[t.id];
  const failed = isFailed(t.state);
  const done = t.state === "completed";
  const cancelled = t.state === "cancelled";
  const running = t.state === "running";
  const paused = t.state === "paused";
  const queued = t.state === "queued";
  const upload = t.direction === "upload";
  const total = t.total_bytes || p?.total_bytes || 0;
  const moved = t.transferred_bytes || p?.transferred_bytes || 0;
  const pct = done ? 100 : total > 0 ? Math.min(100, (moved / total) * 100) : 0;
  const name = basename(upload ? t.local_path : t.remote_path);
  const dest = upload ? t.remote_path : t.local_path;
  const bps = speedBps[t.id] ?? 0;
  const failMsg = failed ? (t.state as { failed: string }).failed.replace(/^Transfer error:\s*/, "") : "";
  const lineState: LineState = failed ? "failed" : done ? "completed" : paused ? "paused" : cancelled ? "cancelled" : queued ? "queued" : "running";
  const where = upload ? `to ${sessionLabel ?? "the server"}` : `from ${sessionLabel ?? "the server"}`;

  const status = failed ? (
    <span className="truncate text-danger" title={failMsg}>{failMsg}</span>
  ) : done ? (
    t.checksum_verified ? (
      <span className="flex items-center gap-1 text-ok"><ShieldCheck size={12} /> Verified with SHA-256</span>
    ) : t.checksum_note ? (
      <span className="flex min-w-0 items-center gap-1 text-fg-3" title={t.checksum_note}>
        <Info size={12} className="shrink-0" />
        <span className="truncate">{t.checksum_note}</span>
      </span>
    ) : (
      <span>Done</span>
    )
  ) : cancelled ? (
    <span>Cancelled</span>
  ) : paused ? (
    <span className="text-warn">Paused</span>
  ) : queued ? (
    <span>Waiting</span>
  ) : bps > 0 ? (
    <span className="tabular flex gap-3">
      <span className="text-fg-2">{formatSpeed(bps)}</span>
      <span>{formatETA(p?.eta_secs ?? null)} left</span>
    </span>
  ) : (
    <span>Starting</span>
  );

  return (
    <div className={`group rounded-sm px-2.5 transition-colors duration-ui ${dense ? "py-2" : "py-2.5"} hover:bg-hover`}>
      <div className="flex items-center gap-2">
        <span className="min-w-0 truncate text-sm font-medium text-fg" title={`${name}\n${upload ? "Upload" : "Download"} ${where}\n${dest}`}>{name}</span>
        {!dense && <span className="hidden shrink-0 text-2xs text-fg-3 sm:inline">{where}</span>}
        <span className="flex-1" />
        <span className="tabular shrink-0 text-2xs text-fg-3">{done ? formatBytes(total) : `${formatBytes(moved)} of ${formatBytes(total)}`}</span>
        <div className="flex shrink-0 items-center">
          {running && <IconButton className="h-6 w-6" title="Pause" aria-label="Pause" onClick={() => pauseTransfer(t.id)}><Pause size={12} /></IconButton>}
          {paused && <IconButton className="h-6 w-6" title="Resume" aria-label="Resume" onClick={() => resumeTransfer(t.id)}><Play size={12} /></IconButton>}
          {(failed || cancelled) && (
            <IconButton
              className="h-6 w-6"
              title={failed ? "Retry. It continues from where it stopped" : "Start again"}
              aria-label="Retry"
              onClick={() => retryTransfer(t.id).catch((e) => toast.error("Retry failed", errMsg(e)))}
            >
              <RotateCcw size={12} />
            </IconButton>
          )}
          {(running || paused || queued) && (
            <IconButton className="h-6 w-6" tone="danger" title="Cancel" aria-label="Cancel" onClick={() => cancelTransfer(t.id)}><X size={13} /></IconButton>
          )}
        </div>
      </div>
      <div className="mt-1">
        <TransferLine pct={pct} upload={upload} state={lineState} verified={!!t.checksum_verified} />
      </div>
      <div className="mt-1 flex items-center gap-3 text-2xs text-fg-3">
        <span className="min-w-0 flex-1 truncate">{status}</span>
        {!dense && <span className="hidden max-w-[45%] truncate font-mono lg:inline" title={dest}>{dest}</span>}
        {(running || paused) && <span className="tabular shrink-0">{pct.toFixed(0)}%</span>}
      </div>
    </div>
  );
}
