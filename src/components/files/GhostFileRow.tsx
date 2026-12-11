import { ArrowDown, ArrowUp } from "lucide-react";
import { GhostEntry } from "../../stores/ghostStore";
import { formatSpeed } from "../../lib/format";
import { FileIcon } from "./fileIcons";

export function GhostFileRow({ ghost }: { ghost: GhostEntry }) {
  const pct = Math.min(100, Math.max(0, ghost.percent));
  const failed = ghost.state === "failed";
  const done = ghost.state === "completed";
  return (
    <div className="relative flex h-7 items-center gap-2 overflow-hidden px-3 text-sm">
      <div aria-hidden className="absolute inset-x-2 bottom-0 h-px bg-line-1">
        <div
          className={`h-full transition-[width] duration-move ease-settle ${failed ? "bg-danger" : done ? "bg-ok" : "bg-accent"}`}
          style={{ width: `${failed ? 100 : pct}%` }}
        />
      </div>
      <FileIcon name={ghost.fileName} isDir={false} />
      <span className="relative min-w-0 flex-1 truncate text-fg-2">{ghost.fileName}</span>
      <span className="relative flex shrink-0 items-center gap-1.5 text-xs text-fg-3">
        {ghost.direction === "upload" ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
        {failed ? <span className="text-danger">Failed</span> : done ? <span className="text-ok">Done</span> : ghost.state === "paused" ? "Paused" : (
          <>
            {ghost.bps > 0 && <span>{formatSpeed(ghost.bps)}</span>}
            <span className="tabular w-9 text-right">{pct.toFixed(0)}%</span>
          </>
        )}
      </span>
    </div>
  );
}
