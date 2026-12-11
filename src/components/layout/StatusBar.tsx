import { ArrowLeftRight, KeyRound, Lock, RefreshCw } from "lucide-react";
import { useConnectionStore } from "../../stores/connectionStore";
import { useTransferStore, isActive } from "../../stores/transferStore";
import { useSyncStore } from "../../stores/syncStore";
import { useUiStore } from "../../stores/uiStore";
import { formatSpeed } from "../../lib/format";

export function StatusBar() {
  const { connections, activeSessionId, vaultUnlocked } = useConnectionStore();
  const { transfers, speedBps } = useTransferStore();
  const syncs = useSyncStore((s) => s.syncs);
  const { setTransferDrawer, setActiveTab, setVaultModal } = useUiStore();

  const conn = connections.find((c) => c.id === activeSessionId);
  const active = transfers.filter((t) => isActive(t.state));
  const totalBytes = active.reduce((a, t) => a + (t.total_bytes || 0), 0);
  const doneBytes = active.reduce((a, t) => a + (t.transferred_bytes || 0), 0);
  const pct = totalBytes > 0 ? (doneBytes / totalBytes) * 100 : 0;
  const bps = active.reduce((a, t) => a + (speedBps[t.id] ?? 0), 0);
  const watching = syncs.filter((s) => s.active).length;

  return (
    <div className="relative flex h-7 shrink-0 select-none items-center gap-4 border-t border-line-1 bg-ground px-3 text-2xs text-fg-3">
      {conn ? (
        <div className="flex min-w-0 items-center gap-2" title={conn.server_fingerprint ?? undefined}>
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${typeof conn.state === "object" ? "bg-danger" : "bg-accent"}`} />
          <span className="truncate font-mono text-fg-2">{conn.username}@{conn.host}{conn.port !== 22 ? `:${conn.port}` : ""}</span>
          {conn.server_key_type && <span className="hidden truncate font-mono md:inline">{conn.server_key_type}</span>}
          {conn.server_version && <span className="hidden truncate lg:inline">{conn.server_version.replace(/^SSH-2\.0-/, "")}</span>}
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full shadow-[inset_0_0_0_1.5px_rgb(var(--c-fg-4))]" />
          Not connected
        </div>
      )}

      <div className="flex-1" />

      {active.length > 0 && (
        <button onClick={() => setTransferDrawer(true)} className="flex items-center gap-2 rounded-xs px-1.5 py-0.5 transition-colors duration-ui hover:bg-hover hover:text-fg" title="Show transfers">
          <ArrowLeftRight size={12} className="text-accent-text" />
          <span className="text-fg-2">{active.length} transfer{active.length > 1 ? "s" : ""}</span>
          <span className="tabular">{pct.toFixed(0)}%</span>
          {bps > 0 && <span className="tabular text-accent-text">{formatSpeed(bps)}</span>}
        </button>
      )}
      {watching > 0 && (
        <button onClick={() => setActiveTab("sync")} className="flex items-center gap-1.5 rounded-xs px-1.5 py-0.5 transition-colors duration-ui hover:bg-hover hover:text-fg" title="Sync watchers">
          <RefreshCw size={11} />
          {watching} watching
        </button>
      )}
      <button onClick={() => setVaultModal(true)} className="flex items-center gap-1.5 rounded-xs px-1.5 py-0.5 transition-colors duration-ui hover:bg-hover hover:text-fg" title="ZVault">
        {vaultUnlocked ? <KeyRound size={11} /> : <Lock size={11} />}
        {vaultUnlocked ? "Vault unlocked" : "Vault locked"}
      </button>

    </div>
  );
}
