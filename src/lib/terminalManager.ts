import { Terminal, type ITheme } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { listen } from "@tauri-apps/api/event";
import { readText, writeText } from "@tauri-apps/plugin-clipboard-manager";
import { open as openUrl } from "@tauri-apps/plugin-shell";
import * as api from "./tauri";
import { isMac } from "./path";
import { useSettingsStore } from "../stores/settingsStore";
import { useTerminalStore } from "../stores/terminalStore";

interface Managed {
  terminal: Terminal;
  fit: FitAddon;
  host: HTMLDivElement;
  inputChain: Promise<unknown>;
  lastSize: { cols: number; rows: number };
}

const terms = new Map<string, Managed>();
const early = new Map<string, Uint8Array[]>();
let listening = false;

function decode(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function cssVar(name: string, alpha?: number): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (!v) return "#000";
  const [r, g, b] = v.split(/\s+/);
  return alpha === undefined ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const ANSI_DARK = {
  black: "#1d2429", brightBlack: "#5c646b",
  red: "#f2716c", brightRed: "#ff9a94",
  green: "#81d584", brightGreen: "#a6e8a6",
  yellow: "#e9c46a", brightYellow: "#f5da8f",
  blue: "#7fb4ec", brightBlue: "#a6cdf5",
  magenta: "#d7a0d2", brightMagenta: "#e8c0e4",
  cyan: "#92e0c7", brightCyan: "#b6efdc",
  white: "#c9d0d5", brightWhite: "#f3f6f8",
};

const ANSI_LIGHT = {
  black: "#2a3036", brightBlack: "#6b737a",
  red: "#b3262a", brightRed: "#d0393c",
  green: "#2f7a37", brightGreen: "#3c8f45",
  yellow: "#8a5d00", brightYellow: "#a06d00",
  blue: "#2f68a6", brightBlue: "#3c7cc2",
  magenta: "#8a4a86", brightMagenta: "#a0589b",
  cyan: "#0d7a66", brightCyan: "#11907a",
  white: "#d5dade", brightWhite: "#f4f7f9",
};

export function terminalTheme(): ITheme {
  const light = document.documentElement.getAttribute("data-tone") === "light";
  return {
    background: cssVar("--c-ground"),
    foreground: cssVar("--c-fg"),
    cursor: cssVar("--c-accent"),
    cursorAccent: cssVar("--c-ground"),
    selectionBackground: cssVar("--c-accent", light ? 0.22 : 0.26),
    ...(light ? ANSI_LIGHT : ANSI_DARK),
  };
}

if (typeof window !== "undefined") {
  window.addEventListener("pylon:theme", () => applyTerminalSettings());
}

export function ensureTerminalListeners() {
  if (listening) return;
  listening = true;
  listen<{ terminal_id: string; data: string }>("terminal://output", (e) => {
    const bytes = decode(e.payload.data);
    const t = terms.get(e.payload.terminal_id);
    if (t) t.terminal.write(bytes);
    else early.set(e.payload.terminal_id, [...(early.get(e.payload.terminal_id) ?? []), bytes]);
  });
  listen<{ terminal_id: string; exit_status: number | null }>("terminal://died", (e) => {
    useTerminalStore.getState().markTerminalDead(e.payload.terminal_id);
    const t = terms.get(e.payload.terminal_id);
    t?.terminal.write("\r\n\x1b[2m[session ended]\x1b[0m\r\n");
  });
}

function send(m: Managed, terminalId: string, data: string) {
  m.inputChain = m.inputChain.then(() => api.terminalInput(terminalId, data)).catch(() => {});
}

export async function copySelection(terminalId: string): Promise<boolean> {
  const sel = terms.get(terminalId)?.terminal.getSelection();
  if (!sel) return false;
  await writeText(sel).catch(() => navigator.clipboard.writeText(sel));
  return true;
}

export async function pasteInto(terminalId: string) {
  const m = terms.get(terminalId);
  if (!m) return;
  const text = await readText().catch(() => navigator.clipboard.readText().catch(() => ""));
  if (text) m.terminal.paste(text);
  m.terminal.focus();
}

function create(terminalId: string): Managed {
  const s = useSettingsStore.getState();
  const host = document.createElement("div");
  host.style.position = "absolute";
  host.style.inset = "0";
  const terminal = new Terminal({
    theme: terminalTheme(),
    fontFamily: s.termFontFamily,
    fontSize: s.termFontSize,
    lineHeight: 1.25,
    cursorBlink: true,
    cursorStyle: "bar",
    scrollback: s.termScrollback,
    allowProposedApi: true,
    macOptionIsMeta: true,
    rightClickSelectsWord: false,
    drawBoldTextInBrightColors: false,
    minimumContrastRatio: 4.5,
  });
  const fit = new FitAddon();
  terminal.loadAddon(fit);
  terminal.loadAddon(new WebLinksAddon((_e, uri) => { openUrl(uri).catch(() => {}); }));
  terminal.open(host);

  const m: Managed = { terminal, fit, host, inputChain: Promise.resolve(), lastSize: { cols: 0, rows: 0 } };

  terminal.attachCustomKeyEventHandler((e) => {
    if (e.type !== "keydown") return true;
    const mac = isMac();
    const key = e.key.toLowerCase();
    if ((mac && e.metaKey && !e.shiftKey && key === "c") || (!mac && e.ctrlKey && e.shiftKey && key === "c")) {
      e.preventDefault();
      copySelection(terminalId);
      return false;
    }
    if ((mac && e.metaKey && key === "v") || (!mac && e.ctrlKey && e.shiftKey && key === "v") || (e.shiftKey && e.key === "Insert")) {
      e.preventDefault();
      pasteInto(terminalId);
      return false;
    }
    if ((!mac && e.ctrlKey && e.shiftKey) || (mac && e.metaKey)) return false;
    return true;
  });

  terminal.onData((data) => send(m, terminalId, data));
  terminal.onBinary((data) => send(m, terminalId, data));
  terminal.onResize(({ cols, rows }) => {
    if (cols === m.lastSize.cols && rows === m.lastSize.rows) return;
    m.lastSize = { cols, rows };
    api.resizeTerminal(terminalId, cols, rows).catch(() => {});
  });

  terms.set(terminalId, m);
  for (const chunk of early.get(terminalId) ?? []) terminal.write(chunk);
  early.delete(terminalId);
  return m;
}

export function attachTerminal(terminalId: string, container: HTMLElement): () => void {
  const m = terms.get(terminalId) ?? create(terminalId);
  if (m.host.parentElement !== container) container.appendChild(m.host);
  const refit = () => {
    if (!container.isConnected || container.clientWidth === 0 || container.clientHeight === 0) return;
    try {
      m.fit.fit();
    } catch {
    }
  };
  let raf = requestAnimationFrame(refit);
  const ro = new ResizeObserver(() => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(refit);
  });
  ro.observe(container);
  return () => {
    ro.disconnect();
    cancelAnimationFrame(raf);
  };
}

export function focusTerminal(terminalId: string) {
  terms.get(terminalId)?.terminal.focus();
}

export function clearTerminal(terminalId: string) {
  terms.get(terminalId)?.terminal.clear();
}

export function sendToTerminal(terminalId: string, data: string) {
  const m = terms.get(terminalId);
  if (m) send(m, terminalId, data);
  else api.terminalInput(terminalId, data).catch(() => {});
}

export function disposeTerminal(terminalId: string) {
  const m = terms.get(terminalId);
  if (!m) return;
  m.terminal.dispose();
  m.host.remove();
  terms.delete(terminalId);
  early.delete(terminalId);
}

export function applyTerminalSettings() {
  const s = useSettingsStore.getState();
  const theme = terminalTheme();
  terms.forEach((m) => {
    m.terminal.options.fontSize = s.termFontSize;
    m.terminal.options.fontFamily = s.termFontFamily;
    m.terminal.options.scrollback = s.termScrollback;
    m.terminal.options.theme = theme;
    try {
      m.fit.fit();
    } catch {
    }
  });
}

export const initialSize = { cols: 120, rows: 32 };
