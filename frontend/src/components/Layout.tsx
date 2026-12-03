import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useStore } from "../lib/store";
import { useApi } from "../lib/api";
import { NAV, ROLE_LABEL } from "../lib/nav";
import { navigate, useRoute } from "../lib/router";
import { timeAgo } from "../lib/format";
import { Avatar, Button, Empty, Icon, Logo, cx, type IconName } from "./ui";

/* ───────────────────────── Menu lateral ───────────────────────── */

function SidebarBody({ onNavigate }: { onNavigate: () => void }) {
  const { user, products, proposals, logout } = useStore();
  const { logout: logoutApi } = useApi();
  const route = useRoute();
  if (!user) return null;
  const handleLogout = () => {
    void logoutApi();
    logout();
    navigate("/entrar");
    onNavigate();
  };

  const count = (path: string): number => {
    if (path === "/produtos" && user.role === "gerente") return products.filter((p) => p.stock <= p.min).length;
    if (path === "/propostas") {
      if (user.role === "cliente") {
        return proposals.filter((p) => p.customerId === user.customerId && p.status === "enviada").length;
      }
      return proposals.filter((p) => p.status === "aprovada").length;
    }
    return 0;
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 pb-6 pt-6">
        <Logo className="h-10 w-10 ring-1 ring-white/15 rounded-[11px]" />
        <div>
          <div className="font-display text-[21px] font-semibold leading-none text-paper">Estoca</div>
          <div className="mt-1 text-[12px] text-pine-200">Estoque, propostas e pedidos</div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3" aria-label="Navegação principal">
        {NAV[user.role].map((item) => {
          const active = route.path === item.path;
          const n = count(item.path);
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                navigate(item.path);
                onNavigate();
              }}
              aria-current={active ? "page" : undefined}
              className={cx(
                "group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14.5px] font-medium",
                active ? "bg-white/[0.12] text-white" : "text-pine-100 hover:bg-white/[0.08] hover:text-white",
              )}
            >
              <Icon name={item.icon} className={cx("h-[19px] w-[19px] transition-colors", active ? "text-amber-300" : "text-pine-300 group-hover:text-pine-100")} />
              <span className="flex-1 text-left">{item.label}</span>
              {n > 0 && (
                <span className="num rounded-full bg-amber-400 px-2 py-0.5 text-[11.5px] font-bold text-ink">{n}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="m-3 rounded-2xl bg-white/[0.08] p-3.5">
        <div className="flex items-center gap-3">
          <Avatar name={user.name} className="h-10 w-10 text-[14px]" />
          <div className="min-w-0">
            <div className="truncate text-[14px] font-semibold text-paper">{user.name}</div>
            <div className="text-[12px] text-pine-200">{ROLE_LABEL[user.role]}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-[13px] font-semibold text-pine-100 hover:bg-white/[0.1] hover:text-white"
        >
          <Icon name="logout" className="h-4 w-4" />
          Sair
        </button>
      </div>
    </div>
  );
}

/* ───────────────────────── Notificações ───────────────────────── */

function NoticesPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, notices, markNoticesRead } = useStore();
  const mine = useMemo(
    () =>
      user
        ? notices.filter((n) => n.roles.includes(user.role) && (!n.customerId || n.customerId === user.customerId))
        : [],
    [notices, user],
  );
  const unread = mine.filter((n) => !n.read);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const dot: Record<string, string> = { warn: "bg-amber-400", ok: "bg-pine-400", info: "bg-sky-500" };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Notificações">
      <div className="absolute inset-0 animate-fade bg-ink/35" onClick={onClose} />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-md animate-slideRight flex-col bg-paper shadow-pop">
        <header className="flex items-center justify-between border-b border-paper-3 px-6 py-5">
          <div>
            <h2 className="font-display text-[22px] font-semibold">Notificações</h2>
            <p className="text-[13.5px] text-ink-3">
              {unread.length > 0 ? `${unread.length} ${unread.length === 1 ? "novidade" : "novidades"} para você` : "Tudo em dia por aqui"}
            </p>
          </div>
          <button type="button" aria-label="Fechar" onClick={onClose} className="rounded-lg p-1.5 text-ink-3 hover:bg-paper-2">
            <Icon name="x" />
          </button>
        </header>
        <div className="scroll-thin flex-1 overflow-y-auto p-4">
          {mine.length === 0 ? (
            <Empty icon="bell" title="Nada por enquanto" text="Quando algo precisar da sua atenção, avisamos aqui." />
          ) : (
            <ul className="space-y-2.5">
              {mine.map((n) => (
                <li key={n.id} className={cx("flex gap-3 rounded-2xl border p-4", n.read ? "border-paper-3/70 bg-white/60" : "border-pine-200 bg-white shadow-soft")}>
                  <span className={cx("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", dot[n.tone], !n.read && "animate-pulseDot")} />
                  <div>
                    <p className="text-[14.5px] leading-snug text-ink">{n.text}</p>
                    <p className="mt-1 text-[12px] text-ink-4">{timeAgo(n.at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {unread.length > 0 && (
          <footer className="border-t border-paper-3 p-4">
            <Button variant="secondary" className="w-full" icon="check" onClick={() => markNoticesRead(unread.map((n) => n.id))}>
              Marcar todas como lidas
            </Button>
          </footer>
        )}
      </aside>
    </div>
  );
}

/* ───────────────────────── Busca rápida (Ctrl/⌘ + K) ───────────────────────── */

interface Cmd {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: IconName;
  to: string;
}

function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, products, customers } = useStore();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQ("");
      setIdx(0);
      const t = setTimeout(() => inputRef.current?.focus(), 30);
      return () => clearTimeout(t);
    }
  }, [open]);

  const items = useMemo<Cmd[]>(() => {
    if (!user) return [];
    const term = q.trim().toLowerCase();
    const match = (s: string) => !term || s.toLowerCase().includes(term);
    const staff = user.role === "gerente" || user.role === "vendedor";
    const out: Cmd[] = [];

    for (const n of NAV[user.role]) {
      if (match(n.label)) out.push({ id: `nav-${n.path}`, group: "Ir para", label: n.label, icon: n.icon, to: n.path });
    }
    const actions: Cmd[] = [];
    if (staff) actions.push({ id: "a-prop", group: "Ações", label: "Nova proposta", icon: "plus", to: "/propostas?new=1" });
    if (staff) actions.push({ id: "a-cli", group: "Ações", label: "Novo cliente", icon: "users", to: "/clientes?new=1" });
    if (user.role === "gerente") {
      actions.push({ id: "a-mov", group: "Ações", label: "Registrar movimentação de estoque", icon: "sliders", to: "/estoque" });
      actions.push({ id: "a-prod", group: "Ações", label: "Cadastrar produto", icon: "box", to: "/produtos?new=1" });
    }
    for (const a of actions) if (match(a.label)) out.push(a);

    if (staff && term.length >= 2) {
      for (const p of products.filter((x) => match(x.name) || match(x.sku)).slice(0, 5)) {
        out.push({ id: `p-${p.id}`, group: "Produtos", label: p.name, hint: `${p.stock} ${p.unit} · ${p.sku}`, icon: "box", to: `/produtos?q=${encodeURIComponent(p.name)}` });
      }
      for (const c of customers.filter((x) => match(x.company) || match(x.name)).slice(0, 4)) {
        out.push({ id: `c-${c.id}`, group: "Clientes", label: c.company, hint: c.name, icon: "users", to: `/clientes?q=${encodeURIComponent(c.company)}` });
      }
    }
    return out;
  }, [user, products, customers, q]);

  if (!open) return null;

  const run = (c: Cmd | undefined) => {
    if (!c) return;
    navigate(c.to);
    onClose();
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIdx((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIdx((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(items[idx]);
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  let lastGroup = "";
  return (
    <div className="fixed inset-0 z-[55] flex items-start justify-center p-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Busca rápida">
      <div className="absolute inset-0 animate-fade bg-ink/45 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative w-full max-w-xl animate-pop overflow-hidden rounded-2xl bg-white shadow-pop">
        <div className="flex items-center gap-3 border-b border-paper-3 px-4">
          <Icon name="search" className="h-5 w-5 text-ink-3" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIdx(0);
            }}
            onKeyDown={onKey}
            placeholder="Buscar produtos, clientes ou ir para…"
            className="w-full bg-transparent py-4 text-[15.5px] text-ink placeholder:text-ink-4 focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
            aria-label="Buscar"
          />
          <kbd className="hidden rounded-md border border-paper-3 px-1.5 py-0.5 text-[11px] text-ink-3 sm:block">Esc</kbd>
        </div>
        <ul className="scroll-thin max-h-[52vh] overflow-y-auto p-2">
          {items.length === 0 && <li className="px-4 py-8 text-center text-[14px] text-ink-3">Não encontramos nada para “{q}”.</li>}
          {items.map((c, i) => {
            const header = c.group !== lastGroup;
            lastGroup = c.group;
            return (
              <li key={c.id}>
                {header && <div className="px-3 pb-1 pt-3 text-[11.5px] font-semibold uppercase tracking-wide text-ink-4">{c.group}</div>}
                <button
                  type="button"
                  onMouseEnter={() => setIdx(i)}
                  onClick={() => run(c)}
                  className={cx("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left", i === idx ? "bg-pine-50" : "")}
                >
                  <span className={cx("flex h-8 w-8 items-center justify-center rounded-lg", i === idx ? "bg-pine-100 text-pine-700" : "bg-paper-2 text-ink-3")}>
                    <Icon name={c.icon} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-medium text-ink">{c.label}</span>
                    {c.hint && <span className="block truncate text-[12.5px] text-ink-3">{c.hint}</span>}
                  </span>
                  {i === idx && <Icon name="arrow" className="h-4 w-4 text-pine-600" />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/* ───────────────────────── Estrutura geral ───────────────────────── */

export function Layout({ children }: { children: ReactNode }) {
  const { user, notices } = useStore();
  const [drawer, setDrawer] = useState(false);
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const unread = user
    ? notices.filter((n) => !n.read && n.roles.includes(user.role) && (!n.customerId || n.customerId === user.customerId)).length
    : 0;

  return (
    <div className="min-h-screen lg:pl-72">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 bg-pine-800 lg:block">
        <SidebarBody onNavigate={() => undefined} />
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 animate-fade bg-ink/50" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 animate-slideIn bg-pine-800 shadow-pop">
            <SidebarBody onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <header className="sticky top-0 z-20 border-b border-paper-3/70 bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-8">
          <button type="button" aria-label="Abrir menu" onClick={() => setDrawer(true)} className="rounded-xl p-2 text-ink-2 hover:bg-paper-2 lg:hidden">
            <Icon name="menu" />
          </button>
          <div className="flex items-center gap-2 lg:hidden">
            <Logo className="h-7 w-7" />
            <span className="font-display text-[18px] font-semibold">Estoca</span>
          </div>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="ml-auto hidden w-full max-w-sm items-center gap-3 rounded-xl border border-paper-3 bg-white px-3.5 py-2 text-left text-[14px] text-ink-3 hover:border-ink-4 sm:ml-0 sm:flex"
          >
            <Icon name="search" className="h-4 w-4" />
            <span className="flex-1">Buscar ou ir para…</span>
            <kbd className="rounded-md border border-paper-3 px-1.5 py-0.5 text-[11px]">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-1">
            <button type="button" aria-label="Buscar" onClick={() => setPaletteOpen(true)} className="rounded-xl p-2 text-ink-2 hover:bg-paper-2 sm:hidden">
              <Icon name="search" />
            </button>
            {user?.role !== "admin" && (
              <button
                type="button"
                aria-label={unread > 0 ? `Notificações, ${unread} não lidas` : "Notificações"}
                onClick={() => setNoticesOpen(true)}
                className="relative rounded-xl p-2 text-ink-2 hover:bg-paper-2"
              >
                <Icon name="bell" />
                {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 animate-pulseDot rounded-full bg-amber-400 ring-2 ring-paper" />}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-10">{children}</main>

      {user?.role !== "admin" && <NoticesPanel open={noticesOpen} onClose={() => setNoticesOpen(false)} />}
      <Palette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
