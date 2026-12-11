import { Search, X } from "lucide-react";
import { Select } from "../ui/primitives";

export type TypeFilter = "all" | "folders" | "code" | "images" | "media" | "docs" | "archives";

const TYPES: { id: TypeFilter; label: string }[] = [
  { id: "all", label: "All types" },
  { id: "folders", label: "Folders" },
  { id: "code", label: "Code" },
  { id: "images", label: "Images" },
  { id: "media", label: "Audio & video" },
  { id: "docs", label: "Documents" },
  { id: "archives", label: "Archives" },
];

interface Props {
  value: string;
  onChange: (v: string) => void;
  matchCount: number;
  totalCount: number;
  inputRef?: React.RefObject<HTMLInputElement>;
  side: "local" | "remote";
  typeFilter: TypeFilter;
  onTypeFilter: (t: TypeFilter) => void;
  regexMode?: boolean;
  onRegexToggle?: () => void;
}

export function PaneSearchBar({ value, onChange, matchCount, totalCount, inputRef, typeFilter, onTypeFilter, regexMode, onRegexToggle }: Props) {
  const filtering = value.trim() !== "" || typeFilter !== "all";
  let badRegex = false;
  if (regexMode && value) {
    try { new RegExp(value); } catch { badRegex = true; }
  }
  return (
    <div className="flex h-9 shrink-0 items-center gap-1.5 border-b border-line-1 px-2">
      <div
        className={`flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-sm bg-sunken px-2 transition-shadow duration-ui ${
          badRegex
            ? "shadow-[inset_0_0_0_1px_rgb(var(--c-danger)/0.6)]"
            : "shadow-[inset_0_0_0_1px_var(--line-1)] hover:shadow-[inset_0_0_0_1px_var(--line-3)] focus-within:!shadow-[inset_0_0_0_1px_var(--accent-line),0_0_0_3px_var(--accent-soft)]"
        }`}
      >
        <Search size={13} className="shrink-0 text-fg-3" />
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") { onChange(""); onTypeFilter("all"); e.currentTarget.blur(); }
            if (e.key === "ArrowDown" || e.key === "Enter") e.currentTarget.blur();
          }}
          placeholder={regexMode ? "Regex, like \\.(jpe?g|png)$" : "Filter by name"}
          spellCheck={false}
          className="h-full min-w-0 flex-1 bg-transparent text-xs text-fg outline-none"
        />
        {filtering && <span className="tabular shrink-0 text-2xs text-fg-3">{matchCount}/{totalCount}</span>}
        {value && (
          <button onClick={() => onChange("")} className="shrink-0 rounded-sm p-0.5 text-fg-3 hover:text-fg" title="Clear">
            <X size={12} />
          </button>
        )}
        {onRegexToggle && (
          <button
            onClick={onRegexToggle}
            title={regexMode ? "Regular expression on" : "Use a regular expression"}
            aria-pressed={regexMode}
            className={`shrink-0 rounded-xs px-1 font-mono text-2xs transition-colors duration-ui ${regexMode ? "bg-accent-soft text-accent-text" : "text-fg-3 hover:text-fg-2"}`}
          >
            .*
          </button>
        )}
      </div>
      <Select
        value={typeFilter}
        onChange={onTypeFilter}
        size="sm"
        label="Filter by type"
        minWidth={150}
        className={`!w-[112px] shrink-0 ${typeFilter !== "all" ? "!text-accent-text" : ""}`}
        options={TYPES.map((t) => ({ value: t.id, label: t.label }))}
      />
    </div>
  );
}
