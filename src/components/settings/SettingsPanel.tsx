import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { open as openUrl } from "@tauri-apps/plugin-shell";
import { AlertTriangle, Check, ExternalLink, Minus, Plus, Trash2 } from "lucide-react";
import { dependencies } from "../../../package.json";
import { useConfirm } from "../ui/ConfirmDialog";
import { useSnippets } from "../terminal/useSnippets";
import { useSettingsStore, HostKeyPolicy, DefaultShell } from "../../stores/settingsStore";
import type { AppSettings } from "../../stores/settingsStore";
import { clearLockPassword, hasLockPassword, setLockPassword } from "../AppLock";
import { useLockPasswordPrompt } from "../ui/LockPasswordPrompt";
import { toast } from "../../stores/toastStore";
import { THEMES, ThemeName, MotionLevel, toneOf, resolveTheme } from "../../lib/theme";
import { SHORTCUTS, ShortcutGroup, shortcutKeys } from "../../lib/shortcuts";
import { SWATCHES, SWATCH_CLASS, SWATCH_LABEL, Swatch, toSwatch } from "../../lib/swatches";
import { glide } from "../../lib/motion";
import { AppIcon, Button, Callout, Input, Segmented, Select, SectionHeading, SettingRow, Switch } from "../ui/primitives";

type Settings = AppSettings & { set: <K extends keyof AppSettings>(k: K, v: AppSettings[K]) => void; reset: () => void };

function NumberField({
  value, onChange, min, max, unit, width = "w-20", label,
}: {
  value: number; onChange: (v: number) => void; min: number; max: number; unit?: string; width?: string; label?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const display = draft ?? String(value);
  function commit(raw: string) {
    const n = parseInt(raw, 10);
    setDraft(null);
    onChange(isNaN(n) ? value : Math.min(max, Math.max(min, n)));
  }
  return (
    <div className="flex items-center gap-2">
      <input
        type="text"
        inputMode="numeric"
        aria-label={label}
        value={display}
        onFocus={(e) => { setDraft(String(value)); e.target.select(); }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") { setDraft(null); (e.target as HTMLInputElement).blur(); }
          if (e.key === "ArrowUp") { e.preventDefault(); onChange(Math.min(max, value + 1)); setDraft(null); }
          if (e.key === "ArrowDown") { e.preventDefault(); onChange(Math.max(min, value - 1)); setDraft(null); }
        }}
        className={`field tabular text-right ${width}`}
      />
      {unit && <span className="shrink-0 text-xs text-fg-3">{unit}</span>}
    </div>
  );
}

