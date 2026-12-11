import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ChevronRight, Folder, HardDrive, Home, Star, StarOff } from "lucide-react";
import { useFileStore } from "../../stores/fileStore";
import { localCrumbs, modKey, remoteCrumbs } from "../../lib/path";
import * as api from "../../lib/tauri";
import { ContextMenu, ContextMenuEntry } from "./ContextMenu";

interface Props {
  path: string;
  side: "local" | "remote";
  onNavigate: (path: string) => void;
  homePath?: string | null;
  editSignal?: number;
}

export function PathBreadcrumb({ path, side, onNavigate, homePath, editSignal }: Props) {
  const [editing, setEditing] = useState(false);
  const [editVal, setEditVal] = useState(path);
  const [menu, setMenu] = useState<{ x: number; y: number; items: ContextMenuEntry[] } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const trail = useRef<HTMLDivElement>(null);
  const { bookmarks, addBookmark, removeBookmark } = useFileStore();

  const sideBookmarks = bookmarks.filter((b) => b.side === side);
  const current = sideBookmarks.find((b) => b.path === path);
  const crumbs = side === "local" ? localCrumbs(path) : remoteCrumbs(path);

  const lastSignal = useRef(editSignal);
  useEffect(() => {
    if (editSignal && editSignal !== lastSignal.current) startEdit();
    lastSignal.current = editSignal;
  }, [editSignal]);

  const measure = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  useLayoutEffect(() => {
    const box = trail.current;
    const full = measure.current;
    if (!box || !full) return;
    const update = () => setCompact(full.scrollWidth > box.clientWidth - 8);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(box);
    return () => ro.disconnect();
  }, [path, editing, crumbs.length]);

  function openAncestors(e: React.MouseEvent) {
    e.stopPropagation();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const items: ContextMenuEntry[] = crumbs.slice(0, -1).reverse().map((c) => ({
      label: c.label || "/",
      icon: <Folder size={13} />,
      onClick: () => onNavigate(c.path),
    }));
    setMenu({ x: r.left, y: r.bottom + 4, items });
  }

  function startEdit() {
    setEditVal(path);
    setEditing(true);
    requestAnimationFrame(() => inputRef.current?.select());
  }

  function commit() {
    const v = editVal.trim();
    setEditing(false);
    if (v && v !== path) onNavigate(v);
  }

  async function openBookmarks(e: React.MouseEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const items: ContextMenuEntry[] = [
      current
        ? { label: "Remove bookmark", icon: <StarOff size={13} />, onClick: () => removeBookmark(current.id) }
        : { label: "Bookmark this folder", icon: <Star size={13} />, onClick: () => addBookmark(crumbs.at(-1)?.label || path, path, side) },
    ];
    if (homePath) items.push({ label: "Home", icon: <Home size={13} />, onClick: () => onNavigate(homePath) });
    if (side === "local") {
      const drives = await api.getLocalDrives().catch(() => []);
      if (drives.length > 1 || (drives[0] && drives[0].path !== "/")) {
        items.push({ separator: true });
        for (const d of drives) items.push({ label: d.name, icon: <HardDrive size={13} />, onClick: () => onNavigate(d.path.replace(/\\/g, "/")) });
      }
    }
    if (sideBookmarks.length) {
      items.push({ separator: true });
      for (const b of sideBookmarks) items.push({ label: b.label, icon: <Star size={13} className="fill-accent/40 text-accent-text" />, onClick: () => onNavigate(b.path) });
    }
    setMenu({ x: r.left, y: r.bottom + 4, items });
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1">
      {editing ? (
        <input
          ref={inputRef}
          value={editVal}
          onChange={(e) => setEditVal(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") commit();
            if (e.key === "Escape") setEditing(false);
          }}
          spellCheck={false}
          className="h-7 min-w-0 flex-1 rounded-sm bg-sunken px-2 font-mono text-xs text-fg shadow-[inset_0_0_0_1px_var(--accent-line),0_0_0_3px_var(--accent-soft)] outline-none"
        />
      ) : (
        <div
          ref={trail}
          onDoubleClick={startEdit}
          onClick={(e) => { if (e.target === e.currentTarget) startEdit(); }}
          title={`${path}\nClick empty space or press ${modKey()}+L to type a path`}
          className="relative flex h-7 min-w-0 flex-1 items-center overflow-hidden whitespace-nowrap rounded-sm bg-sunken px-1 shadow-[inset_0_0_0_1px_var(--line-1)] transition-shadow duration-ui hover:shadow-[inset_0_0_0_1px_var(--line-3)]"
        >
          <div ref={measure} aria-hidden className="pointer-events-none invisible absolute left-1 top-0 flex h-full items-center">
            {crumbs.map((c, i) => (
              <span key={c.path} className="flex shrink-0 items-center">
                {i > 0 && <ChevronRight size={12} className="shrink-0" />}
                <span className="px-1.5 text-xs font-medium">{c.label}</span>
              </span>
            ))}
          </div>
          {compact && crumbs.length > 1 ? (
            <>
              <button
                onClick={openAncestors}
                title="Show parent folders"
                className="shrink-0 rounded-xs px-1.5 py-0.5 text-xs text-fg-3 transition-colors duration-ui hover:bg-hover hover:text-fg"
              >
                …
              </button>
              <ChevronRight size={12} className="shrink-0 text-fg-4" />
              <span className="min-w-0 truncate px-1.5 text-xs font-medium text-fg">{crumbs.at(-1)?.label}</span>
            </>
          ) : (
            crumbs.map((c, i) => {
              const last = i === crumbs.length - 1;
              return (
                <span key={c.path} className="flex shrink-0 items-center">
                  {i > 0 && <ChevronRight size={12} className="shrink-0 text-fg-4" />}
                  <button
                    onClick={() => !last && onNavigate(c.path)}
                    className={`rounded-xs px-1.5 py-0.5 text-xs transition-colors duration-ui ${last ? "font-medium text-fg" : "text-fg-3 hover:bg-hover hover:text-fg"}`}
                  >
                    {c.label}
                  </button>
                </span>
              );
            })
          )}
        </div>
      )}
      <button
        onClick={openBookmarks}
        title="Bookmarks & locations"
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-sm transition-colors duration-ui hover:bg-hover ${current ? "text-accent-text" : "text-fg-3 hover:text-fg"}`}
      >
        <Star size={13} className={current ? "fill-accent" : ""} />
      </button>
      <AnimatePresence>{menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />}</AnimatePresence>
    </div>
  );
}
