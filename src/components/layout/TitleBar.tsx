import { useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { KeyRound, Lock, Plug, Plus, Search, Server, X } from "lucide-react";
import { AnimatePresence } from "framer-motion";
import { useConnectionStore } from "../../stores/connectionStore";
import { useUiStore } from "../../stores/uiStore";
import { useTransferStore, isActive } from "../../stores/transferStore";
import { isMac, modKey } from "../../lib/path";
import { usePulse } from "../../lib/usePulse";
import { AppIcon } from "../ui/primitives";
import { useServerStore } from "../../stores/serverStore";
import { ContextMenu, ContextMenuEntry } from "../files/ContextMenu";
import { shortcutHint } from "../../lib/shortcuts";
import { liveSessionFor, liveSessionForCredential, useOpenConnection } from "./useOpenConnection";

function MinimizeIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2">
      <path d="M1.5 6.5h9" />
    </svg>
  );
}

function MaximizeIcon({ maximized }: { maximized: boolean }) {
  return maximized ? (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2">
      <rect x="3" y="1" width="8" height="8" rx="1" />
      <path d="M1 3.5v6A1.5 1.5 0 0 0 2.5 11h6" />
    </svg>
  ) : (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2">
      <rect x="1.5" y="1.5" width="9" height="9" rx="1" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
      <path d="m2 2 8 8M10 2l-8 8" />
    </svg>
  );
}

function TitleLine() {
  const transfers = useTransferStore((s) => s.transfers);
  const active = transfers.filter((t) => isActive(t.state));
  const running = active.some((t) => t.state === "running");
  const paused = active.length > 0 && !running;
  const total = active.reduce((a, t) => a + (t.total_bytes || 0), 0);
  const done = active.reduce((a, t) => a + (t.transferred_bytes || 0), 0);
  const pct = total > 0 ? Math.min(100, (done / total) * 100) : 0;
  const downloads = active.filter((t) => t.direction === "download").length;
  const reverse = downloads > active.length / 2;
  const wrap = useRef<HTMLDivElement>(null);
  const pulse = useRef<HTMLDivElement>(null);
  const pctRef = useRef(pct);
  pctRef.current = pct;

  usePulse(running, 1.8, (t) => {
    const el = pulse.current;
    const w = wrap.current?.clientWidth ?? 0;
    if (!el) return;
    if (t < 0) {
      el.style.opacity = "0";
      return;
    }
    const span = (w * pctRef.current) / 100;
    const len = Math.min(40, span * 0.4);
    const x = reverse ? w - span + (1 - t) * Math.max(0, span - len) : t * Math.max(0, span - len);
    el.style.opacity = span > 24 ? String(Math.sin(Math.PI * t) * 0.9 + 0.1) : "0";
    el.style.width = `${len}px`;
    el.style.transform = `translateX(${x}px)`;
  });

  return (
    <div ref={wrap} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-line-1">
      {active.length > 0 && (
        <>
          <div
            className={`absolute bottom-0 h-px transition-[width] duration-move ease-settle ${paused ? "bg-warn/70" : "bg-accent/70"} ${reverse ? "right-0" : "left-0"}`}
            style={{ width: `${pct}%` }}
          />
          <div ref={pulse} className="absolute bottom-0 left-0 h-[2px] rounded-full bg-accent opacity-0" />
        </>
      )}
    </div>
  );
}

