import { useEffect, useMemo, useState } from "react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ChevronDown, FolderOpen, Pencil, Plus, RefreshCw, Square, X } from "lucide-react";
import { useFileStore } from "../../stores/fileStore";
import { useConnectionStore } from "../../stores/connectionStore";
import { useSyncStore, SyncEventEntry } from "../../stores/syncStore";
import { PersistedWatcherConfig, SyncConfig, SyncConfirmRequest, SyncRule } from "../../types";
import * as api from "../../lib/tauri";
import { errMsg, formatBytes } from "../../lib/format";
import { toast } from "../../stores/toastStore";
import { Button, Callout, EmptyState, Field, IconButton, Input, Modal, ModalBody, ModalFooter, Select, SettingRow, Switch } from "../ui/primitives";

const RULES: { value: SyncRule; label: string; desc: string }[] = [
  { value: "always_overwrite", label: "Always overwrite", desc: "Upload every change and replace the copy on the server." },
  { value: "new_files_only", label: "New files only", desc: "Upload files the server doesn't have yet. Never replace one." },
  { value: "update_existing_only", label: "Update existing only", desc: "Replace files that already exist on the server. Skip new ones." },
  { value: "confirm_on_overwrite", label: "Ask before replacing", desc: "Upload new files right away. Ask before replacing or deleting one." },
  { value: "confirm_all", label: "Ask every time", desc: "Ask before every upload, replacement and deletion." },
];

const RULE_OPTIONS = RULES.map((r) => ({ value: r.value, label: r.label, hint: r.desc }));

const EVENT_LABEL: Record<string, string> = {
  modified: "Uploaded",
  created: "Folder created",
  deleted: "Deleted",
  error: "Failed",
  skipped: "Skipped",
  protected: "Protected",
  size_limit: "Too large",
  dry_run_upload: "Would upload",
  dry_run_delete: "Would delete",
};

function WatchLine({ tone, dashed }: { tone: "live" | "idle" | "danger" | "warn"; dashed?: boolean }) {
  const stroke = { live: "rgb(var(--c-accent))", idle: "rgb(var(--c-fg-4))", danger: "rgb(var(--c-danger))", warn: "rgb(var(--c-warn))" }[tone];
  return (
    <svg width="34" height="12" viewBox="0 0 34 12" className="shrink-0 text-fg-3" aria-hidden>
      <path d="M3 4v7M1 11h4M31 4v7M29 11h4" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" fill="none" />
      <path d="M3 4 Q17 8.5 31 4" stroke={stroke} strokeWidth="1.4" fill="none" strokeDasharray={dashed ? "2 2" : undefined} strokeLinecap="round" />
    </svg>
  );
}

interface WatcherForm {
  label: string;
  localRoot: string;
  remoteRoot: string;
  rule: SyncRule;
  stripMetadata: boolean;
  protectedPatterns: string;
  maxFileSizeKb: string;
  syncDeletes: boolean;
  dryRun: boolean;
  initialSyncOnly: boolean;
  keepOnDisconnect: boolean;
}

function formFrom(sync?: SyncConfig): WatcherForm {
  const fs = useFileStore.getState();
  return {
    label: sync?.label ?? "",
    localRoot: sync?.local_root ?? fs.localPath,
    remoteRoot: sync?.remote_root ?? (fs.remotePath || "/"),
    rule: sync?.rule ?? "always_overwrite",
    stripMetadata: sync?.strip_metadata ?? false,
    protectedPatterns: (sync?.protected_patterns ?? []).join("\n"),
    maxFileSizeKb: sync?.max_file_size_kb != null ? String(sync.max_file_size_kb) : "",
    syncDeletes: sync?.sync_deletes ?? false,
    dryRun: sync?.dry_run ?? false,
    initialSyncOnly: sync?.initial_sync_only ?? false,
    keepOnDisconnect: sync?.keep_on_disconnect ?? false,
  };
}

function lastSegment(p: string) {
  const parts = p.replace(/\\/g, "/").split("/").filter(Boolean);
  return parts.at(-1) ?? "";
}