function Stepper({ value, onChange, min, max, unit, label }: { value: number; onChange: (v: number) => void; min: number; max: number; unit?: string; label: string }) {
  return (
    <div className="flex items-center rounded-sm bg-sunken shadow-[inset_0_0_0_1px_var(--line-2)]" role="group" aria-label={label}>
      <button type="button" aria-label={`Less ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} className="flex h-8 w-8 items-center justify-center text-fg-3 transition-colors duration-ui hover:text-fg disabled:opacity-35">
        <Minus size={13} />
      </button>
      <span className="tabular min-w-[56px] text-center text-sm font-medium text-fg">{value}{unit ? ` ${unit}` : ""}</span>
      <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} className="flex h-8 w-8 items-center justify-center text-fg-3 transition-colors duration-ui hover:text-fg disabled:opacity-35">
        <Plus size={13} />
      </button>
    </div>
  );
}

function Page({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <div className="max-w-[680px]">
      <h2 className="display text-xl text-fg">{title}</h2>
      <p className="mb-6 mt-1 text-xs text-fg-3">{intro}</p>
      {children}
    </div>
  );
}

function Group({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mb-7">
      <SectionHeading action={action}>{title}</SectionHeading>
      <div className="border-y border-line-1">{children}</div>
    </section>
  );
}

function ThemeTile({ id, label, note, active, onPick }: { id: ThemeName; label: string; note: string; active: boolean; onPick: () => void }) {
  const resolved = resolveTheme(id);
  const half = id === "system";
  const preview = (theme: string, tone: string) => (
    <div data-theme={theme} data-tone={tone} className="absolute inset-0 bg-ground">
      <div className="absolute left-0 top-0 h-[9px] w-full border-b border-line-1">
        <div className="absolute bottom-[-1px] left-0 h-px w-[46%] bg-accent" />
      </div>
      <div className="absolute bottom-0 left-0 top-[9px] w-[22%] border-r border-line-1">
        <div className="mx-1 mt-1.5 h-1.5 rounded-[1px] bg-raised" />
        <div className="mx-1 mt-1 h-1 rounded-[1px] bg-line-2" />
        <div className="mx-1 mt-1 h-1 rounded-[1px] bg-line-2" />
      </div>
      <div className="absolute bottom-0 left-[22%] right-0 top-[9px] bg-panel px-1.5 pt-1.5">
        <div className="h-1 w-3/4 rounded-[1px] bg-fg/60" />
        <div className="mt-1 h-1 w-1/2 rounded-[1px] bg-fg-3/50" />
        <div className="mt-1.5 h-[2px] w-full rounded-full bg-line-2">
          <div className="h-full w-2/3 rounded-full bg-accent" />
        </div>
        <div className="mt-1.5 h-1 w-2/3 rounded-[1px] bg-fg-3/50" />
      </div>
    </div>
  );
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onPick}
      className="group text-left"
    >
      <div
        className={`relative h-[68px] overflow-hidden rounded-md transition-shadow duration-ui ${
          active ? "shadow-[0_0_0_2px_rgb(var(--c-accent)),0_0_0_4px_var(--accent-soft)]" : "shadow-[0_0_0_1px_var(--line-2)] group-hover:shadow-[0_0_0_1px_var(--line-3)]"
        }`}
      >
        {half ? (
          <>
            {preview("dusk", "dark")}
            <div className="absolute inset-0" style={{ clipPath: "polygon(100% 0, 100% 100%, 0 100%)" }}>{preview("daylight", "light")}</div>
          </>
        ) : (
          preview(resolved, toneOf(id))
        )}
        {active && (
          <span className="absolute right-1.5 top-[13px] flex h-4 w-4 items-center justify-center rounded-full bg-accent text-accent-ink">
            <Check size={10} strokeWidth={3} />
          </span>
        )}
      </div>
      <p className={`mt-2 text-xs font-semibold ${active ? "text-fg" : "text-fg-2"}`}>{label}</p>
      <p className="text-2xs leading-snug text-fg-3">{note}</p>
    </button>
  );
}

function AppearanceTab({ s }: { s: Settings }) {
  return (
    <Page title="Appearance" intro="How Pylon looks. Changes apply right away.">
      <Group title="Theme">
        <div className="grid grid-cols-3 gap-x-3 gap-y-4 py-4" role="radiogroup" aria-label="Theme">
          {THEMES.map((t) => (
            <ThemeTile key={t.id} id={t.id} label={t.label} note={t.note} active={s.theme === t.id} onPick={() => s.set("theme", t.id)} />
          ))}
        </div>
      </Group>
      <Group title="Layout and motion">
        <SettingRow label="Motion" hint="Reduced keeps short transitions and stops the current moving along the lines. Off removes animation.">
          <Segmented<MotionLevel>
            label="Motion"
            value={s.motion}
            onChange={(v) => s.set("motion", v)}
            options={[{ value: "full", label: "Full" }, { value: "reduced", label: "Reduced" }, { value: "off", label: "Off" }]}
          />
        </SettingRow>
        <SettingRow label="Sidebar width" hint="Width with names showing, 160 to 400 px. In a window narrower than 1100 px it folds into icons.">
          <input
            type="range"
            min={160}
            max={400}
            value={s.sidebarWidth}
            aria-label="Sidebar width"
            onChange={(e) => s.set("sidebarWidth", Number(e.target.value))}
            className="w-28 accent-accent"
          />
          <NumberField value={s.sidebarWidth} min={160} max={400} unit="px" width="w-16" label="Sidebar width" onChange={(v) => s.set("sidebarWidth", v)} />
        </SettingRow>
      </Group>
    </Page>
  );
}

function GeneralTab({ s }: { s: Settings }) {
  const confirmDialog = useConfirm();
  return (
    <Page title="General" intro="Where Pylon starts and how it handles connections.">
      <Group title="Workspace">
        <SettingRow label="Start folder" hint="Where the local pane opens. Leave it empty to start in your home folder.">
          <Input mono value={s.defaultLocalPath} onChange={(e) => s.set("defaultLocalPath", e.target.value)} placeholder="/home/you/projects" className="!w-64" aria-label="Start folder" />
        </SettingRow>
      </Group>
      <Group title="Connections">
        <SettingRow label="Reconnect automatically" hint="When a ZVault server drops, Pylon connects again and goes back to the same folder. Failed transfers can then be retried.">
          <Switch checked={s.autoReconnect} onChange={(v) => s.set("autoReconnect", v)} label="Reconnect automatically" />
        </SettingRow>
        <SettingRow label="Ask before deleting" hint="Confirm before files are deleted on your machine or on the server.">
          <Switch checked={s.confirmDeletes} onChange={(v) => s.set("confirmDeletes", v)} label="Ask before deleting" />
        </SettingRow>
      </Group>
      <Group title="Reset">
        <SettingRow label="Reset settings" hint="Every preference goes back to its default. Saved servers, bookmarks and ZVault are not touched.">
          <Button
            size="sm"
            variant="danger"
            onClick={async () => {
              if (await confirmDialog({ title: "Reset all settings?", message: "Every preference goes back to its default. Saved servers, bookmarks and ZVault stay as they are.", confirmLabel: "Reset settings", danger: true })) s.reset();
            }}
          >
            Reset settings
          </Button>
        </SettingRow>
      </Group>
    </Page>
  );
}

const FONT_PRESETS: { value: string; label: string }[] = [
  { value: '"JetBrains Mono Variable", "JetBrains Mono", "JetBrainsMono Nerd Font", "Cascadia Code", Menlo, Consolas, "Symbols Nerd Font Mono", monospace', label: "JetBrains Mono" },
  { value: '"Fira Code", monospace', label: "Fira Code" },
  { value: '"Cascadia Code", Consolas, monospace', label: "Cascadia Code" },
  { value: "Menlo, Monaco, monospace", label: "Menlo" },
  { value: "monospace", label: "System monospace" },
];

function TerminalTab({ s }: { s: Settings }) {
  const preset = FONT_PRESETS.find((f) => f.value === s.termFontFamily);
  const SHELLS: { value: DefaultShell | "login"; label: string; hint: string }[] = [
    { value: "login", label: "Login shell", hint: "Whatever the account on the server uses" },
    { value: "bash", label: "bash", hint: "Falls back to the login shell if it's missing" },
    { value: "zsh", label: "zsh", hint: "Falls back to the login shell if it's missing" },
    { value: "fish", label: "fish", hint: "Falls back to the login shell if it's missing" },
    { value: "sh", label: "sh", hint: "Plain POSIX shell" },
  ];
  return (
    <Page title="Terminal" intro="Text, shell and history for terminal tabs.">
      <div
        className="mb-7 rounded-md bg-ground px-4 py-3 leading-relaxed shadow-[inset_0_0_0_1px_var(--line-1)]"
        style={{ fontFamily: s.termFontFamily, fontSize: `${s.termFontSize}px` }}
        aria-label="Preview"
      >
        <p><span className="text-ok">deploy@web01</span><span className="text-fg-3">:</span><span className="text-kind-code">~</span><span className="text-fg-3">$</span> <span className="text-fg">ls -la</span></p>
        <p className="text-fg-2">drwxr-xr-x 4 deploy deploy 4096 Dec 10 09:14 <span className="text-kind-code">releases</span></p>
        <p className="text-fg-2">-rw-r--r-- 1 deploy deploy 2253 Dec 10 09:12 site-config.yaml</p>
        <p><span className="text-ok">deploy@web01</span><span className="text-fg-3">:</span><span className="text-kind-code">~</span><span className="text-fg-3">$</span> <span className="inline-block h-[1em] w-[2px] translate-y-[2px] bg-accent" /></p>
      </div>
      <Group title="Text">
        <SettingRow label="Text size" hint="Also changes with the − and + buttons above an open terminal.">
          <Stepper value={s.termFontSize} min={8} max={32} unit="px" label="Text size" onChange={(v) => s.set("termFontSize", v)} />
        </SettingRow>
        <SettingRow label="Font" hint="Pick a font you have installed, or type your own font stack." stack>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={preset ? preset.value : "custom"}
              onChange={(v) => { if (v !== "custom") s.set("termFontFamily", v); }}
              options={[...FONT_PRESETS, ...(preset ? [] : [{ value: "custom", label: "Custom" }])]}
              label="Font"
              className="!w-48"
            />
            <Input mono value={s.termFontFamily} onChange={(e) => s.set("termFontFamily", e.target.value)} placeholder='"Iosevka", monospace' className="min-w-0 flex-1" aria-label="Font stack" />
          </div>
        </SettingRow>
      </Group>
      <Group title="Shell and history">
        <SettingRow label="Shell" hint={SHELLS.find((x) => x.value === (s.defaultShell || "login"))?.hint}>
          <Select
            value={(s.defaultShell || "login") as DefaultShell | "login"}
            onChange={(v) => s.set("defaultShell", (v === "login" ? "" : v) as DefaultShell)}
            options={SHELLS.map((x) => ({ value: x.value, label: x.label, hint: x.hint }))}
            label="Shell"
            minWidth={260}
            className="!w-40"
          />
        </SettingRow>
        <SettingRow label="Follow the file browser" hint="Opening a folder in the server pane sends cd to the active terminal.">
          <Switch checked={s.terminalFollowsBrowser} onChange={(v) => s.set("terminalFollowsBrowser", v)} label="Follow the file browser" />
        </SettingRow>
        <SettingRow label="Scrollback" hint="Lines each terminal keeps so you can scroll back.">
          <NumberField value={s.termScrollback} min={500} max={100000} unit="lines" width="w-24" label="Scrollback" onChange={(v) => s.set("termScrollback", v)} />
        </SettingRow>
      </Group>
    </Page>
  );
}

const CHUNKS = [64, 128, 256, 512, 1024, 2048];
const chunkLabel = (kb: number) => (kb >= 1024 ? `${kb / 1024} MB` : `${kb} KB`);

function TransfersTab({ s }: { s: Settings }) {
  const chunkOptions = (CHUNKS.includes(s.defaultChunkKb) ? CHUNKS : [...CHUNKS, s.defaultChunkKb].sort((a, b) => a - b)).map((kb) => ({
    value: String(kb),
    label: chunkLabel(kb),
    hint: kb === 256 ? "The default. Works well on most links" : kb < 256 ? "Steadier on slow or lossy links" : "Faster on quick, stable links",
  }));
  return (
    <Page title="Transfers" intro="Speed, parallel work and the checks that run on every file.">
      <Group title="Speed">
        <SettingRow label="Parallel workers" hint="How many files a folder transfer moves at once. Each worker opens its own connection to the server.">
          <Stepper value={s.maxConcurrentTransfers} min={1} max={16} label="Parallel workers" onChange={(v) => s.set("maxConcurrentTransfers", v)} />
        </SettingRow>
        <SettingRow label="Chunk size" hint="How much is read and sent in one go.">
          <Select value={String(s.defaultChunkKb)} onChange={(v) => s.set("defaultChunkKb", Number(v))} options={chunkOptions} label="Chunk size" minWidth={260} className="!w-32" />
        </SettingRow>
        <SettingRow label="Bandwidth limit" hint={s.bandwidthLimitKbps === 0 ? "No limit. Set a number to keep room for other traffic." : `Each transfer stays under ${s.bandwidthLimitKbps} KB/s, including ones already running.`}>
          {s.bandwidthLimitKbps > 0 && <Button size="sm" variant="quiet" onClick={() => s.set("bandwidthLimitKbps", 0)}>No limit</Button>}
          <NumberField value={s.bandwidthLimitKbps} min={0} max={1000000} unit="KB/s" width="w-24" label="Bandwidth limit" onChange={(v) => s.set("bandwidthLimitKbps", v)} />
        </SettingRow>
      </Group>
      <Group title="Checks">
        <SettingRow label="Verify with SHA-256" hint="After each file of 1 MB or more, compare it with sha256sum or shasum on the server. A mismatch fails the transfer and keeps your old copy. Servers without either tool show Not verified.">
          <Switch checked={s.autoVerifyChecksum} onChange={(v) => s.set("autoVerifyChecksum", v)} label="Verify with SHA-256" />
        </SettingRow>
        <SettingRow label="Strip metadata on upload" hint="Remove EXIF, GPS and document details from images and PDFs you upload from the Files tab. A file that can't be cleaned, or is over 256 MB, is not uploaded and the transfer says why.">
          <Switch checked={s.autoStripMetadata} onChange={(v) => s.set("autoStripMetadata", v)} label="Strip metadata on upload" />
        </SettingRow>
      </Group>
    </Page>
  );
}

const POLICY_HINT: Record<HostKeyPolicy, string> = {
  ask: "Show the fingerprint of a server you haven't seen and let you decide.",
  "auto-accept": "Save the key of a server you haven't seen without asking.",
  strict: "Only connect to servers already in known_hosts.",
};

function SecurityTab({ s }: { s: Settings }) {
  const promptLockPassword = useLockPasswordPrompt();
  const [lockEnabled, setLockEnabled] = useState(hasLockPassword());
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");

  async function turnOn() {
    if (pw.length < 4) { setErr("Use at least 4 characters."); return; }
    if (pw !== pw2) { setErr("The two passwords don't match."); return; }
    await setLockPassword(pw);
    setLockEnabled(true);
    setPw(""); setPw2(""); setErr("");
    toast.success("App lock is on", "Pylon asks for the password next time it starts.");
  }

  async function turnOff() {
    const ok = await promptLockPassword({ title: "Remove app lock?", description: "Enter the app lock password to turn it off." });
    if (!ok) return;
    clearLockPassword();
    setLockEnabled(false);
    toast.info("App lock is off");
  }

  return (
    <Page title="Security" intro="ZVault, host keys and the app lock.">
      <Group title="ZVault">
        <SettingRow label="Lock after" hint="Minutes without activity before ZVault locks itself. 0 keeps it open until you lock it. Each vault is sealed with AES-256-GCM, using a key derived with Argon2id from your passphrase.">
          <NumberField value={s.vaultAutoLockMinutes} min={0} max={1440} unit="min" label="Lock after" onChange={(v) => s.set("vaultAutoLockMinutes", v)} />
        </SettingRow>
      </Group>
      <Group title="Host keys">
        <SettingRow label="A server you haven't seen" hint={`${POLICY_HINT[s.hostKeyPolicy]} A changed key, or a new key type for a server you already trust, always asks.`}>
          <Segmented<HostKeyPolicy>
            label="Host key policy"
            value={s.hostKeyPolicy}
            onChange={(v) => s.set("hostKeyPolicy", v)}
            options={[{ value: "ask", label: "Ask" }, { value: "auto-accept", label: "Accept new" }, { value: "strict", label: "Strict" }]}
          />
        </SettingRow>
        {s.hostKeyPolicy === "auto-accept" && (
          <div className="pb-3">
            <Callout tone="warn" icon={<AlertTriangle size={13} />}>
              Use this only on networks you control. The first key a server shows is saved to known_hosts without you seeing its fingerprint.
            </Callout>
          </div>
        )}
      </Group>
      <Group title="App lock">
        {lockEnabled ? (
          <SettingRow label="App lock is on" hint="Pylon asks for this password when it starts. ZVault still uses its own passphrase.">
            <Button size="sm" variant="danger" onClick={turnOff}>Remove app lock</Button>
          </SettingRow>
        ) : (
          <SettingRow label="Ask for a password at start" hint="This locks the window only. Your saved credentials are protected by ZVault either way." stack>
            <form className="flex flex-wrap items-start gap-2" onSubmit={(e) => { e.preventDefault(); turnOn(); }}>
              <Input type="password" value={pw} onChange={(e) => { setPw(e.target.value); setErr(""); }} placeholder="New password" aria-label="New password" className="!w-48" aria-invalid={!!err} />
              <Input type="password" value={pw2} onChange={(e) => { setPw2(e.target.value); setErr(""); }} placeholder="Same password again" aria-label="Confirm password" className="!w-48" aria-invalid={!!err} />
              <Button type="submit" disabled={!pw || !pw2}>Turn on</Button>
              {err && <p className="w-full text-xs text-danger">{err}</p>}
            </form>
          </SettingRow>
        )}
      </Group>
    </Page>
  );
}

function SnippetsTab() {
  const { snippets, addSnippet, removeSnippet } = useSnippets();
  const [label, setLabel] = useState("");
  const [cmd, setCmd] = useState("");
  const [color, setColor] = useState<Swatch>("glass");

  async function add() {
    if (!label.trim() || !cmd.trim()) return;
    await addSnippet(label.trim(), cmd.trim(), color);
    setLabel("");
    setCmd("");
  }

  async function remove(id: string) {
    const sn = snippets.find((x) => x.id === id);
    await removeSnippet(id);
    if (sn) toast.undo(`Deleted ${sn.label}`, sn.command, () => { addSnippet(sn.label, sn.command, toSwatch(sn.color)).catch(() => {}); });
  }

  return (
    <Page title="Snippets" intro="Snippets are buttons above the terminal. Click one to send its command to the open shell.">
      <Group title="New snippet">
        <form className="space-y-3 py-3" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <div className="grid grid-cols-[180px_1fr] gap-2">
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Restart app" aria-label="Snippet name" />
            <Input mono value={cmd} onChange={(e) => setCmd(e.target.value)} placeholder="sudo systemctl restart app" aria-label="Command" />
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Colour">
              {SWATCHES.map((sw) => (
                <button
                  key={sw}
                  type="button"
                  role="radio"
                  aria-checked={color === sw}
                  title={SWATCH_LABEL[sw]}
                  onClick={() => setColor(sw)}
                  className={`flex h-6 w-6 items-center justify-center rounded-xs transition-shadow duration-ui ${color === sw ? "shadow-[inset_0_0_0_1px_var(--line-3)] bg-hover" : "hover:bg-hover"}`}
                >
                  <span className={`h-3 w-3 rounded-[3px] ${SWATCH_CLASS[sw].bg}`} />
                </button>
              ))}
            </div>
            <span className="flex-1" />
            <Button type="submit" size="sm" variant="primary" icon={<Plus size={13} />} disabled={!label.trim() || !cmd.trim()}>Add snippet</Button>
          </div>
        </form>
      </Group>
      <Group title={snippets.length ? `Saved snippets (${snippets.length})` : "Saved snippets"}>
        {snippets.length === 0 ? (
          <p className="py-6 text-center text-xs text-fg-3">No snippets yet. Add a command you run often, like tail -f on a log.</p>
        ) : (
          snippets.map((sn) => (
            <div key={sn.id} className="group flex items-center gap-3 border-t border-line-1 py-2.5 first:border-t-0">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-[3px] ${SWATCH_CLASS[toSwatch(sn.color)].bg}`} />
              <span className="w-[160px] shrink-0 truncate text-sm font-medium text-fg">{sn.label}</span>
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-fg-2" title={sn.command}>{sn.command}</span>
              <Button size="xs" variant="danger" icon={<Trash2 size={12} />} onClick={() => remove(sn.id)} className="opacity-60 group-hover:opacity-100">Delete</Button>
            </div>
          ))
        )}
      </Group>
    </Page>
  );
}

