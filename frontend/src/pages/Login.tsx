import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useStore } from "../lib/store";
import { navigate } from "../lib/router";
import { useApi } from "../lib/api";
import { ROLE_LABEL } from "../lib/nav";
import { ROLES, ROLE_INFO } from "../lib/roles";
import type { Role } from "../lib/types";
import { Button, Field, Icon, Logo, cx, useToast, type IconName } from "../components/ui";

const DEMO_PASSWORD = "demo1234";

const LIVE = [
  { icon: "down" as IconName, text: "Saída de 24 sc · Cimento CP-II 50 kg", tone: "text-amber-300" },
  { icon: "up" as IconName, text: "Entrada de 120 un · Capacete classe A", tone: "text-pine-300" },
  { icon: "check" as IconName, text: "Proposta PRP-0002 aprovada pelo cliente", tone: "text-pine-300" },
  { icon: "truck" as IconName, text: "Pedido PED-0001 saiu para entrega", tone: "text-sky-100" },
];

function LiveFeed() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % LIVE.length), 2800);
    return () => clearInterval(t);
  }, []);
  const item = LIVE[i];
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm">
      <div className="mb-2.5 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wide text-pine-200">
        <span className="h-2 w-2 animate-pulseDot rounded-full bg-amber-400" />
        Movimentação em tempo real
      </div>
      <div key={i} className="flex animate-rise items-center gap-3 text-[14.5px] text-paper">
        <span className={cx("flex h-8 w-8 items-center justify-center rounded-lg bg-white/10", item.tone)}>
          <Icon name={item.icon} className="h-4 w-4" />
        </span>
        {item.text}
      </div>
    </div>
  );
}

/** Estrutura comum das telas de acesso: faixa de marca no topo e conteúdo centralizado. */
function AuthShell({
  eyebrow,
  headline,
  text,
  items,
  children,
}: {
  eyebrow?: string;
  headline: string;
  text: string;
  items: { icon: IconName; text: string }[];
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <section className="relative overflow-hidden bg-pine-800 px-5 py-7 text-paper sm:px-10 sm:py-9 lg:px-12">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-6xl">
          <div className="flex animate-rise items-center gap-3">
            <Logo className="h-10 w-10 rounded-xl ring-1 ring-white/15" />
            <span className="font-display text-[24px] font-semibold">Estoca</span>
          </div>
          <div className="mt-6 grid gap-7 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <div className="max-w-2xl">
              {eyebrow && (
                <p className="mb-3 animate-rise text-[13px] font-semibold uppercase tracking-wider text-amber-300">{eyebrow}</p>
              )}
              <h1 className="animate-rise font-display text-[34px] font-semibold leading-[1.08] tracking-tight sm:text-[42px]" style={{ animationDelay: "80ms" }}>
                {headline}
              </h1>
              <p className="mt-3 animate-rise text-[15px] leading-relaxed text-pine-100 sm:text-[16px]" style={{ animationDelay: "160ms" }}>
                {text}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <ul className="grid gap-3 sm:col-span-2 sm:grid-cols-2 lg:col-span-1 lg:grid-cols-1">
                {items.map((f, i) => (
                  <li key={f.text} className="flex animate-rise items-center gap-3 text-[14px] text-paper" style={{ animationDelay: `${240 + i * 90}ms` }}>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-amber-300">
                      <Icon name={f.icon} className="h-[18px] w-[18px]" />
                    </span>
                    {f.text}
                  </li>
                ))}
              </ul>
              <div className="animate-rise sm:col-span-2 lg:col-span-1" style={{ animationDelay: "520ms" }}>
                <LiveFeed />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="flex flex-1 items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md animate-rise">
          {children}
        </div>
      </section>
    </div>
  );
}

/* ───────────────────────── Escolha do perfil ───────────────────────── */

