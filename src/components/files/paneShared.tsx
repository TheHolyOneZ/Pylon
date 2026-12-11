import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, ArrowUp, Eye, EyeOff, HardDrive, RefreshCw, Server } from "lucide-react";
import type { TypeFilter } from "./PaneSearchBar";
import type { Row } from "./FileList";
import { useFileStore, Pane } from "../../stores/fileStore";
import { EmptyState, IconButton } from "../ui/primitives";
import { isMod, modKey } from "../../lib/path";
import { matchShortcut } from "../../lib/shortcuts";

const EXT: Record<Exclude<TypeFilter, "all" | "folders">, Set<string>> = {
  code: new Set("ts tsx js jsx mjs cjs rs py go sh bash zsh fish php html htm css scss c cpp h hpp java rb swift kt dart lua r sql toml yaml yml json xml ini conf env vue svelte".split(" ")),
  images: new Set("png jpg jpeg gif webp svg bmp tiff tif ico heic heif avif".split(" ")),
  media: new Set("mp4 mkv mov avi wmv flv webm mp3 flac wav ogg aac m4a opus wma".split(" ")),
  docs: new Set("txt md mdx pdf docx doc xlsx xls pptx ppt odt rtf csv tsv epub".split(" ")),
  archives: new Set("zip tar gz tgz bz2 xz zst 7z rar dmg iso pkg deb rpm snap appimage".split(" ")),
};

export function matchesType(entry: { is_dir: boolean; name: string }, type: TypeFilter): boolean {
  if (type === "all") return true;
  if (type === "folders") return entry.is_dir;
  if (entry.is_dir) return false;
  const dot = entry.name.lastIndexOf(".");
  return EXT[type].has(dot > 0 ? entry.name.slice(dot + 1).toLowerCase() : "");
}

function isTypingTarget(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  if (!el) return false;
  return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable || !!el.closest(".xterm");
}

export interface PaneKeyHandlers {
  rows: Row[];
  onOpen: (row: Row) => void;
  onUp: () => void;
  onDelete: () => void;
  onRename: (row: Row) => void;
  onRefresh: () => void;
  onFocusFilter: () => void;
  onEditPath: () => void;
  onNewFolder?: () => void;
  onTransfer?: () => void;
}