function WatcherModal({ sync, sessionId, onClose, onSaved }: { sync?: SyncConfig; sessionId: string; onClose: () => void; onSaved: (cfg: SyncConfig) => void }) {
  const editing = !!sync;
  const [f, setF] = useState<WatcherForm>(() => formFrom(sync));
  const [more, setMore] = useState(() => !!sync && (sync.protected_patterns?.length > 0 || !!sync.max_file_size_kb || sync.sync_deletes || sync.dry_run || sync.initial_sync_only));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof WatcherForm>(k: K, v: WatcherForm[K]) => setF((s) => ({ ...s, [k]: v }));
  const rule = RULES.find((r) => r.value === f.rule);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.localRoot.trim() || !f.remoteRoot.trim()) {
      setError("Pick a local folder and a server folder.");
      return;
    }
    const maxKb = f.maxFileSizeKb.trim() ? parseInt(f.maxFileSizeKb.trim(), 10) || null : null;
    setLoading(true);
    setError("");
    try {
      const config = await api.startSync({
        ...(editing ? { replaceId: sync!.id, keepOnDisconnect: f.keepOnDisconnect } : {}),
        sessionId,
        localRoot: f.localRoot.trim(),
        remoteRoot: f.remoteRoot.trim(),
        label: f.label.trim() || lastSegment(f.localRoot) || "Sync",
        stripMetadata: f.stripMetadata,
        rule: f.rule,
        protectedPatterns: f.protectedPatterns.split("\n").map((l) => l.trim()).filter(Boolean),
        dryRun: f.dryRun,
        maxFileSizeKb: maxKb,
        syncDeletes: f.syncDeletes,
        initialSyncOnly: f.initialSyncOnly,
        ...(editing
          ? { preserveTimestamps: sync!.preserve_timestamps, mirrorPermissions: sync!.mirror_permissions, excludePatterns: sync!.exclude_patterns }
          : {}),
      });
      onSaved(config);
      onClose();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      onClose={onClose}
      title={editing ? `Edit ${sync!.label}` : "Add a sync watcher"}
      subtitle={editing ? "Saving stops this watcher and starts it again with the new settings." : "Pylon watches the local folder and uploads each change to the server folder as you save."}
    >
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <ModalBody className="space-y-4">
          <Field label="Name" hint="Shown in the watcher list. Leave it empty to use the folder name.">
            <Input value={f.label} onChange={(e) => set("label", e.target.value)} placeholder={lastSegment(f.localRoot) || "site"} data-autofocus />
          </Field>
          <div className="grid grid-cols-[1fr_auto] items-end gap-1.5">
            <Field label="Local folder">
              <Input mono value={f.localRoot} onChange={(e) => set("localRoot", e.target.value)} placeholder="/home/you/projects/site/dist" />
            </Field>
            <IconButton
              className="h-8 w-8 bg-raised shadow-ring"
              title="Choose a folder"
              aria-label="Choose a folder"
              onClick={async () => {
                const d = await openDialog({ directory: true, multiple: false, defaultPath: f.localRoot || undefined }).catch(() => null);
                if (typeof d === "string") set("localRoot", d);
              }}
            >
              <FolderOpen size={14} />
            </IconButton>
          </div>
          <Field label="Server folder">
            <Input mono value={f.remoteRoot} onChange={(e) => set("remoteRoot", e.target.value)} placeholder="/var/www/site" />
          </Field>
          <Field label="When a file changes" hint={rule?.desc}>
            <Select value={f.rule} onChange={(v) => set("rule", v)} options={RULE_OPTIONS} label="When a file changes" />
          </Field>
          <div>
            <SettingRow label="Strip metadata" hint="Remove EXIF, GPS and document details from images and PDFs before they go up. A file that can't be cleaned is not uploaded.">
              <Switch checked={f.stripMetadata} onChange={(v) => set("stripMetadata", v)} label="Strip metadata" />
            </SettingRow>
            {editing && (
              <SettingRow label="Keep syncing when disconnected" hint="Changes wait while the server is away and go up when ZVault reconnects it.">
                <Switch checked={f.keepOnDisconnect} onChange={(v) => set("keepOnDisconnect", v)} label="Keep syncing when disconnected" />
              </SettingRow>
            )}
          </div>

          <div>
            <button
              type="button"
              aria-expanded={more}
              onClick={() => setMore((v) => !v)}
              className="-ml-1 flex items-center gap-1.5 rounded-xs px-1 py-0.5 text-xs font-medium text-fg-2 transition-colors duration-ui hover:text-fg"
            >
              <ChevronDown size={13} className={`transition-transform duration-ui ease-settle ${more ? "rotate-180" : ""}`} />
              More options
            </button>
            <AnimatePresence initial={false}>
              {more && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="space-y-4 pt-3">
                    <Field label="Protected paths" hint="Gitignore patterns relative to the server folder, one per line. Matching paths are never uploaded, replaced or deleted.">
                      <textarea
                        value={f.protectedPatterns}
                        onChange={(e) => set("protectedPatterns", e.target.value)}
                        rows={3}
                        spellCheck={false}
                        placeholder={".env\nuploads/\n*.secret"}
                        className="field resize-y font-mono text-xs"
                      />
                    </Field>
                    <Field label="Largest file to sync" hint="Bigger files are skipped and logged. Leave it empty for no limit.">
                      <div className="flex items-center gap-2">
                        <Input type="number" min={1} value={f.maxFileSizeKb} onChange={(e) => set("maxFileSizeKb", e.target.value)} placeholder="10240" className="tabular !w-32" />
                        <span className="text-xs text-fg-3">KB</span>
                      </div>
                    </Field>
                    <div>
                      <SettingRow label="Mirror deletions" hint="When you delete a local file, delete it on the server too.">
                        <Switch checked={f.syncDeletes} onChange={(v) => set("syncDeletes", v)} label="Mirror deletions" />
                      </SettingRow>
                      <SettingRow label="Dry run" hint="Log what would be uploaded or deleted, and change nothing on the server.">
                        <Switch checked={f.dryRun} onChange={(v) => set("dryRun", v)} label="Dry run" />
                      </SettingRow>
                      <SettingRow label="Stop after the first sync" hint="Upload the folder once, then stop watching.">
                        <Switch checked={f.initialSyncOnly} onChange={(v) => set("initialSyncOnly", v)} label="Stop after the first sync" />
                      </SettingRow>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {error && <Callout tone="danger" icon={<AlertTriangle size={13} />}>{error}</Callout>}
        </ModalBody>
        <ModalFooter>
          <Button variant="quiet" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" loading={loading}>
            {editing ? "Save and restart" : "Start watching"}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

function ConfirmRow({ req, onDecide }: { req: SyncConfirmRequest; onDecide: (requestId: string, approved: boolean) => void }) {
  const verb: Record<string, string> = { overwrite: "Replace", new_file: "Upload", delete: "Delete", sync: "Sync" };
  const action = verb[req.reason] ?? "Sync";
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.16 }}
      className="overflow-hidden border-b border-line-1 bg-warn/[0.06]"
    >
      <div className="flex items-center gap-3 px-4 py-2">
        <AlertTriangle size={13} className="shrink-0 text-warn" />
        <p className="min-w-0 flex-1 truncate text-xs text-fg-2">
          {req.sync_label} wants to {action.toLowerCase()} <span className="font-mono text-fg">{req.rel_path}</span>
        </p>
        <Button size="sm" variant="quiet" onClick={() => onDecide(req.request_id, false)}>Skip</Button>
        <Button size="sm" variant={req.reason === "delete" ? "danger" : "secondary"} onClick={() => onDecide(req.request_id, true)}>{action}</Button>
      </div>
    </motion.div>
  );
}

