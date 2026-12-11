import { useEffect, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { EmptyState } from "../ui/primitives";
import { useTransferStore, isActive, isFailed } from "../../stores/transferStore";
import { TransferRow } from "./TransferRow";
import { Button, Segmented } from "../ui/primitives";
import { formatSpeed } from "../../lib/format";

type Filter = "all" | "active" | "failed" | "done";

export function TransfersPanel() {
  const { transfers, speedBps, fetchTransfers, clearCompleted, cancelTransfer } = useTransferStore();
  const [filter, setFilter] = useState<Filter>("all");
  useEffect(() => { fetchTransfers().catch(() => {}); }, []);

  const active = transfers.filter((t) => isActive(t.state));
  const failed = transfers.filter((t) => isFailed(t.state));
  const list = transfers.filter((t) =>
    filter === "all" ? true : filter === "active" ? isActive(t.state) : filter === "failed" ? isFailed(t.state) : t.state === "completed",
  );
  const bps = active.reduce((a, t) => a + (speedBps[t.id] ?? 0), 0);

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line-1 bg-ground px-4 py-2">
        <h1 className="display text-xl text-fg">Transfers</h1>
        <span className="tabular flex min-w-0 items-center gap-2 text-xs text-fg-3">
          {active.length ? <span>{active.length} active</span> : <span>Nothing moving</span>}
          {bps > 0 && <span className="text-accent-text">{formatSpeed(bps)}</span>}
          {failed.length > 0 && <span className="text-danger">{failed.length} failed</span>}
        </span>
        <div className="flex-1" />
        <Segmented
          value={filter}
          onChange={setFilter}
          label="Show"
          options={[
            { value: "all", label: "All" },
            { value: "active", label: <>Active{active.length ? <span className="tabular text-fg-3">{active.length}</span> : null}</> },
            { value: "failed", label: <>Failed{failed.length ? <span className="tabular text-fg-3">{failed.length}</span> : null}</> },
            { value: "done", label: "Done" },
          ]}
        />
        {active.length > 1 && <Button size="sm" variant="danger" onClick={() => active.forEach((t) => cancelTransfer(t.id))}>Cancel all</Button>}
        <Button size="sm" onClick={clearCompleted} disabled={transfers.length === active.length}>Clear finished</Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl px-3 py-2">
          {list.length === 0 ? (
            <EmptyState
              className="py-24"
              icon={<ArrowLeftRight size={18} />}
              title={filter === "all" ? "Nothing on the line yet" : filter === "failed" ? "No failed transfers" : "Nothing here"}
              hint={filter === "all" ? "Drag files from one pane to the other. Each upload and download shows up here with its speed, progress and checksum." : "Switch to All to see every transfer from this session."}
            />
          ) : (
            <div className="divide-y divide-line-1">{list.map((t) => <TransferRow key={t.id} t={t} />)}</div>
          )}
        </div>
      </div>
    </div>
  );
}
