import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import type { OrderStatus, ProposalStatus } from "../lib/types";

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

/* ───────────────────────── Ícones ───────────────────────── */

const ICONS = {
  home: "M3 11l9-8 9 8M5 10v10h14V10M9 20v-6h6v6",
  box: "M21 8l-9-5-9 5v8l9 5 9-5V8zM3.3 7.5 12 12l8.7-4.5M12 12v9",
  users: "M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 20v-1a4 4 0 0 0-3-3.9M16 4.1a3.5 3.5 0 0 1 0 6.8",
  file: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6zM14 3v6h6M8 13h8M8 17h5",
  truck: "M2 6h11v10H2zM13 9h5l3 3v4h-8zM6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0",
  check: "M20 6 9 17l-5-5",
  x: "M18 6 6 18M6 6l12 12",
  arrow: "M5 12h14M13 6l6 6-6 6",
  alert: "M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  menu: "M4 6h16M4 12h16M4 18h16",
  trash: "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6",
  edit: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3",
  send: "M22 2 11 13M22 2l-7 20-4-9-9-4z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4",
  spark: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z",
  sliders: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6",
  up: "M12 19V5M5 12l7-7 7 7",
  down: "M12 5v14M19 12l-7 7-7-7",
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

export function Logo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#1A5146" />
      <path d="M8 12.5 16 8l8 4.5v7L16 24l-8-4.5z" fill="none" stroke="#FAF8F4" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M8 12.5 16 17l8-4.5M16 17v7" fill="none" stroke="#EFA12A" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

/* ───────────────────────── Botões e selos ───────────────────────── */

type Variant = "primary" | "secondary" | "ghost" | "danger" | "accent";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-pine-700 text-white shadow-soft hover:bg-pine-800 active:scale-[.98]",
  secondary: "border border-paper-3 bg-white text-ink hover:border-ink-4 hover:bg-paper active:scale-[.98]",
  ghost: "text-ink-2 hover:bg-paper-2 active:scale-[.98]",
  danger: "bg-clay-500 text-white hover:bg-clay-600 active:scale-[.98]",
  accent: "bg-amber-400 text-ink shadow-soft hover:bg-amber-300 active:scale-[.98]",
};

export function Button({
  variant = "primary",
  size = "md",
  icon,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: "sm" | "md";
  icon?: IconName;
}) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "px-3 py-1.5 text-[13px]" : "px-4 py-2.5 text-[14px]",
        VARIANTS[variant],
        className,
      )}
    >
      {icon && <Icon name={icon} className="h-4 w-4" />}
      {children}
    </button>
  );
}

export type Tone = "neutral" | "pine" | "amber" | "clay" | "sky";

const TONES: Record<Tone, string> = {
  neutral: "bg-paper-2 text-ink-2",
  pine: "bg-pine-100 text-pine-800",
  amber: "bg-amber-100 text-amber-700",
  clay: "bg-clay-100 text-clay-600",
  sky: "bg-sky-100 text-sky-600",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold", TONES[tone])}>
      {children}
    </span>
  );
}

export const PROPOSAL_META: Record<ProposalStatus, { label: string; tone: Tone }> = {
  rascunho: { label: "Rascunho", tone: "neutral" },
  enviada: { label: "Aguardando resposta", tone: "amber" },
  aprovada: { label: "Aprovada", tone: "pine" },
  recusada: { label: "Recusada", tone: "clay" },
  convertida: { label: "Virou pedido", tone: "sky" },
};

export const ORDER_META: Record<OrderStatus, { label: string; tone: Tone }> = {
  separacao: { label: "Em separação", tone: "amber" },
  enviado: { label: "A caminho", tone: "sky" },
  entregue: { label: "Entregue", tone: "pine" },
  cancelado: { label: "Cancelado", tone: "clay" },
};

const AVATAR_TONES = [
  "bg-pine-100 text-pine-800",
  "bg-amber-100 text-amber-700",
  "bg-sky-100 text-sky-600",
  "bg-clay-100 text-clay-600",
];

export function Avatar({ name, className = "h-9 w-9 text-[13px]" }: { name: string; className?: string }) {
  const parts = name.trim().split(/\s+/);
  const initials = ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
  const hash = [...name].reduce((s, c) => s + c.charCodeAt(0), 0);
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold",
        AVATAR_TONES[hash % AVATAR_TONES.length],
        className,
      )}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