const GROUP_TITLE: Record<ShortcutGroup, string> = { Global: "Anywhere", Files: "In the file panes", Terminal: "In a terminal" };

function AboutTab({ version }: { version: string }) {
  const react = (dependencies.react ?? "").replace(/[^\d.]/g, "").split(".")[0];
  const links = [
    { label: "Pylon on GitHub", sub: "github.com/TheHolyOneZ/pylon", url: "https://github.com/TheHolyOneZ/pylon" },
    { label: "Downloads and other tools", sub: "zsync.eu/pylon", url: "https://zsync.eu/pylon/" },
    { label: "The developer", sub: "github.com/TheHolyOneZ", url: "https://github.com/TheHolyOneZ" },
  ];
  return (
    <div className="max-w-[680px]">
      <div className="mb-7 flex items-center gap-4">
        <AppIcon size={56} />
        <div>
          <div className="flex items-baseline gap-2">
            <h2 className="display text-2xl text-fg">Pylon</h2>
            <span className="tabular font-mono text-xs text-fg-3">{version ? `v${version}` : ""}</span>
          </div>
          <p className="text-xs text-fg-3">An open-source SSH and SFTP client. © 2026 TheHolyOneZ, released under GPL-3.0.</p>
        </div>
      </div>
      <Group title="Links">
        {links.map((l) => (
          <button
            key={l.url}
            onClick={() => openUrl(l.url)}
            className="group flex w-full items-center gap-3 border-t border-line-1 py-2.5 text-left first:border-t-0"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-fg transition-colors duration-ui group-hover:text-accent-text">{l.label}</span>
              <span className="block font-mono text-2xs text-fg-3">{l.sub}</span>
            </span>
            <ExternalLink size={13} className="shrink-0 text-fg-3 transition-colors duration-ui group-hover:text-accent-text" />
          </button>
        ))}
      </Group>
      <Group title="Built with">
        <p className="py-3 text-xs leading-relaxed text-fg-2">
          Tauri 2 and Rust underneath, React {react} and TypeScript on top. SSH and SFTP go through libssh2, files are checked with SHA-256, and ZVault seals credentials with AES-256-GCM and Argon2id.
        </p>
      </Group>
      {(["Global", "Files", "Terminal"] as ShortcutGroup[]).map((g) => (
        <Group key={g} title={`Shortcuts ${GROUP_TITLE[g].toLowerCase()}`}>
          <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {SHORTCUTS.filter((sc) => sc.group === g).map((sc) => (
              <div key={sc.id} className="flex items-center justify-between gap-3 border-t border-line-1 py-2">
                <span className="min-w-0 truncate text-xs text-fg-2">{sc.label}</span>
                <span className="flex shrink-0 items-center gap-1">
                  {shortcutKeys(sc.id).map((k, i) => (
                    <span key={k} className="flex items-center gap-1">
                      {i > 0 && <span className="text-2xs text-fg-3">or</span>}
                      <kbd className="kbd">{k}</kbd>
                    </span>
                  ))}
                </span>
              </div>
            ))}
          </div>
        </Group>
      ))}
    </div>
  );
}

