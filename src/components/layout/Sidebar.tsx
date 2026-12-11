import { useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import {
  ArrowLeftRight, FolderTree, KeyRound, Lock, PanelLeft, PanelLeftClose, PanelLeftOpen, Pencil, Plug, Plus, RefreshCw,
  Settings, SquareTerminal, Trash2, Unplug,
} from "lucide-react";
import { useConnectionStore } from "../../stores/connectionStore";
import { useUiStore } from "../../stores/uiStore";
import { useServerStore } from "../../stores/serverStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { useTransferStore, isActive } from "../../stores/transferStore";
import { useSyncStore } from "../../stores/syncStore";
import { PylonTab } from "../../types";
import { ContextMenu, ContextMenuEntry } from "../files/ContextMenu";
import { Spinner } from "../ui/primitives";
import { modKey } from "../../lib/path";
import { useOpenConnection } from "./useOpenConnection";
import { useConfirm } from "../ui/ConfirmDialog";
import { copyCredentialToSidebar } from "../../lib/vaultExport";
import { useNarrow } from "../../lib/usePulse";
import { glide } from "../../lib/motion";

function NavItem({ icon, label, active, collapsed, onClick, badge, hint, navKey }: {
  icon: React.ReactNode; label: string; active: boolean; collapsed: boolean; onClick: () => void; badge?: number; hint?: string; navKey?: string;
}) {
  return (
    <button
      onClick={onClick}
      data-nav={navKey}
      aria-label={badge ? `${label}, ${badge}` : label}
      aria-current={active ? "page" : undefined}
      title={collapsed ? `${label}${hint ? ` (${hint})` : ""}` : hint}
      className={`relative flex h-8 w-full items-center gap-2.5 rounded-sm text-sm transition-colors duration-ui ${collapsed ? "justify-center px-0" : "px-2"} ${
        active ? "bg-raised text-fg shadow-[inset_0_0_0_1px_var(--line-1)]" : "text-fg-2 hover:bg-hover hover:text-fg"
      }`}
    >
      <span className={`shrink-0 transition-colors duration-ui ${active ? "text-accent-text" : ""}`}>{icon}</span>
      {!collapsed && <span className="flex-1 truncate text-left">{label}</span>}
      {!!badge && (
        <span
          className={`tabular rounded-full bg-accent-soft px-1.5 text-2xs font-semibold leading-[17px] text-accent-text ${collapsed ? "absolute -right-0.5 -top-1 min-w-[17px] px-1" : ""}`}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

function SectionLabel({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex h-7 items-center justify-between px-2 pt-2">
      <span className="text-2xs font-semibold text-fg-3">{children}</span>
      {action}
    </div>
  );
}

function ServerRow({ title, sub, status, collapsed, active, busy, onClick, onContextMenu }: {
  title: string; sub: string; status: "live" | "idle"; collapsed: boolean; active: boolean; busy?: boolean;
  onClick: () => void; onContextMenu?: (e: React.MouseEvent) => void;
}) {
  return (
    <button
      onClick={onClick}
      onContextMenu={onContextMenu}
      aria-label={`${title}, ${sub}${status === "live" ? ", connected" : ""}`}
      title={collapsed ? `${title}\n${sub}` : sub}
      className={`flex w-full items-center gap-2.5 rounded-sm py-1.5 text-left transition-colors duration-ui ${collapsed ? "justify-center px-0" : "px-2"} ${
        active ? "bg-raised shadow-[inset_0_0_0_1px_var(--line-1)]" : "hover:bg-hover"
      }`}
    >
      <span className="flex h-4 w-4 shrink-0 items-center justify-center">
        {busy ? (
          <Spinner className="h-3 w-3 text-accent-text" />
        ) : (
          <span className={`h-2 w-2 rounded-full ${status === "live" ? "bg-accent" : "shadow-[inset_0_0_0_1.5px_rgb(var(--c-fg-4))]"}`} />
        )}
      </span>
      {!collapsed && (
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm leading-tight ${active ? "text-fg" : "text-fg-2"}`}>{title}</span>
          <span className="block truncate font-mono text-2xs leading-tight text-fg-3">{sub}</span>
        </span>
      )}
    </button>
  );
}

export function Sidebar() {
  const { connections, activeSessionId, setActiveSession, disconnectFromServer, vaultUnlocked, credentials, credentialIdBySession } = useConnectionStore();
  const { servers, remove } = useServerStore();
  const sidebarWidth = useSettingsStore((s) => s.sidebarWidth);
  const { sidebarOpen, toggleSidebar, activeTab, setActiveTab, setConnectModal, setVaultModal } = useUiStore();
  const activeTransfers = useTransferStore((s) => s.transfers.filter((t) => isActive(t.state)).length);
  const syncCount = useSyncStore((s) => s.syncs.length);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; items: ContextMenuEntry[] } | null>(null);
  const { openServer, openCredential, busyCred, hostKeyElement } = useOpenConnection();
  const confirm = useConfirm();
  const narrow = useNarrow(1100);
  const collapsed = !sidebarOpen || narrow;
  const navRef = useRef<HTMLElement>(null);
  const pip = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);

  useLayoutEffect(() => {
    const root = navRef.current;
    const el = root?.querySelector<HTMLElement>(`[data-nav="${activeTab}"]`);
    if (!pip.current) return;
    if (!el || !root) {
      pip.current.style.opacity = "0";
      return;
    }
    const y = el.getBoundingClientRect().top - root.getBoundingClientRect().top + (el.offsetHeight - 16) / 2;
    if (!placed.current) {
      placed.current = true;
      pip.current.style.transform = `translateY(${y}px)`;
      pip.current.style.opacity = "1";
      return;
    }
    glide(pip.current, { y, opacity: 1 });
  });

  const liveFor = (host: string, port: number, user: string) =>
    connections.find((c) => c.host === host && c.port === port && c.username === user);

  const sortedServers = [...servers].sort((a, b) => (b.lastConnected ?? "").localeCompare(a.lastConnected ?? "") || a.label.localeCompare(b.label));
  const liveCredIds = new Set(Object.values(credentialIdBySession));
  const unsaved = connections.filter(
    (c) => !servers.some((s) => s.host === c.host && s.port === c.port && s.username === c.username) && !(credentialIdBySession[c.id] && vaultUnlocked),
  );

  const nav: { tab: PylonTab; icon: React.ReactNode; label: string; badge?: number; hint: string }[] = [
    { tab: "files", icon: <FolderTree size={16} />, label: "Files", hint: `${modKey()}+1` },
    { tab: "terminal", icon: <SquareTerminal size={16} />, label: "Terminal", hint: `${modKey()}+2` },
    { tab: "sync", icon: <RefreshCw size={16} />, label: "Sync", badge: syncCount || undefined, hint: `${modKey()}+3` },
    { tab: "transfers", icon: <ArrowLeftRight size={16} />, label: "Transfers", badge: activeTransfers || undefined, hint: `${modKey()}+4` },
  ];

  return (
    <aside
      ref={navRef}
      style={{ width: collapsed ? 56 : sidebarWidth }}
      className="relative flex shrink-0 flex-col overflow-hidden border-r border-line-1 bg-ground transition-[width] duration-move ease-settle"
    >
      <span ref={pip} aria-hidden className="pointer-events-none absolute left-0 top-0 z-[1] h-4 w-[3px] rounded-r-xs bg-accent opacity-0" />
      <nav className="flex flex-col gap-0.5 px-2 pt-2">
        {nav.map((n) => (
          <NavItem key={n.tab} navKey={n.tab} icon={n.icon} label={n.label} badge={n.badge} hint={n.hint} collapsed={collapsed} active={activeTab === n.tab} onClick={() => setActiveTab(n.tab)} />
        ))}
      </nav>

      <div className="mx-3 my-2 h-px bg-line-2" />

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {!collapsed && (
          <SectionLabel
            action={
              <button onClick={() => setConnectModal(true)} title={`New connection (${modKey()}+N)`} aria-label="New connection" className="flex h-5 w-5 items-center justify-center rounded-xs text-fg-3 transition-colors duration-ui hover:bg-hover hover:text-fg">
                <Plus size={13} />
              </button>
            }
          >
            Servers
          </SectionLabel>
        )}

        <div className="space-y-px">
          {sortedServers.map((server) => {
            const live = liveFor(server.host, server.port, server.username);
            return (
              <ServerRow
                key={server.id}
                title={server.label}
                sub={`${server.username}@${server.host}${server.port !== 22 ? `:${server.port}` : ""}`}
                status={live ? "live" : "idle"}
                active={!!live && live.id === activeSessionId}
                collapsed={collapsed}
                onClick={() => openServer(server)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setCtxMenu({
                    x: e.clientX, y: e.clientY,
                    items: [
                      { label: live ? "Show" : "Connect…", icon: <Plug size={13} />, onClick: () => openServer(server) },
                      { label: "Edit…", icon: <Pencil size={13} />, onClick: () => setConnectModal(true, server) },
                      ...(live ? [{ label: "Disconnect", icon: <Unplug size={13} />, onClick: () => disconnectFromServer(live.id) } as ContextMenuEntry] : []),
                      { separator: true },
                      { label: "Remove from list", icon: <Trash2 size={13} />, danger: true, onClick: () => remove(server.id) },
                    ],
                  });
                }}
              />
            );
          })}
          {unsaved.map((conn) => (
            <ServerRow
              key={conn.id}
              title={conn.label}
              sub={`${conn.username}@${conn.host}, not saved`}
              status="live"
              active={conn.id === activeSessionId}
              collapsed={collapsed}
              onClick={() => setActiveSession(conn.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                setCtxMenu({ x: e.clientX, y: e.clientY, items: [{ label: "Disconnect", icon: <Unplug size={13} />, onClick: () => disconnectFromServer(conn.id) }] });
              }}
            />
          ))}
          {!collapsed && sortedServers.length === 0 && unsaved.length === 0 && !(vaultUnlocked && credentials.length > 0) && (
            <button
              onClick={() => setConnectModal(true)}
              className="mt-1 flex w-full items-center gap-2 rounded-sm px-2 py-2 text-xs text-fg-2 shadow-[inset_0_0_0_1px_var(--line-2)] transition-[box-shadow,color] duration-ui hover:text-fg hover:shadow-[inset_0_0_0_1px_var(--accent-line)]"
            >
              <Plus size={13} /> Add a server
            </button>
          )}
        </div>

        {vaultUnlocked && credentials.length > 0 && (
          <>
            {!collapsed && <SectionLabel>ZVault</SectionLabel>}
            {collapsed && <div className="mx-1 my-2 h-px bg-line-2" />}
            <div className="space-y-px">
              {credentials.map((cred) => {
                const liveId = Object.entries(credentialIdBySession).find(([, c]) => c === cred.id)?.[0];
                return (
                  <ServerRow
                    key={cred.id}
                    title={cred.label}
                    sub={`${cred.username}@${cred.host}${cred.port !== 22 ? `:${cred.port}` : ""}`}
                    status={liveCredIds.has(cred.id) ? "live" : "idle"}
                    active={!!liveId && liveId === activeSessionId}
                    busy={busyCred === cred.id}
                    collapsed={collapsed}
                    onClick={() => openCredential(cred)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setCtxMenu({
                        x: e.clientX, y: e.clientY,
                        items: [
                          { label: liveId ? "Show" : "Connect", icon: <Plug size={13} />, onClick: () => openCredential(cred) },
                          { label: "Copy to sidebar…", icon: <PanelLeft size={13} />, onClick: () => copyCredentialToSidebar(cred, confirm) },
                          { label: "Open ZVault", icon: <KeyRound size={13} />, onClick: () => setVaultModal(true) },
                          ...(liveId ? [{ separator: true } as ContextMenuEntry, { label: "Disconnect", icon: <Unplug size={13} />, onClick: () => disconnectFromServer(liveId) } as ContextMenuEntry] : []),
                        ],
                      });
                    }}
                  />
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className="space-y-0.5 border-t border-line-1 p-2">
        <button
          onClick={() => setVaultModal(true)}
          title={collapsed ? (vaultUnlocked ? "ZVault, unlocked" : "ZVault, locked") : "Encrypted credential vault"}
          className={`flex h-8 w-full items-center gap-2.5 rounded-sm text-sm text-fg-2 transition-colors duration-ui hover:bg-hover hover:text-fg ${collapsed ? "justify-center" : "px-2"}`}
        >
          {vaultUnlocked ? <KeyRound size={16} className="shrink-0" /> : <Lock size={16} className="shrink-0 text-fg-3" />}
          {!collapsed && (
            <>
              <span className="flex-1 text-left">ZVault</span>
              <span className="text-2xs text-fg-3">{vaultUnlocked ? "Unlocked" : "Locked"}</span>
            </>
          )}
        </button>
        <NavItem navKey="settings" icon={<Settings size={16} />} label="Settings" hint={`${modKey()}+,`} collapsed={collapsed} active={activeTab === "settings"} onClick={() => setActiveTab("settings")} />
        {!narrow && (
          <button
            onClick={toggleSidebar}
            title={collapsed ? `Show names (${modKey()}+B)` : `Collapse to icons (${modKey()}+B)`}
            className={`flex h-8 w-full items-center gap-2.5 rounded-sm text-sm text-fg-3 transition-colors duration-ui hover:bg-hover hover:text-fg ${collapsed ? "justify-center" : "px-2"}`}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            {!collapsed && <span>Collapse</span>}
          </button>
        )}
      </div>

      <AnimatePresence>{ctxMenu && <ContextMenu x={ctxMenu.x} y={ctxMenu.y} items={ctxMenu.items} onClose={() => setCtxMenu(null)} />}</AnimatePresence>
      {hostKeyElement}
    </aside>
  );
}