export function PortalChooser() {
  const { resetDemo } = useStore();
  const toast = useToast();

  return (
    <AuthShell
      headline="Seu estoque, em boas mãos."
      text="Do produto na prateleira ao pedido entregue, tudo conectado em um só lugar, com a clareza que sua equipe e seus clientes merecem."
      items={[

        { icon: "sliders", text: "Controle de entrada e saída com saldo sempre atualizado" },
        { icon: "file", text: "Propostas que viram pedidos em um clique" },
        { icon: "shield", text: "Cada perfil enxerga só o que precisa" },
      ]}
    >
      <h2 className="font-display text-[32px] font-semibold leading-tight tracking-tight">Que bom ter você aqui.</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-3">
        Escolha como você usa o Estoca. Cada perfil tem o seu próprio acesso e as suas próprias telas.
      </p>

      <div className="mt-7 grid gap-3">
        {ROLES.filter((role) => role !== "admin").map((role, i) => {
          const info = ROLE_INFO[role];
          return (
            <button
              key={role}
              type="button"
              onClick={() => navigate(`/entrar/${role}`)}
              className="card card-hover group flex animate-rise items-center gap-4 p-4 text-left"
              style={{ animationDelay: `${100 + i * 70}ms` }}
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-pine-50 text-pine-600 transition-colors group-hover:bg-pine-600 group-hover:text-white">
                <Icon name={info.icon} className="h-6 w-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold">{info.portal}</span>
                <span className="block text-[13.5px] leading-snug text-ink-3">{info.text}</span>
              </span>
              <Icon name="arrow" className="h-5 w-5 shrink-0 text-ink-4 transition-transform group-hover:translate-x-1 group-hover:text-pine-600" />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => navigate("/entrar/admin")}
        className="mt-4 w-full rounded-xl border border-pine-200 bg-white px-4 py-2.5 text-[13px] font-semibold text-pine-700 transition-colors hover:bg-pine-50"
      >
        Entrar como administrador
      </button>

      <p className="mt-6 flex items-start gap-2 text-[12.5px] leading-relaxed text-ink-3">
        <Icon name="shield" className="mt-0.5 h-4 w-4 shrink-0 text-pine-500" />
        <span>
          Ambiente de demonstração: os dados ficam salvos só neste navegador.{" "}
          <button
            type="button"
            className="font-semibold text-pine-700 underline underline-offset-2 hover:text-pine-800"
            onClick={() => {
              resetDemo();
              toast("ok", "Dados de demonstração restaurados.");
            }}
          >
            Restaurar dados de exemplo
          </button>
        </span>
      </p>
    </AuthShell>
  );
}

/* ───────────────────────── Login de cada perfil ───────────────────────── */

export function PortalLogin({ role }: { role: Role }) {
  const { users, login: storeLogin } = useStore();
  const toast = useToast();
  const info = ROLE_INFO[role];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [wrongRole, setWrongRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(false);
  const { login: apiLogin, isAuthenticated } = useApi();

  const fillDemo = () => {
    setEmail(info.demoEmail);
    setPassword(DEMO_PASSWORD);
    setError("");
    setWrongRole(null);
  };

  // If already authenticated, redirect to dashboard
  useEffect(() => {
    if (isAuthenticated()) {
      navigate("/dashboard");
    }
  }, [isAuthenticated]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setWrongRole(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Digite um e-mail válido para continuar.");
    if (password.length < 4) return setError("A senha precisa ter pelo menos 4 caracteres.");

    // Try API login first
    setLoading(true);
    apiLogin(email, password).then((result) => {
      if (!result.ok) {
        // Fallback to demo mode if API fails
        const found = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
        if (!found) return setError("Não encontramos esse e-mail. Confira os dados ou use o acesso de demonstração.");
        if (found.role !== role) {
          setWrongRole(found.role);
          return setError(`Esse e-mail pertence a um acesso de ${ROLE_LABEL[found.role]}, não de ${ROLE_LABEL[role]}.`);
        }
        // Demo login
        storeLogin(found);
        toast("ok", "Login de demonstração bem-sucedido.");
        navigate(`/entrar/${role}`);
      } else {
        // API success - user is logged in
        if (result.user) {
          storeLogin(result.user);
          navigate(result.user.role === "admin" ? "/usuarios" : "/");
        } else {
          setError("O servidor não retornou o usuário autenticado.");
        }
      }
    }).catch(() => {
      setError("Erro de conexão. Tente novamente mais tarde.");
    }).finally(() => setLoading(false));
  };

  return (
    <AuthShell eyebrow={info.portal} headline={info.headline} text={info.text} items={info.abilities}>
      <button
        type="button"
        onClick={() => navigate("/entrar")}
        className="mb-6 inline-flex items-center gap-1.5 rounded-lg py-1 pr-2 text-[13.5px] font-semibold text-ink-3 hover:text-ink"
      >
        <Icon name="arrow" className="h-4 w-4 rotate-180" />
        Trocar perfil
      </button>

      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pine-600 text-white">
          <Icon name={info.icon} className="h-6 w-6" />
        </span>
        <div>
          <p className="text-[13px] font-semibold text-pine-600">{info.portal}</p>
          <h2 className="font-display text-[30px] font-semibold leading-tight tracking-tight">Entrar como {info.title.toLowerCase()}</h2>
        </div>
      </div>

      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="E-mail">
          <input className="input" type="email" autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@empresa.com.br" />
        </Field>
        <Field label="Senha">
          <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>

        {error && (
          <div className="animate-pop rounded-xl bg-clay-50 px-3.5 py-3 text-[13.5px] font-medium text-clay-600" role="alert">
            <div className="flex items-start gap-2.5">
              <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
            {wrongRole && (
              <button
                type="button"
                onClick={() => navigate(`/entrar/${wrongRole}`)}
                className="mt-2 ml-[26px] font-semibold underline underline-offset-2 hover:text-clay-500"
              >
                Ir para o {ROLE_INFO[wrongRole].portal}
              </button>
            )}
          </div>
        )}

        <div className="space-y-2.5">
          <Button type="submit" className="w-full py-3 text-[15px]" disabled={loading} icon={loading ? undefined : "arrow"}>
            {loading ? "Entrando…" : "Entrar"}
          </Button>
          {role !== "admin" && (
            <button
              type="button"
              onClick={() => navigate("/entrar/admin")}
              className="w-full rounded-xl border border-pine-200 bg-white px-4 py-2.5 text-[13px] font-semibold text-pine-700 transition-colors hover:bg-pine-50"
            >
              Entrar como administrador
            </button>
          )}
        </div>
      </form>

      {role !== "admin" && (
      <div className="mt-6 rounded-2xl border border-dashed border-pine-300 bg-pine-50/70 p-4">
        <div className="flex items-start gap-3">
          <Icon name="spark" className="mt-0.5 h-5 w-5 shrink-0 text-pine-600" />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-pine-900">Acesso de demonstração</p>
            <p className="mt-0.5 break-all font-mono text-[12.5px] text-pine-800">
              {info.demoEmail} · {DEMO_PASSWORD}
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={fillDemo}>Preencher</Button>
        </div>
      </div>
      )}
    </AuthShell>
  );
}