function WatcherRow({
  s, selected, error, pending, onSelect, onEdit, onStop,
}: {
  s: SyncConfig; selected: boolean; error?: string; pending: number; onSelect: () => void; onEdit: () => void; onStop: () => void;
}) {
  const tone = error ? "danger" : pending ? "warn" : s.active ? "live" : "idle";
  const notes = [
    s.dry_run && "Dry run",
    s.keep_on_disconnect && "Keeps syncing offline",
    s.strip_metadata && "Strips metadata",
    !s.active && "Finished",
  ].filter(Boolean) as string[];
  return (
    <div className={`group relative rounded-sm px-2.5 py-2 transition-colors duration-ui ${selected ? "bg-raised shadow-[inset_0_0_0_1px_var(--line-1)]" : "hover:bg-hover"}`}>
      <button type="button" aria-pressed={selected} aria-label={`Show ${s.label}`} onClick={onSelect} className="absolute inset-0 rounded-sm" />
      <div className="pointer-events-none relative flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg">{s.label}</span>
        {pending > 0 && <span className="tabular rounded-full bg-warn/15 px-1.5 text-2xs font-semibold leading-[17px] text-warn">{pending} to confirm</span>}
        <div className="pointer-events-auto flex shrink-0 items-center opacity-70 transition-opacity duration-ui group-hover:opacity-100 focus-within:opacity-100">
          <IconButton className="h-6 w-6" title="Edit watcher" aria-label={`Edit ${s.label}`} onClick={(e) => { e.stopPropagation(); onEdit(); }}>
            <Pencil size={12} />
          </IconButton>
          <IconButton className="h-6 w-6" tone="danger" title="Stop watching" aria-label={`Stop ${s.label}`} onClick={(e) => { e.stopPropagation(); onStop(); }}>
            <Square size={11} />
          </IconButton>
        </div>
      </div>
      <div className="pointer-events-none relative mt-1 flex min-w-0 items-center gap-1.5 font-mono text-2xs text-fg-3">
        <span className="min-w-0 truncate" title={s.local_root}>{s.local_root}</span>
        <WatchLine tone={tone} dashed={s.dry_run || !s.active} />
        <span className="min-w-0 shrink-[2] truncate" title={s.remote_root}>{s.remote_root}</span>
      </div>
      {error ? (
        <p className="pointer-events-none relative mt-1 line-clamp-2 text-2xs text-danger" title={error}>{error}</p>
      ) : (
        <p className="tabular pointer-events-none relative mt-1 flex flex-wrap gap-x-3 text-2xs text-fg-3">
          <span>{s.events_processed} {s.events_processed === 1 ? "change" : "changes"}</span>
          {s.bytes_synced > 0 && <span>{formatBytes(s.bytes_synced)}</span>}
          {notes.map((n) => <span key={n}>{n}</span>)}
        </p>
      )}
    </div>
  );
}

