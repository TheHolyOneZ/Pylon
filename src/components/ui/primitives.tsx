import { forwardRef, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Eye, EyeOff, X } from "lucide-react";
import { glide, MODAL_MOTION, FADE_MOTION } from "../../lib/motion";

type Variant = "primary" | "secondary" | "quiet" | "ghost" | "danger" | "danger-ghost";
type Size = "xs" | "sm" | "md";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-accent text-accent-ink font-semibold shadow-[inset_0_-1px_0_rgb(0_0_0/0.16),inset_0_1px_0_rgb(255_255_255/0.22)] hover:bg-[color-mix(in_oklab,rgb(var(--c-accent)),rgb(var(--c-fg))_10%)] active:bg-[color-mix(in_oklab,rgb(var(--c-accent)),rgb(var(--c-ground))_12%)]",
  secondary:
    "bg-raised text-fg font-medium shadow-[inset_0_0_0_1px_var(--line-2),inset_0_1px_0_rgb(255_255_255/0.035)] hover:bg-[color-mix(in_oklab,rgb(var(--c-raised)),rgb(var(--c-fg))_6%)] active:bg-[color-mix(in_oklab,rgb(var(--c-raised)),rgb(var(--c-fg))_10%)]",
  quiet: "text-fg-2 font-medium hover:bg-hover hover:text-fg active:bg-press",
  ghost: "text-fg-2 font-medium hover:bg-hover hover:text-fg active:bg-press",
  danger: "text-danger font-medium hover:bg-danger/10 active:bg-danger/15",
  "danger-ghost": "text-danger font-medium hover:bg-danger/10 active:bg-danger/15",
};
const SIZES: Record<Size, string> = {
  xs: "h-6 px-2 text-xs gap-1 rounded-xs",
  sm: "h-7 px-2.5 text-xs gap-1.5 rounded-sm",
  md: "h-8 px-3 text-sm gap-2 rounded-sm",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: React.ReactNode;
  kbd?: string;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, icon, kbd, className = "", children, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={`inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap transition-[background-color,color,box-shadow,opacity] duration-ui ease-settle disabled:pointer-events-none disabled:opacity-45 ${SIZES[size]} ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {loading ? <Spinner /> : icon}
      {children}
      {kbd && (
        <kbd
          className={`ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-xs px-1 font-mono text-2xs leading-none ${
            variant === "primary" ? "bg-[rgb(0_0_0/0.14)] text-accent-ink" : "bg-sunken text-fg-3 shadow-ring"
          }`}
        >
          {kbd}
        </kbd>
      )}
    </button>
  );
});

export const IconButton = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; tone?: "default" | "danger" }
>(function IconButton({ className = "", active, tone = "default", children, type = "button", ...rest }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={active}
      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-sm transition-[background-color,color] duration-ui ease-settle disabled:pointer-events-none disabled:opacity-35 ${
        active
          ? "bg-accent-soft text-accent-text"
          : tone === "danger"
            ? "text-fg-3 hover:bg-danger/10 hover:text-danger"
            : "text-fg-3 hover:bg-hover hover:text-fg active:bg-press"
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
});

export function Spinner({ className = "" }: { className?: string }) {
  return <span className={`inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-[1.5px] border-current border-t-transparent opacity-80 ${className}`} />;
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="kbd">{children}</kbd>;
}

export function Field({
  label,
  hint,
  error,
  children,
  className = "",
}: {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  error?: string | null;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="field-label">{label}</span>}
      {children}
      {error ? <span className="mt-1.5 block text-xs text-danger">{error}</span> : hint ? <span className="mt-1.5 block text-xs leading-snug text-fg-3">{hint}</span> : null}
    </label>
  );
}

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { mono?: boolean }>(function Input(
  { className = "", mono, ...rest },
  ref,
) {
  return <input ref={ref} spellCheck={false} autoComplete="off" className={`field ${mono ? "font-mono text-xs" : ""} ${className}`} {...rest} />;
});

export const PasswordInput = forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { onReveal?: () => Promise<void> | void }
>(function PasswordInput({ className = "", onReveal, ...rest }, ref) {
  const [shown, setShown] = useState(false);
  const [loading, setLoading] = useState(false);
  async function toggle() {
    if (!shown && onReveal) {
      setLoading(true);
      try {
        await onReveal();
      } finally {
        setLoading(false);
      }
    }
    setShown((v) => !v);
  }
  return (
    <div className="relative">
      <input
        ref={ref}
        type={shown ? "text" : "password"}
        spellCheck={false}
        autoComplete="off"
        className={`field pr-9 ${shown ? "font-mono text-xs" : ""} ${className}`}
        {...rest}
      />
      <button
        type="button"
        onClick={toggle}
        aria-pressed={shown}
        aria-label={shown ? "Hide" : "Show"}
        title={shown ? "Hide" : "Show"}
        className="absolute inset-y-0 right-0 flex w-8 items-center justify-center rounded-r-sm text-fg-3 transition-colors duration-ui hover:text-fg"
      >
        {loading ? <Spinner /> : shown ? <EyeOff size={14} /> : <Eye size={14} />}
      </button>
    </div>
  );
});

export function Switch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => !disabled && onChange(!checked)}
      disabled={disabled}
      className={`relative h-[18px] w-[34px] shrink-0 rounded-xs transition-[background-color,box-shadow] duration-ui ease-settle disabled:opacity-40 ${
        checked ? "bg-accent shadow-[inset_0_-1px_0_rgb(0_0_0/0.18)]" : "bg-sunken shadow-[inset_0_0_0_1px_var(--line-3)]"
      }`}
    >
      <span
        className={`absolute left-[3px] top-[3px] h-3 w-3 rounded-[2px] transition-[transform,background-color] duration-move ease-settle ${
          checked ? "translate-x-4 bg-accent-ink" : "translate-x-0 bg-fg-3"
        }`}
      />
    </button>
  );
}

export const Toggle = Switch;

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className = "",
  size = "md",
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode; title?: string }[];
  className?: string;
  size?: "sm" | "md";
  label?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const first = useRef(true);

  const place = useCallback(() => {
    const el = wrap.current?.querySelector<HTMLElement>(`[data-value="${CSS.escape(value)}"]`);
    if (!el || !thumb.current) return;
    const vars = { x: el.offsetLeft, width: el.offsetWidth, opacity: 1 };
    if (first.current) {
      first.current = false;
      thumb.current.style.transform = `translateX(${vars.x}px)`;
      thumb.current.style.width = `${vars.width}px`;
      thumb.current.style.opacity = "1";
      return;
    }
    glide(thumb.current, vars);
  }, [value]);

  useLayoutEffect(() => { place(); }, [place, options.length]);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      first.current = true;
      place();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [place]);

  return (
    <div
      ref={wrap}
      role="radiogroup"
      aria-label={label}
      className={`relative inline-flex rounded-sm bg-sunken p-0.5 shadow-[inset_0_0_0_1px_var(--line-1)] ${className}`}
    >
      <span ref={thumb} aria-hidden className="pointer-events-none absolute bottom-0.5 left-0 top-0.5 rounded-[4px] bg-raised opacity-0 shadow-thumb" />
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            data-value={o.value}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={`relative z-[1] flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[4px] px-2.5 font-medium transition-colors duration-ui ${
              size === "sm" ? "h-6 text-2xs" : "h-7 text-xs"
            } ${on ? "text-fg" : "text-fg-3 hover:text-fg"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export interface SelectOption<T extends string> {
  value: T;
  label: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
}

export function Select<T extends string>({
  value,
  onChange,
  options,
  className = "",
  size = "md",
  label,
  placeholder,
  minWidth,
}: {
  value: T;
  onChange: (v: T) => void;
  options: SelectOption<T>[];
  className?: string;
  size?: "sm" | "md";
  label?: string;
  placeholder?: string;
  minWidth?: number;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; width: number; up: boolean }>({ left: 0, top: 0, width: 0, up: false });
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const current = options.find((o) => o.value === value);

  const openList = () => {
    const r = trigger.current?.getBoundingClientRect();
    if (!r) return;
    const estimate = Math.min(320, options.length * 34 + 8);
    const up = r.bottom + estimate + 8 > window.innerHeight && r.top > estimate + 8;
    const width = Math.max(r.width, minWidth ?? 0);
    const left = Math.min(r.left, window.innerWidth - width - 8);
    setPos(up ? { left, bottom: window.innerHeight - r.top + 4, width, up } : { left, top: r.bottom + 4, width, up });
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const pick = (v: T) => {
    onChange(v);
    setOpen(false);
    trigger.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (list.current?.contains(e.target as Node) || trigger.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const onScroll = (e: Event) => {
      if (list.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    window.addEventListener("mousedown", onDown, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", () => setOpen(false), { once: true });
    return () => {
      window.removeEventListener("mousedown", onDown, true);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    e.stopPropagation();
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); return; }
    if (e.key === "Tab") { setOpen(false); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(options.length - 1, i + 1)); return; }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); return; }
    if (e.key === "Home") { e.preventDefault(); setActive(0); return; }
    if (e.key === "End") { e.preventDefault(); setActive(options.length - 1); return; }
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const o = options[active]; if (o) pick(o.value); }
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={label}
        data-open={open}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKey}
        className={`field flex items-center gap-2 text-left ${size === "sm" ? "!h-7 !px-2 !text-xs" : ""} ${className}`}
      >
        {current?.icon}
        <span className={`min-w-0 flex-1 truncate ${current ? "" : "text-fg-4"}`}>{current?.label ?? placeholder ?? "Choose"}</span>
        <ChevronDown size={13} className={`shrink-0 text-fg-3 transition-transform duration-ui ease-settle ${open ? "rotate-180" : ""}`} />
      </button>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={list}
              id={id}
              role="listbox"
              aria-activedescendant={`${id}-${active}`}
              tabIndex={-1}
              onKeyDown={onKey}
              initial={{ opacity: 0, y: pos.up ? 4 : -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              style={{ left: pos.left, top: pos.top, bottom: pos.bottom, minWidth: pos.width }}
              className="fixed z-[400] max-h-[320px] overflow-y-auto rounded-md bg-raised p-1 shadow-lift"
            >
              {options.map((o, i) => {
                const on = o.value === value;
                return (
                  <div
                    key={o.value}
                    id={`${id}-${i}`}
                    role="option"
                    aria-selected={on}
                    data-index={i}
                    onMouseEnter={() => setActive(i)}
                    onMouseDown={(e) => { e.preventDefault(); pick(o.value); }}
                    className={`flex min-h-8 items-center gap-2 rounded-sm px-2 py-1.5 text-sm ${i === active ? "bg-hover text-fg" : "text-fg-2"}`}
                  >
                    <span className="flex w-3.5 shrink-0 justify-center">{on && <Check size={13} className="text-accent-text" />}</span>
                    {o.icon}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{o.label}</span>
                      {o.hint && <span className="block text-2xs leading-snug text-fg-3">{o.hint}</span>}
                    </span>
                  </div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}

const modalStack: number[] = [];
let modalSeq = 0;
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({
  onClose,
  title,
  subtitle,
  icon,
  width = 520,
  children,
  dismissable = true,
  headerExtra,
}: {
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  width?: number;
  children: React.ReactNode;
  dismissable?: boolean;
  headerExtra?: React.ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const id = useRef(0);
  const titleId = useId();
  const descId = useId();
  useEffect(() => {
    id.current = ++modalSeq;
    modalStack.push(id.current);
    const previous = document.activeElement as HTMLElement | null;
    return () => {
      const i = modalStack.indexOf(id.current);
      if (i >= 0) modalStack.splice(i, 1);
      if (previous && document.contains(previous)) requestAnimationFrame(() => previous.focus?.());
    };
  }, []);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const dismissRef = useRef(dismissable);
  dismissRef.current = dismissable;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modalStack[modalStack.length - 1] !== id.current) return;
      if (e.key === "Escape" && dismissRef.current && !document.querySelector('[role="menu"], [role="listbox"]')) {
        e.stopPropagation();
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key === "Tab" && panel.current) {
        const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
        if (!items.length) {
          e.preventDefault();
          panel.current.focus();
          return;
        }
        const firstEl = items[0];
        const lastEl = items[items.length - 1];
        const inside = panel.current.contains(document.activeElement);
        if (e.shiftKey && (document.activeElement === firstEl || !inside)) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && (document.activeElement === lastEl || !inside)) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };
    const onFocusIn = (e: FocusEvent) => {
      if (modalStack[modalStack.length - 1] !== id.current || !panel.current) return;
      const t = e.target as Node | null;
      if (t && !panel.current.contains(t) && !(t as HTMLElement).closest?.('[role="listbox"], [role="menu"]')) {
        panel.current.querySelector<HTMLElement>(FOCUSABLE)?.focus() ?? panel.current.focus();
      }
    };
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, []);
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const el = panel.current?.querySelector<HTMLElement>("[data-autofocus], input:not([type=checkbox]):not([disabled]), textarea");
      (el ?? panel.current)?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  return createPortal(
    <motion.div
      {...FADE_MOTION}
      className="fixed inset-0 z-[200] flex items-center justify-center bg-scrim p-6"
      onMouseDown={(e) => { if (e.target === e.currentTarget && dismissable) onClose(); }}
    >
      <motion.div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? descId : undefined}
        {...MODAL_MOTION}
        style={{ width }}
        className="flex max-h-[min(86vh,820px)] max-w-full flex-col overflow-hidden rounded-lg bg-panel shadow-lift outline-none"
      >
        <div className="flex shrink-0 items-start gap-3 px-5 pb-3 pt-5">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="flex items-center gap-2 text-md font-semibold leading-tight text-fg">
              {icon && <span className="shrink-0">{icon}</span>}
              <span className="min-w-0">{title}</span>
            </h2>
            {subtitle && <p id={descId} className="mt-1 text-xs leading-snug text-fg-3">{subtitle}</p>}
          </div>
          {headerExtra}
          {dismissable && (
            <IconButton onClick={onClose} title="Close (Esc)" aria-label="Close" className="-mr-1.5 -mt-1">
              <X size={15} />
            </IconButton>
          )}
        </div>
        {children}
      </motion.div>
    </motion.div>,
    document.body,
  );
}

export function ModalBody({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-1 ${className}`}>{children}</div>;
}

export function ModalFooter({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`flex shrink-0 items-center justify-end gap-2 border-t border-line-1 bg-ground/50 px-5 py-3 ${className}`}>{children}</div>;
}

export function Callout({ tone = "info", icon, children }: { tone?: "info" | "warn" | "danger" | "ok"; icon?: React.ReactNode; children: React.ReactNode }) {
  const cls = {
    info: "bg-hover shadow-[inset_0_0_0_1px_var(--line-1)] text-fg-2",
    warn: "bg-warn/8 shadow-[inset_0_0_0_1px_rgb(var(--c-warn)/0.25)] text-fg",
    danger: "bg-danger/8 shadow-[inset_0_0_0_1px_rgb(var(--c-danger)/0.28)] text-fg",
    ok: "bg-ok/8 shadow-[inset_0_0_0_1px_rgb(var(--c-ok)/0.25)] text-fg",
  }[tone];
  const iconCls = { info: "text-fg-3", warn: "text-warn", danger: "text-danger", ok: "text-ok" }[tone];
  return (
    <div className={`flex gap-2.5 rounded-md px-3 py-2.5 text-xs leading-relaxed ${cls}`}>
      {icon && <span className={`mt-px shrink-0 ${iconCls}`}>{icon}</span>}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function AppIcon({ size = 20, className = "" }: { size?: number; className?: string }) {
  return <img src="/pylon-icon.png" alt="" aria-hidden width={size} height={size} draggable={false} className={`shrink-0 select-none ${className}`} />;
}

export function StatusDot({ tone }: { tone: "ok" | "warn" | "danger" | "idle" | "busy" | "live" }) {
  const cls = {
    ok: "bg-ok",
    live: "bg-accent",
    warn: "bg-warn",
    danger: "bg-danger",
    idle: "bg-transparent shadow-[inset_0_0_0_1.5px_rgb(var(--c-fg-4))]",
    busy: "bg-accent animate-shimmer",
  }[tone];
  return <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${cls}`} />;
}

export function EmptyState({
  icon,
  title,
  hint,
  action,
  className = "",
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  hint?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-center justify-center gap-1.5 px-6 py-12 text-center ${className}`}>
      {icon && (
        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-md bg-raised text-fg-3 shadow-[inset_0_0_0_1px_var(--line-1)]">{icon}</div>
      )}
      <p className="display text-lg text-fg">{title}</p>
      {hint && <p className="max-w-[44ch] text-xs leading-relaxed text-fg-3">{hint}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function SkeletonRows({ rows = 8, className = "" }: { rows?: number; className?: string }) {
  return (
    <div className={`space-y-1 px-2 py-2 ${className}`} aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-7 items-center gap-2.5 px-2" style={{ opacity: Math.max(0.15, 1 - i * 0.11) }}>
          <span className="h-3.5 w-3.5 animate-shimmer rounded-xs bg-line-2" />
          <span className="h-2.5 animate-shimmer rounded-xs bg-line-2" style={{ width: `${30 + ((i * 37) % 45)}%` }} />
          <span className="ml-auto h-2.5 w-12 animate-shimmer rounded-xs bg-line-1" />
        </div>
      ))}
    </div>
  );
}

export function SectionHeading({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 pb-2 pt-6 first:pt-0">
      <h3 className="text-sm font-semibold text-fg">{children}</h3>
      {action}
    </div>
  );
}

export function SettingRow({
  label,
  hint,
  children,
  stack = false,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  children?: React.ReactNode;
  stack?: boolean;
}) {
  return (
    <div className={`flex gap-x-6 gap-y-2 border-t border-line-1 py-3 first:border-t-0 ${stack ? "flex-col" : "items-center justify-between"}`}>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-fg">{label}</p>
        {hint && <p className="mt-0.5 max-w-[60ch] text-xs leading-snug text-fg-3">{hint}</p>}
      </div>
      {children !== undefined && <div className={stack ? "" : "flex shrink-0 items-center gap-2"}>{children}</div>}
    </div>
  );
}