type Tab = "general" | "appearance" | "terminal" | "transfers" | "security" | "snippets" | "about";
const TABS: { id: Tab; label: string }[] = [
  { id: "general", label: "General" },
  { id: "appearance", label: "Appearance" },
  { id: "terminal", label: "Terminal" },
  { id: "transfers", label: "Transfers" },
  { id: "security", label: "Security" },
  { id: "snippets", label: "Snippets" },
  { id: "about", label: "About" },
];

export function SettingsPanel() {
  const [tab, setTab] = useState<Tab>("general");
  const [version, setVersion] = useState("");
  const s = useSettingsStore() as Settings;
  const nav = useRef<HTMLDivElement>(null);
  const pip = useRef<HTMLSpanElement>(null);
  const first = useRef(true);
  useEffect(() => { getVersion().then(setVersion).catch(() => {}); }, []);

  useLayoutEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>(`[data-tab="${tab}"]`);
    if (!el || !pip.current) return;
    const vars = { y: el.offsetTop, height: el.offsetHeight, opacity: 1 };
    if (first.current) {
      first.current = false;
      pip.current.style.transform = `translateY(${vars.y}px)`;
      pip.current.style.height = `${vars.height}px`;
      pip.current.style.opacity = "1";
      return;
    }
    glide(pip.current, vars);
  }, [tab]);

  return (
    <div className="flex h-full">
      <div className="flex w-[184px] shrink-0 flex-col border-r border-line-1 bg-ground">
        <div className="px-4 pb-3 pt-4">
          <h1 className="display text-xl text-fg">Settings</h1>
          <p className="mt-0.5 text-2xs text-fg-3">Changes save as you go</p>
        </div>
        <div ref={nav} role="tablist" aria-orientation="vertical" aria-label="Settings sections" className="relative flex flex-col gap-0.5 px-2">
          <span ref={pip} aria-hidden className="pointer-events-none absolute left-2 right-2 top-0 rounded-sm bg-raised opacity-0 shadow-[inset_0_0_0_1px_var(--line-1)]" />
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              data-tab={t.id}
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`relative z-[1] flex h-8 items-center rounded-sm px-2.5 text-left text-sm transition-colors duration-ui ${tab === t.id ? "font-medium text-fg" : "text-fg-2 hover:bg-hover hover:text-fg"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div className="min-w-0 flex-1 overflow-y-auto px-8 py-7">
        {tab === "general" && <GeneralTab s={s} />}
        {tab === "appearance" && <AppearanceTab s={s} />}
        {tab === "terminal" && <TerminalTab s={s} />}
        {tab === "transfers" && <TransfersTab s={s} />}
        {tab === "security" && <SecurityTab s={s} />}
        {tab === "snippets" && <SnippetsTab />}
        {tab === "about" && <AboutTab version={version} />}
      </div>
    </div>
  );
}