/* ───────────────────────── Estrutura de página ───────────────────────── */

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight sm:text-[34px]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-ink-3">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({
  icon,
  title,
  text,
  action,
}: {
  icon: IconName;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center animate-fade">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-pine-50 text-pine-600">
        <Icon name={icon} className="h-7 w-7" />
      </span>
      <h3 className="font-display text-[20px] font-semibold">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[14.5px] leading-relaxed text-ink-3">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-[12px] text-ink-3">{hint}</span>}
      {error && (
        <span className="mt-1 block text-[12.5px] font-medium text-clay-600" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}

/* ───────────────────────── Números que "ganham vida" ───────────────────────── */

function useCountUp(target: number, ms = 800): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setV(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      const eased = 1 - Math.pow(1 - p, 3);
      setV(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

const STAT_TONES: Record<"pine" | "amber" | "clay" | "sky", string> = {
  pine: "bg-pine-50 text-pine-600",
  amber: "bg-amber-50 text-amber-600",
  clay: "bg-clay-50 text-clay-600",
  sky: "bg-sky-50 text-sky-600",
};

export function StatCard({
  label,
  value,
  format = (n) => Math.round(n).toLocaleString("pt-BR"),
  hint,
  icon,
  tone = "pine",
  delay = 0,
  onClick,
}: {
  label: string;
  value: number;
  format?: (n: number) => string;
  hint?: string;
  icon: IconName;
  tone?: "pine" | "amber" | "clay" | "sky";
  delay?: number;
  onClick?: () => void;
}) {
  const shown = useCountUp(value);
  const inner = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="text-[13px] font-semibold text-ink-3">{label}</span>
        <span className={cx("flex h-9 w-9 items-center justify-center rounded-xl", STAT_TONES[tone])}>
          <Icon name={icon} className="h-[18px] w-[18px]" />
        </span>
      </div>
      <div className="num mt-3 font-display text-[30px] font-semibold leading-none tracking-tight">{format(shown)}</div>
      {hint && <div className="mt-2 text-[13px] text-ink-3">{hint}</div>}
    </>
  );
  const cls = "card card-hover animate-rise p-5 text-left";
  const style = { animationDelay: `${delay}ms` };
  return onClick ? (
    <button type="button" onClick={onClick} className={cx(cls, "w-full")} style={style}>
      {inner}
    </button>
  ) : (
    <div className={cls} style={style}>
      {inner}
    </div>
  );
}

/* ───────────────────────── Modal e confirmação ───────────────────────── */

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="absolute inset-0 animate-fade bg-ink/45 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className={cx(
          "relative flex max-h-[92vh] w-full animate-pop flex-col overflow-hidden rounded-t-3xl bg-white shadow-pop sm:rounded-3xl",
          wide ? "sm:max-w-3xl" : "sm:max-w-lg",
        )}
      >
        <header className="flex items-start justify-between gap-4 px-6 pb-3 pt-6">
          <div className="min-w-0">
            <h2 className="font-display text-[22px] font-semibold leading-tight">{title}</h2>
            {subtitle && <p className="mt-1 text-[14px] text-ink-3">{subtitle}</p>}
          </div>
          <button type="button" aria-label="Fechar" onClick={onClose} className="rounded-lg p-1.5 text-ink-3 hover:bg-paper-2">
            <Icon name="x" />
          </button>
        </header>
        <div className="scroll-thin overflow-y-auto px-6 pb-6 pt-2">{children}</div>
        {footer && (
          <footer className="flex flex-wrap justify-end gap-2 border-t border-paper-3/70 bg-paper/60 px-6 py-4">{footer}</footer>
        )}
      </div>
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  text,
  confirmLabel,
  danger,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Voltar
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-[15px] leading-relaxed text-ink-2">{text}</p>
    </Modal>
  );
}

/* ───────────────────────── Avisos (toasts) ───────────────────────── */

type ToastTone = "ok" | "warn" | "info";
interface ToastItem {
  id: number;
  tone: ToastTone;
  text: string;
}

const ToastCtx = createContext<(tone: ToastTone, text: string) => void>(() => undefined);
export const useToast = () => useContext(ToastCtx);

const TOAST_STYLE: Record<ToastTone, { icon: IconName; cls: string }> = {
  ok: { icon: "check", cls: "bg-pine-100 text-pine-700" },
  warn: { icon: "alert", cls: "bg-clay-100 text-clay-600" },
  info: { icon: "spark", cls: "bg-sky-100 text-sky-600" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);

  const push = useCallback((tone: ToastTone, text: string) => {
    const id = ++seq.current;
    setItems((cur) => [...cur.slice(-2), { id, tone, text }]);
    setTimeout(() => setItems((cur) => cur.filter((t) => t.id !== id)), 4200);
  }, []);

  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div
        className="pointer-events-none fixed bottom-4 left-1/2 z-[60] flex w-[min(92vw,400px)] -translate-x-1/2 flex-col gap-2 sm:left-auto sm:right-6 sm:translate-x-0"
        aria-live="polite"
      >
        {items.map((t) => (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex animate-slideIn items-start gap-3 rounded-2xl border border-paper-3 bg-white p-3.5 shadow-lift"
          >
            <span className={cx("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", TOAST_STYLE[t.tone].cls)}>
              <Icon name={TOAST_STYLE[t.tone].icon} className="h-4 w-4" />
            </span>
            <p className="pt-1 text-[14px] leading-snug text-ink">{t.text}</p>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
