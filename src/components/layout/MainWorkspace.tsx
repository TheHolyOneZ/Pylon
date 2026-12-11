import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import { Activity, ChevronDown, Columns2, SquareTerminal } from "lucide-react";
import { useUiStore, BottomMode } from "../../stores/uiStore";
import { FileExplorer } from "../files/FileExplorer";
import { ActivityLog } from "../files/ActivityLog";
import { TerminalPane } from "../terminal/TerminalPane";
import { TransfersPanel } from "../transfers/TransfersPanel";
import { SyncPanel } from "../sync/SyncPanel";
import { SettingsPanel } from "../settings/SettingsPanel";
import { IconButton, Segmented } from "../ui/primitives";
import { modKey } from "../../lib/path";

function BottomTabs({ collapsed }: { collapsed: boolean }) {
  const { bottomMode, setBottomMode } = useUiStore();
  const modes: { value: Exclude<BottomMode, "hidden">; label: React.ReactNode }[] = [
    { value: "terminal", label: <><SquareTerminal size={12} /> Terminal</> },
    { value: "log", label: <><Activity size={12} /> Activity</> },
    { value: "split", label: <><Columns2 size={12} /> Both</> },
  ];
  return (
    <div className="flex h-9 shrink-0 items-center gap-1 border-t border-line-1 bg-ground px-2">
      {collapsed ? (
        modes.map((m) => (
          <button
            key={m.value}
            onClick={() => setBottomMode(m.value)}
            className="flex h-6 items-center gap-1.5 rounded-sm px-2 text-2xs font-medium text-fg-3 transition-colors duration-ui hover:bg-hover hover:text-fg"
          >
            {m.label}
          </button>
        ))
      ) : (
        <Segmented size="sm" label="Bottom panel" value={bottomMode as Exclude<BottomMode, "hidden">} onChange={setBottomMode} options={modes} />
      )}
      <div className="flex-1" />
      {!collapsed && (
        <IconButton onClick={() => setBottomMode("hidden")} title={`Hide panel (${modKey()}+\`)`} aria-label="Hide panel" className="h-6 w-6">
          <ChevronDown size={14} />
        </IconButton>
      )}
    </div>
  );
}

const handle = "relative h-px bg-line-2 transition-colors hover:bg-accent/60 data-[resize-handle-active]:bg-accent before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-['']";

export function MainWorkspace() {
  const { activeTab, bottomMode } = useUiStore();

  if (activeTab === "transfers") return <div className="min-w-0 flex-1 overflow-hidden bg-panel"><TransfersPanel /></div>;
  if (activeTab === "sync") return <div className="min-w-0 flex-1 overflow-hidden bg-panel"><SyncPanel /></div>;
  if (activeTab === "settings") return <div className="min-w-0 flex-1 overflow-hidden bg-panel"><SettingsPanel /></div>;
  if (activeTab === "terminal") return <div className="min-w-0 flex-1 overflow-hidden bg-panel"><TerminalPane /></div>;

  const showBottom = bottomMode !== "hidden";
  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-panel">
      <PanelGroup direction="vertical" autoSaveId="pylon-files-vertical" className="flex-1">
        <Panel id="files" order={1} defaultSize={64} minSize={25}>
          <FileExplorer />
        </Panel>
        {showBottom && (
          <>
            <PanelResizeHandle className={handle} />
            <Panel id="bottom" order={2} defaultSize={36} minSize={12}>
              <div className="flex h-full flex-col">
                <BottomTabs collapsed={false} />
                <div className="min-h-0 flex-1 overflow-hidden">
                  {bottomMode === "terminal" && <TerminalPane />}
                  {bottomMode === "log" && <ActivityLog />}
                  {bottomMode === "split" && (
                    <PanelGroup direction="horizontal" autoSaveId="pylon-bottom-split" className="h-full">
                      <Panel id="bt" order={1} defaultSize={60} minSize={25}><TerminalPane /></Panel>
                      <PanelResizeHandle className="w-px bg-line-2 hover:bg-accent/60" />
                      <Panel id="bl" order={2} defaultSize={40} minSize={20}><ActivityLog /></Panel>
                    </PanelGroup>
                  )}
                </div>
              </div>
            </Panel>
          </>
        )}
      </PanelGroup>
      {!showBottom && <BottomTabs collapsed />}
    </div>
  );
}
