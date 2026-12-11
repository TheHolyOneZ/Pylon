import { ArrowDown, ArrowUp, X } from "lucide-react";
import { BatchGhost } from "../../stores/ghostStore";
import { formatSpeed } from "../../lib/format";
import { cancelBatch } from "../../lib/tauri";
import { FileIcon } from "./fileIcons";

export function GhostBatchRow({ batch }: { batch: BatchGhost }) {
  const pct = Math.min(100, Math.max(0, batch.percent));
  const failed = batch.state === "failed";
  const done = batch.state === "completed";
  const name = batch.fileName.replace(/[\\/]+$/, "");
  return (
    <div className="group relative flex h-7 items-center gap-2 overflow-hidden px-3 text-sm">
      <div aria-hidden className="absolute inset-x-2 bottom-0 h-px bg-line-1">
        <div
          className={`h-full transition-[width] duration-move ease-settle ${failed ? "bg-danger" : done ? "bg-ok" : "bg-accent"}`}
          style={{ width: `${failed ? 100 : pct}%` }}
        />
      </div>
      <FileIcon name={name} isDir />
      <span className="relative min-w-0 flex-1 truncate text-fg-2">{name}</span>
      <span className="relative flex shrink-0 items-center gap-1.5 text-xs text-fg-3">
        {batch.direction === "upload" ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
        <span className="tabular">{batch.doneFiles + batch.failedFiles}/{batch.totalFiles} files</span>
        {failed ? <span className="text-danger">{batch.failedFiles ? `${batch.failedFiles} failed` : "Stopped"}</span> : done ? <span className="text-ok">Done</span> : (
          <>
            {batch.bps > 0 && <span>{formatSpeed(batch.bps)}</span>}
            <span className="tabular w-9 text-right">{pct.toFixed(0)}%</span>
            <button onClick={() => cancelBatch(batch.batchId)} title="Cancel folder transfer" className="rounded-sm p-0.5 text-fg-3 hover:bg-press hover:text-danger">
              <X size={12} />
            </button>
          </>
        )}
      </span>
    </div>
  );
}