export function usePaneKeyboard(pane: Pane, h: PaneKeyHandlers) {
  const ref = useRef(h);
  ref.current = h;
  const typeahead = useRef({ text: "", at: 0 });

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const fs = useFileStore.getState();
      if (fs.activePane !== pane || e.defaultPrevented || isTypingTarget(e.target)) return;
      if (document.querySelector('[role="dialog"], [role="menu"]')) return;
      const { rows } = ref.current;
      const cursor = pane === "local" ? fs.cursorLocal : fs.cursorRemote;
      const idx = cursor ? rows.findIndex((r) => r.path === cursor) : -1;
      const move = (to: number, extend: boolean) => {
        if (!rows.length) return;
        const i = Math.max(0, Math.min(rows.length - 1, to));
        const row = rows[i];
        if (pane === "local") fs.selectLocal(row.path, i, extend, false);
        else fs.selectRemote(row.path, i, extend, false);
      };
      const mod = isMod(e);

      if (matchShortcut("selectAll", e)) {
        e.preventDefault();
        pane === "local" ? fs.selectAllLocal() : fs.selectAllRemote();
        return;
      }
      if (matchShortcut("filter", e)) { e.preventDefault(); ref.current.onFocusFilter(); return; }
      if (matchShortcut("editPath", e)) { e.preventDefault(); ref.current.onEditPath(); return; }
      if (matchShortcut("refresh", e)) { e.preventDefault(); ref.current.onRefresh(); return; }
      if (matchShortcut("newFolder", e)) { e.preventDefault(); ref.current.onNewFolder?.(); return; }
      if (matchShortcut("transferSelection", e)) { e.preventDefault(); ref.current.onTransfer?.(); return; }

      switch (e.key) {
        case "ArrowDown": e.preventDefault(); move(idx < 0 ? 0 : idx + 1, e.shiftKey); return;
        case "ArrowUp":
          e.preventDefault();
          if (e.altKey) ref.current.onUp();
          else move(idx < 0 ? 0 : idx - 1, e.shiftKey);
          return;
        case "Home": e.preventDefault(); move(0, e.shiftKey); return;
        case "End": e.preventDefault(); move(rows.length - 1, e.shiftKey); return;
        case "PageDown": e.preventDefault(); move(idx + 15, e.shiftKey); return;
        case "PageUp": e.preventDefault(); move(idx - 15, e.shiftKey); return;
        case "Enter":
          if (idx >= 0) { e.preventDefault(); ref.current.onOpen(rows[idx]); }
          return;
        case "Backspace": e.preventDefault(); ref.current.onUp(); return;
        case "Delete": e.preventDefault(); ref.current.onDelete(); return;
        case "F2": if (idx >= 0) { e.preventDefault(); ref.current.onRename(rows[idx]); } return;
        case "Escape": fs.setSelection(pane, []); return;
        case "Tab":
          e.preventDefault();
          fs.setActivePane(pane === "local" ? "remote" : "local");
          return;
      }
      if (e.key.length === 1 && !mod && !e.altKey && /\S/.test(e.key)) {
        const now = Date.now();
        const t = typeahead.current;
        t.text = now - t.at > 700 ? e.key.toLowerCase() : t.text + e.key.toLowerCase();
        t.at = now;
        const hit = rows.findIndex((r) => r.name.toLowerCase().startsWith(t.text));
        if (hit >= 0) move(hit, false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pane]);
}

export function PaneHeader({
  pane, label, canBack, canForward, onBack, onForward, onUp, onRefresh, refreshing, children, actions,
}: {
  pane: Pane;
  label: string;
  canBack: boolean;
  canForward: boolean;
  onBack: () => void;
  onForward: () => void;
  onUp: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const { showHidden, toggleHidden, activePane, setActivePane } = useFileStore();
  const active = activePane === pane;
  return (
    <div className="flex h-11 shrink-0 items-center gap-1 border-b border-line-1 bg-ground px-2">
      <button
        type="button"
        onClick={() => setActivePane(pane)}
        className={`mr-1 flex min-w-0 max-w-[40%] shrink-0 items-center gap-1.5 rounded-sm px-1.5 py-1 text-xs font-semibold transition-colors duration-ui ${active ? "text-fg" : "text-fg-3 hover:text-fg-2"}`}
        title={`${label}. Tab switches panes`}
      >
        {pane === "local" ? <HardDrive size={14} className={active ? "text-accent-text" : ""} /> : <Server size={14} className={active ? "text-accent-text" : ""} />}
        <span className="truncate">{label}</span>
      </button>
      <IconButton onClick={onBack} disabled={!canBack} title="Back"><ArrowLeft size={14} /></IconButton>
      <IconButton onClick={onForward} disabled={!canForward} title="Forward"><ArrowRight size={14} /></IconButton>
      <IconButton onClick={onUp} title="Parent folder (Backspace)"><ArrowUp size={14} /></IconButton>
      {children}
      <IconButton onClick={toggleHidden} active={showHidden} title={showHidden ? "Hide hidden files" : "Show hidden files"}>
        {showHidden ? <Eye size={14} /> : <EyeOff size={14} />}
      </IconButton>
      {actions}
      <IconButton onClick={onRefresh} title={`Refresh (F5 / ${modKey()}+R)`}>
        <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
      </IconButton>
    </div>
  );
}

export { EmptyState };

export function LoadingBar() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px overflow-hidden">
      <div className="h-full w-1/3 animate-indeterminate bg-accent" />
    </div>
  );
}