function SuspendedRow({ s, onRemove }: { s: PersistedWatcherConfig; onRemove: () => void }) {
  return (
    <div className="group rounded-sm px-2.5 py-2 hover:bg-hover">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-sm text-fg-2">{s.label}</span>
        <span className="shrink-0 text-2xs text-fg-3">Waiting</span>
        <IconButton className="h-6 w-6" tone="danger" title="Remove watcher" aria-label={`Remove ${s.label}`} onClick={onRemove}>
          <X size={12} />
        </IconButton>
      </div>
      <div className="mt-1 flex min-w-0 items-center gap-1.5 font-mono text-2xs text-fg-3">
        <span className="min-w-0 truncate">{s.local_root}</span>
        <WatchLine tone="idle" dashed />
        <span className="min-w-0 truncate">{s.remote_root}</span>
      </div>
      <p className="mt-1 text-2xs text-fg-3">
        Resumes when ZVault connects to <span className="font-mono">{s.expected_host}{s.expected_port !== 22 ? `:${s.expected_port}` : ""}</span>
      </p>
    </div>
  );
}

function EventRow({ e, label }: { e: SyncEventEntry; label?: string }) {
  const kindLabel = e.skipped && e.kind === "skipped" ? "Skipped" : EVENT_LABEL[e.kind] ?? e.kind;
  const tone =
    e.kind === "error" ? "text-danger" : e.kind === "deleted" ? "text-danger" : e.skipped ? "text-fg-3" : e.kind.startsWith("dry_run") ? "text-warn" : "text-accent-text";
  return (
    <div className={`flex h-7 items-center gap-3 rounded-xs px-2 text-xs hover:bg-hover ${e.skipped && e.kind !== "error" ? "opacity-70" : ""}`}>
      <span className={`w-[92px] shrink-0 font-medium ${tone}`}>{kindLabel}</span>
      <span className="min-w-0 flex-1 truncate font-mono text-fg-2" title={e.relPath}>{e.relPath}</span>
      {label && <span className="hidden max-w-[120px] shrink-0 truncate text-2xs text-fg-3 md:inline">{label}</span>}
      <span className="tabular w-[84px] shrink-0 whitespace-nowrap text-right text-2xs text-fg-3">
        {new Date(e.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
      </span>
    </div>
  );
}

export function SyncPanel() {
  const store = useSyncStore();
  const { syncs, suspendedSyncs, events, errors, confirms } = store;
  const [adding, setAdding] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<SyncConfig | null>(null);
  const { activeSessionId, connections } = useConnectionStore();
  const activeConnection = connections.find((c) => c.id === activeSessionId);
  const canAdd = activeConnection?.from_vault === true;

  useEffect(() => {
    api.listSyncs().then(store.setSyncs).catch(() => {});
    api.listSuspendedSyncs().then(store.setSuspendedSyncs).catch(() => {});
  }, []);

  useEffect(() => {
    if (selectedId && !syncs.find((s) => s.id === selectedId)) setSelectedId(null);
  }, [syncs, selectedId]);

  async function stopSync(s: SyncConfig) {
    try {
      await api.stopSync(s.id);
      store.removeSync(s.id);
      toast.info(`Stopped watching ${s.label}`, "Files already on the server stay there.");
    } catch (e) {
      toast.error(`Couldn't stop ${s.label}`, errMsg(e));
    }
  }

  async function removeSuspended(id: string) {
    try {
      await api.deleteSuspendedSync(id);
      store.removeSuspendedSync(id);
    } catch (e) {
      toast.error("Couldn't remove the watcher", errMsg(e));
    }
  }

  async function changeRule(id: string, rule: SyncRule) {
    const prev = syncs.find((s) => s.id === id)?.rule;
    store.patchSyncRule(id, rule);
    try {
      await api.updateSyncRule(id, rule);
    } catch (e) {
      if (prev !== undefined) store.patchSyncRule(id, prev);
      toast.error("Couldn't change the rule", errMsg(e));
    }
  }

  async function changeKeep(id: string, keep: boolean) {
    store.patchSyncKeepOnDisconnect(id, keep);
    try {
      await api.updateSyncKeepOnDisconnect(id, keep);
    } catch (e) {
      store.patchSyncKeepOnDisconnect(id, !keep);
      toast.error("Couldn't change that setting", errMsg(e));
    }
  }

  async function changeDryRun(id: string, dryRun: boolean) {
    store.patchSyncDryRun(id, dryRun);
    try {
      await api.updateSyncDryRun(id, dryRun);
    } catch (e) {
      store.patchSyncDryRun(id, !dryRun);
      toast.error("Couldn't change dry run", errMsg(e));
    }
  }

  async function decide(requestId: string, approved: boolean) {
    try {
      await api.confirmSyncOperation(requestId, approved);
    } catch (e) {
      toast.error("Couldn't send your answer", errMsg(e));
    }
    store.removeConfirm(requestId);
  }

  const selected = syncs.find((s) => s.id === selectedId);
  const labelById = useMemo(() => Object.fromEntries(syncs.map((s) => [s.id, s.label])), [syncs]);
  const visibleEvents = selected ? events.filter((e) => e.syncId === selected.id) : events;
  const watching = syncs.filter((s) => s.active).length;

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line-1 bg-ground px-4 py-2">
        <h1 className="display text-xl text-fg">Sync</h1>
        <span className="tabular flex items-center gap-2 text-xs text-fg-3">
          <span>{watching ? `${watching} watching` : "No watchers running"}</span>
          {confirms.length > 0 && <span className="text-warn">{confirms.length} waiting for you</span>}
        </span>
        <div className="flex-1" />
        {!canAdd && <span className="text-2xs text-fg-3">{activeSessionId ? "Watchers need a server saved in ZVault" : "Connect to a ZVault server first"}</span>}
        <Button size="sm" variant="primary" icon={<Plus size={13} />} onClick={() => setAdding(true)} disabled={!canAdd}>
          Add watcher
        </Button>
      </div>

      <AnimatePresence initial={false}>
        {confirms.map((req) => <ConfirmRow key={req.request_id} req={req} onDecide={decide} />)}
      </AnimatePresence>

      <div className="flex min-h-0 flex-1">
        <div className="flex w-[300px] shrink-0 flex-col border-r border-line-1 lg:w-[340px]">
          <div className="flex h-9 shrink-0 items-center border-b border-line-1 px-4 text-2xs font-semibold text-fg-3">Watchers</div>
          <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
            {syncs.length === 0 && suspendedSyncs.length === 0 ? (
              <EmptyState
                icon={<RefreshCw size={18} />}
                title="No watchers yet"
                hint={canAdd ? "Add one to upload a local folder to this server every time you save." : "Connect to a server saved in ZVault, then add a watcher."}
                action={canAdd ? <Button size="sm" icon={<Plus size={13} />} onClick={() => setAdding(true)}>Add watcher</Button> : undefined}
              />
            ) : (
              <div className="space-y-0.5">
                {syncs.map((s) => (
                  <WatcherRow
                    key={s.id}
                    s={s}
                    selected={selectedId === s.id}
                    error={errors[s.id]}
                    pending={confirms.filter((c) => c.sync_id === s.id).length}
                    onSelect={() => setSelectedId(selectedId === s.id ? null : s.id)}
                    onEdit={() => setEditing(s)}
                    onStop={() => stopSync(s)}
                  />
                ))}
                {suspendedSyncs.map((s) => <SuspendedRow key={s.id} s={s} onRemove={() => removeSuspended(s.id)} />)}
              </div>
            )}
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-9 shrink-0 items-center gap-2 border-b border-line-1 px-4">
            <span className="min-w-0 truncate text-2xs font-semibold text-fg-3">{selected ? selected.label : "All changes"}</span>
            {selected && (
              <Button size="xs" variant="ghost" onClick={() => setSelectedId(null)}>Show all</Button>
            )}
            <span className="tabular ml-auto text-2xs text-fg-3">{visibleEvents.length ? `${visibleEvents.length} logged` : ""}</span>
          </div>
          {selected && (
            <div className="shrink-0 border-b border-line-1 px-4 py-1">
              <SettingRow label="When a file changes" hint={RULES.find((r) => r.value === selected.rule)?.desc}>
                <Select size="sm" value={selected.rule ?? "always_overwrite"} onChange={(r) => changeRule(selected.id, r)} options={RULE_OPTIONS} label="When a file changes" minWidth={280} className="!w-[190px]" />
              </SettingRow>
              <SettingRow label="Keep syncing when disconnected" hint="Changes wait and go up when ZVault reconnects the server.">
                <Switch checked={selected.keep_on_disconnect ?? false} onChange={(v) => changeKeep(selected.id, v)} label="Keep syncing when disconnected" />
              </SettingRow>
              <SettingRow label="Dry run" hint="Log what would change, and leave the server alone.">
                <Switch checked={selected.dry_run ?? false} onChange={(v) => changeDryRun(selected.id, v)} label="Dry run" />
              </SettingRow>
              {(selected.protected_patterns?.length > 0 || selected.max_file_size_kb || selected.sync_deletes) && (
                <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line-1 py-2.5 text-2xs text-fg-3">
                  {selected.protected_patterns?.length > 0 && <span>Protected: <span className="font-mono text-fg-2">{selected.protected_patterns.join(", ")}</span></span>}
                  {selected.max_file_size_kb && <span className="tabular">Skips files over {formatBytes(selected.max_file_size_kb * 1024)}</span>}
                  {selected.sync_deletes && <span className="text-danger">Mirrors deletions</span>}
                </p>
              )}
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto px-2 py-1.5">
            {visibleEvents.length === 0 ? (
              <EmptyState
                title="No changes yet"
                hint={syncs.length ? "Save a file in a watched folder and it shows up here as it goes to the server." : "Changes show up here once a watcher is running."}
              />
            ) : (
              visibleEvents.map((e) => <EventRow key={e.id} e={e} label={selected ? undefined : labelById[e.syncId]} />)
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {adding && activeSessionId && (
          <WatcherModal key="add-watcher" sessionId={activeSessionId} onClose={() => setAdding(false)} onSaved={(cfg) => store.addSync(cfg)} />
        )}
        {editing && activeSessionId && (
          <WatcherModal
            key="edit-watcher"
            sync={editing}
            sessionId={activeSessionId}
            onClose={() => setEditing(null)}
            onSaved={(cfg) => {
              store.removeSync(editing.id);
              store.addSync(cfg);
              setEditing(null);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