export function TitleBar() {
  const { connections, activeSessionId, setActiveSession, disconnectFromServer, vaultUnlocked, credentials } = useConnectionStore();
  const { setActiveTab, setConnectModal, setVaultModal, setCommandPalette, activeTab } = useUiStore();
  const servers = useServerStore((s) => s.servers);
  const { openServer, openCredential, hostKeyElement } = useOpenConnection();
  const [openMenu, setOpenMenu] = useState<{ x: number; y: number } | null>(null);
  const [maximized, setMaximized] = useState(false);
  const mac = isMac();

  useEffect(() => {
    const win = getCurrentWindow();
    let unlisten: (() => void) | undefined;
    win.isMaximized().then(setMaximized).catch(() => {});
    win.onResized(() => win.isMaximized().then(setMaximized).catch(() => {})).then((fn) => { unlisten = fn; });
    return () => unlisten?.();
  }, []);

  const sorted = [...servers].sort((a, b) => (b.lastConnected ?? "").localeCompare(a.lastConnected ?? "") || a.label.localeCompare(b.label));
  const menuItems: ContextMenuEntry[] = [
    ...(sorted.length ? [{ heading: "Servers" } as ContextMenuEntry] : []),
    ...sorted.map((srv): ContextMenuEntry => ({
      label: srv.label,
      icon: <Server size={13} />,
      shortcut: liveSessionFor(srv) ? "Open" : undefined,
      onClick: () => openServer(srv),
    })),
    ...(vaultUnlocked
      ? [
          ...(credentials.length ? [{ heading: "ZVault" } as ContextMenuEntry] : []),
          ...credentials.map((cred): ContextMenuEntry => ({
            label: cred.label,
            icon: <KeyRound size={13} />,
            shortcut: liveSessionForCredential(cred.id) ? "Open" : undefined,
            onClick: () => { openCredential(cred); },
          })),
        ]
      : [{ heading: "ZVault" } as ContextMenuEntry, { label: "Unlock ZVault…", icon: <Lock size={13} />, onClick: () => setVaultModal(true) } as ContextMenuEntry]),
    { separator: true },
    { label: "New connection…", icon: <Plug size={13} />, shortcut: shortcutHint("connect"), onClick: () => setConnectModal(true) },
  ];

  const win = getCurrentWindow();
  const winBtn = "flex h-full w-11 items-center justify-center text-fg-3 transition-colors duration-tap";

  return (
    <div
      data-tauri-drag-region
      onDoubleClick={(e) => { if (e.target === e.currentTarget && !mac) win.toggleMaximize(); }}
      className="relative flex h-10 shrink-0 select-none items-center bg-ground"
    >
      <div data-tauri-drag-region className={`pointer-events-none flex shrink-0 items-center gap-2 ${mac ? "pl-[78px]" : "pl-3.5"} pr-3`}>
        <AppIcon size={20} />
        <span className="display text-md text-fg">Pylon</span>
      </div>

      <div className="no-scrollbar flex h-full min-w-0 items-center gap-1 overflow-x-auto py-1.5">
        {connections.map((conn) => {
          const isActiveTab = conn.id === activeSessionId;
          const broken = typeof conn.state === "object";
          return (
            <div
              key={conn.id}
              role="tab"
              aria-selected={isActiveTab}
              onMouseDown={(e) => {
                if (e.button !== 0) return;
                setActiveSession(conn.id);
                if (activeTab === "settings" || activeTab === "transfers") setActiveTab("files");
              }}
              onAuxClick={(e) => { if (e.button === 1) disconnectFromServer(conn.id); }}
              title={`${conn.username}@${conn.host}:${conn.port}${broken ? ". Connection lost" : ""}\nMiddle-click to disconnect`}
              className={`group flex h-full max-w-[200px] shrink-0 items-center gap-2 rounded-sm pl-2.5 pr-1 text-xs transition-colors duration-ui ${
                isActiveTab ? "bg-raised text-fg shadow-[inset_0_0_0_1px_var(--line-1)]" : "text-fg-3 hover:bg-hover hover:text-fg"
              }`}
            >
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${broken ? "bg-danger" : "bg-accent"}`} />
              <span className="truncate font-medium">{conn.label}</span>
              <button
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => disconnectFromServer(conn.id)}
                title="Disconnect"
                aria-label={`Disconnect ${conn.label}`}
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-xs text-fg-3 transition-[opacity,background-color,color] duration-ui hover:bg-press hover:text-fg ${isActiveTab ? "" : "opacity-0 group-hover:opacity-100"}`}
              >
                <X size={12} />
              </button>
            </div>
          );
        })}
        <button
          onClick={(e) => {
            if (servers.length === 0 && vaultUnlocked && credentials.length === 0) return setConnectModal(true);
            const r = e.currentTarget.getBoundingClientRect();
            setOpenMenu({ x: r.left, y: r.bottom + 4 });
          }}
          title={`Open a server in a new tab (${modKey()}+N for a new connection)`}
          aria-label="Open a server in a new tab"
          aria-haspopup="menu"
          aria-expanded={!!openMenu}
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-sm transition-colors duration-ui hover:bg-hover hover:text-fg ${openMenu ? "bg-hover text-fg" : "text-fg-3"}`}
        >
          <Plus size={14} />
        </button>
      </div>

      <div data-tauri-drag-region className="h-full min-w-[24px] flex-1" />

      <button
        onClick={() => setCommandPalette(true)}
        className="mr-2 flex h-7 w-[240px] min-w-[44px] shrink items-center gap-2 overflow-hidden rounded-sm bg-sunken px-2.5 text-xs text-fg-3 shadow-[inset_0_0_0_1px_var(--line-1)] transition-[box-shadow,color] duration-ui hover:text-fg-2 hover:shadow-[inset_0_0_0_1px_var(--line-3)]"
      >
        <Search size={13} className="shrink-0" />
        <span className="min-w-0 flex-1 truncate text-left">Search or run a command</span>
        <span className="kbd shrink-0">{modKey()} K</span>
      </button>

      {!mac && (
        <div className="flex h-full shrink-0 items-center">
          <button onClick={() => win.minimize()} className={`${winBtn} hover:bg-hover hover:text-fg`} title="Minimize" aria-label="Minimize">
            <MinimizeIcon />
          </button>
          <button onClick={() => win.toggleMaximize()} className={`${winBtn} hover:bg-hover hover:text-fg`} title={maximized ? "Restore" : "Maximize"} aria-label={maximized ? "Restore" : "Maximize"}>
            <MaximizeIcon maximized={maximized} />
          </button>
          <button onClick={() => win.close()} className={`${winBtn} hover:bg-danger hover:text-danger-ink`} title="Close" aria-label="Close">
            <CloseIcon />
          </button>
        </div>
      )}
      <TitleLine />
      <AnimatePresence>{openMenu && <ContextMenu x={openMenu.x} y={openMenu.y} items={menuItems} onClose={() => setOpenMenu(null)} />}</AnimatePresence>
      {hostKeyElement}
    </div>
  );
}
