import { useMemo, type ReactNode } from "react";
import { useStore } from "../lib/store";
import { navigate } from "../lib/router";
import { brl, dateShort, dayKey, firstName, greeting, total } from "../lib/format";
import { AreaChart, type Point } from "../components/Charts";
import { OrderTimeline } from "../components/OrderTimeline";
import { Badge, Button, Empty, ORDER_META, PROPOSAL_META, StatCard, useToast } from "../components/ui";

function Hello({ name, text, children }: { name: string; text: string; children?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 animate-rise">
      <div>
        <p className="text-[14px] font-semibold text-pine-600">{greeting()}, {name}</p>
        <h1 className="mt-1 font-display text-[32px] font-semibold leading-tight tracking-tight sm:text-[38px]">{text}</h1>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/* ───────────────────────── Gerente ───────────────────────── */

function ManagerDashboard() {
  const { user, products, movements, proposals, orders, customers } = useStore();
  const low = products.filter((p) => p.stock <= p.min);
  const open = proposals.filter((p) => p.status === "enviada").length;
  const running = orders.filter((o) => o.status === "separacao" || o.status === "enviado").length;
  const stockValue = products.reduce((s, p) => s + p.price * p.stock, 0);

  const series = useMemo<Point[]>(() => {
    const out: Point[] = [];
    const byDay = new Map<string, number>();
    for (const m of movements) if (m.type === "saida") byDay.set(dayKey(m.at), (byDay.get(dayKey(m.at)) ?? 0) + m.qty);
    for (let d = 29; d >= 0; d--) {
      const date = new Date(Date.now() - d * 86_400_000);
      out.push({ label: dateShort(date.toISOString()), value: byDay.get(dayKey(date.toISOString())) ?? 0 });
    }
    return out;
  }, [movements]);

  const summary =
    low.length === 0 && open === 0
      ? "Tudo em ordem por aqui."
      : `${low.length > 0 ? plural(low.length, "produto pede", "produtos pedem") + " reposição" : "Estoque saudável"}${open > 0 ? ` e ${plural(open, "proposta aguarda", "propostas aguardam")} resposta` : ""}.`;

  return (
    <>
      <Hello name={firstName(user?.name ?? "")} text={summary}>
        <Button variant="secondary" icon="sliders" onClick={() => navigate("/estoque")}>Registrar movimentação</Button>
        <Button icon="plus" onClick={() => navigate("/propostas?new=1")}>Nova proposta</Button>
      </Hello>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Valor em estoque" value={stockValue} format={brl} icon="box" hint={`${products.length} produtos ativos`} delay={0} onClick={() => navigate("/produtos")} />
        <StatCard label="Abaixo do mínimo" value={low.length} icon="alert" tone={low.length ? "amber" : "pine"} hint={low.length ? "Vale repor em breve" : "Nenhum alerta"} delay={70} onClick={() => navigate("/produtos")} />
        <StatCard label="Propostas em aberto" value={open} icon="file" tone="sky" hint="Aguardando o cliente" delay={140} onClick={() => navigate("/propostas")} />
        <StatCard label="Pedidos em andamento" value={running} icon="truck" tone="pine" hint="Separação ou entrega" delay={210} onClick={() => navigate("/pedidos")} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.7fr_1fr]">
        <section className="card animate-rise p-6" style={{ animationDelay: "260ms" }}>
          <h2 className="font-display text-[20px] font-semibold">Saídas nos últimos 30 dias</h2>
          <p className="mb-3 text-[13.5px] text-ink-3">Unidades que deixaram o estoque por dia. Passe o mouse para ver os detalhes.</p>
          <AreaChart data={series} unit="un" />
        </section>

        <section className="card animate-rise p-6" style={{ animationDelay: "320ms" }}>
          <h2 className="font-display text-[20px] font-semibold">Pedem reposição</h2>
          <p className="mb-4 text-[13.5px] text-ink-3">Itens no mínimo ou abaixo dele.</p>
          {low.length === 0 ? (
            <p className="rounded-xl bg-pine-50 px-4 py-5 text-[14px] font-medium text-pine-800">Nenhum item abaixo do mínimo. Bom trabalho!</p>
          ) : (
            <ul className="space-y-4">
              {low.slice(0, 4).map((p) => (
                <li key={p.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-[14.5px] font-semibold">{p.name}</div>
                      <div className="num text-[12.5px] text-ink-3">{p.stock} de {p.min} {p.unit}</div>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => navigate(`/estoque?p=${p.id}`)}>Repor</Button>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper-2">
                    <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.min(100, (p.stock / p.min) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card mt-6 animate-rise p-6" style={{ animationDelay: "380ms" }}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-[20px] font-semibold">Pedidos recentes</h2>
          <Button variant="ghost" size="sm" onClick={() => navigate("/pedidos")}>Ver todos</Button>
        </div>
        <ul className="divide-y divide-paper-3/70">
          {orders.slice(0, 4).map((o) => {
            const c = customers.find((x) => x.id === o.customerId);
            return (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="text-[14.5px] font-semibold">{o.code} · {c?.company ?? "Cliente"}</div>
                  <div className="text-[13px] text-ink-3">{dateShort(o.createdAt)} · {brl(total(o.items))}</div>
                </div>
                <Badge tone={ORDER_META[o.status].tone}>{ORDER_META[o.status].label}</Badge>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

/* ───────────────────────── Vendedor ───────────────────────── */

function SellerDashboard() {
  const { user, proposals, orders, customers, convertProposal } = useStore();
  const toast = useToast();
  const mine = proposals.filter((p) => p.sellerId === user?.id);
  const waiting = mine.filter((p) => p.status === "enviada");
  const ready = mine.filter((p) => p.status === "aprovada");
  const running = orders.filter((o) => o.sellerId === user?.id && (o.status === "separacao" || o.status === "enviado")).length;
  const approvedValue = mine.filter((p) => p.status === "aprovada" || p.status === "convertida").reduce((s, p) => s + total(p.items, p.discount), 0);
  const company = (id: string) => customers.find((c) => c.id === id)?.company ?? "Cliente";

  const convert = (id: string) => {
    const r = convertProposal(id);
    if (r.ok) toast("ok", "Pedido criado e estoque atualizado. Tudo certo!");
    else toast("warn", r.error);
  };

  const summary =
    ready.length > 0
      ? `${plural(ready.length, "proposta aprovada espera", "propostas aprovadas esperam")} por você.`
      : waiting.length > 0
        ? `${plural(waiting.length, "proposta aguarda", "propostas aguardam")} resposta dos clientes.`
        : "Que tal abrir uma nova proposta hoje?";

  return (
    <>
      <Hello name={firstName(user?.name ?? "")} text={summary}>
        <Button variant="secondary" icon="users" onClick={() => navigate("/clientes?new=1")}>Novo cliente</Button>
        <Button icon="plus" onClick={() => navigate("/propostas?new=1")}>Nova proposta</Button>
      </Hello>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Aguardando cliente" value={waiting.length} icon="clock" tone="amber" hint="Propostas enviadas" delay={0} onClick={() => navigate("/propostas")} />
        <StatCard label="Prontas para pedido" value={ready.length} icon="check" tone="pine" hint="Já aprovadas" delay={70} onClick={() => navigate("/propostas")} />
        <StatCard label="Pedidos em andamento" value={running} icon="truck" tone="sky" hint="Sob sua responsabilidade" delay={140} onClick={() => navigate("/pedidos")} />
        <StatCard label="Valor aprovado" value={approvedValue} format={brl} icon="chart" hint="Aprovadas e convertidas" delay={210} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card animate-rise p-6" style={{ animationDelay: "260ms" }}>
          <h2 className="font-display text-[20px] font-semibold">Prontas para virar pedido</h2>
          <p className="mb-4 text-[13.5px] text-ink-3">Converta em um clique; o estoque é atualizado na hora.</p>
          {ready.length === 0 ? (
            <Empty icon="file" title="Nada para converter agora" text="Quando um cliente aprovar uma proposta, ela aparece aqui." />
          ) : (
            <ul className="space-y-3">
              {ready.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-paper px-4 py-3">
                  <button type="button" className="text-left" onClick={() => navigate(`/propostas?id=${p.id}`)}>
                    <div className="text-[14.5px] font-semibold">{p.code} · {company(p.customerId)}</div>
                    <div className="num text-[13px] text-ink-3">{brl(total(p.items, p.discount))}</div>
                  </button>
                  <Button size="sm" icon="arrow" onClick={() => convert(p.id)}>Converter</Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card animate-rise p-6" style={{ animationDelay: "320ms" }}>
          <h2 className="font-display text-[20px] font-semibold">Aguardando resposta</h2>
          <p className="mb-4 text-[13.5px] text-ink-3">Propostas enviadas que ainda não tiveram retorno.</p>
          {waiting.length === 0 ? (
            <Empty icon="clock" title="Sem pendências" text="Todas as propostas enviadas já foram respondidas." />
          ) : (
            <ul className="space-y-3">
              {waiting.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => navigate(`/propostas?id=${p.id}`)} className="flex w-full items-center justify-between gap-3 rounded-xl bg-paper px-4 py-3 text-left hover:bg-paper-2">
                    <span>
                      <span className="block text-[14.5px] font-semibold">{p.code} · {company(p.customerId)}</span>
                      <span className="num block text-[13px] text-ink-3">{brl(total(p.items, p.discount))} · enviada em {dateShort(p.createdAt)}</span>
                    </span>
                    <Badge tone={PROPOSAL_META[p.status].tone}>{PROPOSAL_META[p.status].label}</Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

/* ───────────────────────── Cliente ───────────────────────── */

function CustomerDashboard() {
  const { user, proposals, orders } = useStore();
  const mineP = proposals.filter((p) => p.customerId === user?.customerId && p.status !== "rascunho");
  const toAnswer = mineP.filter((p) => p.status === "enviada");
  const mineO = orders.filter((o) => o.customerId === user?.customerId);
  const active = mineO.filter((o) => o.status === "separacao" || o.status === "enviado");

  const summary =
    toAnswer.length > 0
      ? `${plural(toAnswer.length, "proposta espera", "propostas esperam")} pela sua resposta.`
      : active.length > 0
        ? `${plural(active.length, "pedido está", "pedidos estão")} a caminho de você.`
        : "Está tudo em dia com seus pedidos.";

  return (
    <>
      <Hello name={firstName(user?.name ?? "")} text={summary} />

      <section className="animate-rise" style={{ animationDelay: "80ms" }}>
        <h2 className="mb-3 font-display text-[22px] font-semibold">Propostas para você</h2>
        {toAnswer.length === 0 ? (
          <Empty icon="file" title="Nenhuma proposta pendente" text="Quando seu vendedor enviar um novo orçamento, ele aparece aqui para você aprovar com calma." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {toAnswer.map((p) => (
              <div key={p.id} className="card card-hover p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[13px] font-semibold text-pine-600">{p.code}</div>
                    <div className="num mt-1 font-display text-[26px] font-semibold">{brl(total(p.items, p.discount))}</div>
                    <div className="text-[13px] text-ink-3">{p.items.length} {p.items.length === 1 ? "item" : "itens"} · enviada em {dateShort(p.createdAt)}</div>
                  </div>
                  <Badge tone="amber">Aguardando você</Badge>
                </div>
                <Button className="mt-4 w-full" variant="secondary" icon="arrow" onClick={() => navigate(`/propostas?id=${p.id}`)}>Ver detalhes e responder</Button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8 animate-rise" style={{ animationDelay: "160ms" }}>
        <h2 className="mb-3 font-display text-[22px] font-semibold">Seus pedidos</h2>
        {mineO.length === 0 ? (
          <Empty icon="truck" title="Ainda sem pedidos" text="Aprovando uma proposta, o pedido nasce e você acompanha cada etapa por aqui." />
        ) : (
          <div className="grid gap-4">
            {mineO.slice(0, 3).map((o) => (
              <div key={o.id} className="card p-5">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[15px] font-semibold">{o.code}</span>
                    <span className="num ml-2 text-[13.5px] text-ink-3">{brl(total(o.items))}</span>
                  </div>
                  <Badge tone={ORDER_META[o.status].tone}>{ORDER_META[o.status].label}</Badge>
                </div>
                <OrderTimeline order={o} />
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export function Dashboard() {
  const { user } = useStore();
  if (!user) return null;
  if (user.role === "gerente") return <ManagerDashboard />;
  if (user.role === "vendedor") return <SellerDashboard />;
  return <CustomerDashboard />;
}
