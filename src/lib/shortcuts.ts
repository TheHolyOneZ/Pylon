import { isMac, modKey } from "./path";

export interface Combo {
  key: string;
  mod?: boolean;
  shift?: boolean | "any";
  alt?: boolean;
}

export type ShortcutGroup = "Global" | "Files" | "Terminal";

export interface Shortcut {
  id: string;
  label: string;
  group: ShortcutGroup;
  combos: Combo[];
  macCombos?: Combo[];
  shown?: number;
  notInField?: boolean;
  notInTerminal?: boolean;
}

export const SHORTCUTS: Shortcut[] = [
  { id: "palette", label: "Command palette", group: "Global", combos: [{ key: "k", mod: true, shift: "any" }, { key: "p", mod: true, shift: true }], shown: 1 },
  { id: "connect", label: "New connection", group: "Global", combos: [{ key: "n", mod: true }] },
  { id: "drawer", label: "Show or hide the transfer drawer", group: "Global", combos: [{ key: "j", mod: true, shift: "any" }, { key: "t", mod: true }], shown: 1 },
  { id: "newTerminal", label: "New terminal tab", group: "Global", combos: [{ key: "t", mod: true, shift: true }] },
  { id: "disconnect", label: "Disconnect the active session", group: "Global", combos: [{ key: "d", mod: true, shift: true }] },
  { id: "settings", label: "Settings", group: "Global", combos: [{ key: ",", mod: true, shift: "any" }] },
  { id: "sidebar", label: "Collapse or expand the sidebar", group: "Global", combos: [{ key: "b", mod: true, shift: "any" }], notInField: true },
  { id: "bottomPanel", label: "Show or hide the bottom panel", group: "Global", combos: [{ key: "`", mod: true, shift: "any" }] },
  { id: "tab1", label: "Go to Files", group: "Global", combos: [{ key: "1", mod: true, shift: "any" }], notInField: true },
  { id: "tab2", label: "Go to Terminal", group: "Global", combos: [{ key: "2", mod: true, shift: "any" }], notInField: true },
  { id: "tab3", label: "Go to Sync", group: "Global", combos: [{ key: "3", mod: true, shift: "any" }], notInField: true },
  { id: "tab4", label: "Go to Transfers", group: "Global", combos: [{ key: "4", mod: true, shift: "any" }], notInField: true },

  { id: "transferSelection", label: "Upload or download the selection", group: "Files", combos: [{ key: "enter", mod: true }] },
  { id: "selectAll", label: "Select all", group: "Files", combos: [{ key: "a", mod: true }] },
  { id: "filter", label: "Filter by name", group: "Files", combos: [{ key: "f", mod: true }, { key: "/", shift: "any" }] },
  { id: "editPath", label: "Type a path", group: "Files", combos: [{ key: "l", mod: true }] },
  { id: "refresh", label: "Refresh", group: "Files", combos: [{ key: "f5", shift: "any" }, { key: "r", mod: true }] },
  { id: "newFolder", label: "New folder", group: "Files", combos: [{ key: "n", mod: true, shift: true }] },
  { id: "rename", label: "Rename", group: "Files", combos: [{ key: "f2" }] },
  { id: "delete", label: "Delete", group: "Files", combos: [{ key: "delete" }] },
  { id: "parent", label: "Up one folder", group: "Files", combos: [{ key: "backspace" }, { key: "arrowup", alt: true }] },
  { id: "switchPane", label: "Switch between the panes", group: "Files", combos: [{ key: "tab" }] },

  { id: "termCopy", label: "Copy the selection", group: "Terminal", combos: [{ key: "c", mod: true, shift: true }], macCombos: [{ key: "c", mod: true }] },
  { id: "termPaste", label: "Paste", group: "Terminal", combos: [{ key: "v", mod: true, shift: true }], macCombos: [{ key: "v", mod: true }] },
];

const byId = new Map(SHORTCUTS.map((s) => [s.id, s]));

const KEY_NAMES: Record<string, string> = {
  enter: "Enter",
  delete: "Delete",
  backspace: "Backspace",
  arrowup: "↑",
  tab: "Tab",
  f2: "F2",
  f5: "F5",
};

export function formatCombo(c: Combo): string {
  const mac = isMac();
  const parts: string[] = [];
  if (c.mod) parts.push(modKey());
  if (c.alt) parts.push(mac ? "⌥" : "Alt");
  if (c.shift === true) parts.push(mac ? "⇧" : "Shift");
  parts.push(KEY_NAMES[c.key] ?? c.key.toUpperCase());
  return parts.join(mac ? "" : "+");
}

function combosFor(s: Shortcut): Combo[] {
  return isMac() && s.macCombos ? s.macCombos : s.combos;
}

export function shortcutKeys(id: string): string[] {
  const s = byId.get(id);
  if (!s) return [];
  return combosFor(s).slice(0, s.shown ?? combosFor(s).length).map(formatCombo);
}

export function shortcutHint(id: string): string {
  return shortcutKeys(id)[0] ?? "";
}

export function comboMatches(c: Combo, e: KeyboardEvent): boolean {
  const mod = isMac() ? e.metaKey : e.ctrlKey;
  if (!!c.mod !== mod) return false;
  if (!!c.alt !== e.altKey) return false;
  if (c.shift !== "any" && !!c.shift !== e.shiftKey) return false;
  return e.key.toLowerCase() === c.key;
}

export function matchShortcut(id: string, e: KeyboardEvent): boolean {
  const s = byId.get(id);
  return !!s && combosFor(s).some((c) => comboMatches(c, e));
}
