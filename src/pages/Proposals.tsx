import { useEffect, useMemo, useState } from "react";
import { useStore } from "../lib/store";
import { navigate, useRoute } from "../lib/router";
import { brl, dateShort, subtotal, total } from "../lib/format";
import type { Item, ProposalStatus } from "../lib/types";
import {
  Badge,
  Button,
  ConfirmModal,
  Empty,
  Field,
  Icon,
  Modal,
  PageHeader,
  PROPOSAL_META,
  cx,
  useToast,
} from "../components/ui";

/* ───────────────────────── Detalhe ───────────────────────── */

function ProposalDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { user, proposals, customers, products, users, sendProposal, decideProposal, convertProposal } = useStore();
  const toast = useToast();
  const [declining, setDeclining] = useState(false);
  const p = proposals.find((x) => x.id === id);
  if (!p || !user) return null;

  const staff = user.role !== "cliente";
  const customer = customers.find((c) => c.id === p.customerId);
  const seller = users.find((u) => u.id === p.sellerId);
  const meta = PROPOSAL_META[p.status];
  const sub = subtotal(p.items);
  const discountValue = sub * (p.discount / 100);

  const run = (res: ReturnType<typeof sendProposal>, okText: string) => {
    if (res.ok) {
      toast("ok", okText);
      onClose();
    } else {
      toast("warn", res.error);
    }
  };

  return (
    <>
      <Modal
        open
        wide
        onClose={onClose}
        title={`Proposta ${p.code}`}
        subtitle={`${customer?.company ?? "Cliente"} · criada em ${dateShort(p.createdAt)}${seller ? ` por ${seller.name}` : ""}`}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>Fechar</Button>
            {staff && p.status === "rascunho" && (
              <Button icon="send" onClick={() => run(sendProposal(p.id), "Proposta enviada. O cliente já foi avisado.")}>Enviar ao cliente</Button>
            )}
            {staff && p.status === "aprovada" && (
              <Button icon="arrow" onClick={() => run(convertProposal(p.id), "Pedido criado e estoque atualizado.")}>Converter em pedido</Button>
            )}
            {!staff && p.status === "enviada" && (
              <>
                <Button variant="secondary" onClick={() => setDeclining(true)}>Recusar</Button>
                <Button icon="check" onClick={() => run(decideProposal(p.id, true), "Proposta aprovada. Obrigado! Já avisamos o vendedor.")}>Aprovar proposta</Button>
              </>
            )}
          </>
        }
      >
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge tone={meta.tone}>{meta.label}</Badge>
          {customer && <span className="text-[13.5px] text-ink-3">{customer.name} · {customer.email}</span>}
        </div>

        <div className="overflow-hidden rounded-2xl border border-paper-3">
          <table className="w-full text-left text-[14px]">
            <thead className="bg-paper-2 text-[12px] uppercase tracking-wide text-ink-3">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Item</th>
                <th className="px-3 py-2.5 text-right font-semibold">Qtd.</th>
                <th className="hidden px-3 py-2.5 text-right font-semibold sm:table-cell">Unitário</th>
                <th className="px-4 py-2.5 text-right font-semibold">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-3/70">
              {p.items.map((it) => {
                const prod = products.find((x) => x.id === it.productId);
                const short = staff && prod && (p.status === "enviada" || p.status === "aprovada") && prod.stock < it.qty;
                return (
                  <tr key={it.productId}>
                    <td className="px-4 py-3">
                      <div className="font-medium">{prod?.name ?? "Produto removido"}</div>
                      {short && prod && (
                        <div className="mt-1 flex items-center gap-1.5 text-[12.5px] font-medium text-amber-700">
                          <Icon name="alert" className="h-3.5 w-3.5" />
                          Estoque atual: {prod.stock} {prod.unit}
                        </div>
                      )}
                    </td>
                    <td className="num px-3 py-3 text-right">{it.qty} {prod?.unit}</td>
                    <td className="num hidden px-3 py-3 text-right text-ink-3 sm:table-cell">{brl(it.price)}</td>
                    <td className="num px-4 py-3 text-right font-semibold">{brl(it.qty * it.price)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <dl className="num ml-auto mt-4 max-w-xs space-y-1.5 text-[14px]">
          <div className="flex justify-between text-ink-3"><dt>Subtotal</dt><dd>{brl(sub)}</dd></div>
          {p.discount > 0 && <div className="flex justify-between text-pine-700"><dt>Desconto ({p.discount}%)</dt><dd>− {brl(discountValue)}</dd></div>}
          <div className="flex justify-between border-t border-paper-3 pt-2 font-display text-[22px] font-semibold"><dt>Total</dt><dd>{brl(total(p.items, p.discount))}</dd></div>
        </dl>

        {p.note && (
          <div className="mt-5 rounded-2xl bg-paper px-4 py-3.5 text-[14px] leading-relaxed text-ink-2">
            <span className="mb-1 block text-[12px] font-semibold uppercase tracking-wide text-ink-3">Observações</span>
            {p.note}
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={declining}
        title="Recusar esta proposta?"
        text="Tudo bem! Avisamos o vendedor, que pode preparar uma nova condição para você."
        confirmLabel="Recusar proposta"
        danger
        onConfirm={() => run(decideProposal(p.id, false), "Proposta recusada. O vendedor foi avisado.")}
        onClose={() => setDeclining(false)}
      />
    </>
  );
}

/* ───────────────────────── Nova proposta ───────────────────────── */

function NewProposalModal({ initialCustomerId, onClose }: { initialCustomerId?: string; onClose: () => void }) {
  const { customers, products, createProposal } = useStore();
  const toast = useToast();
  const [customerId, setCustomerId] = useState(initialCustomerId ?? "");
  const [lines, setLines] = useState<Item[]>([]);
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [qty, setQty] = useState(1);
  const [discount, setDiscount] = useState("0");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const d = Number(discount);
  const sum = total(lines, Number.isFinite(d) ? d : 0);

  const addLine = () => {
    const prod = products.find((p) => p.id === productId);
    if (!prod || !Number.isInteger(qty) || qty <= 0) return setError("Escolha um produto e uma quantidade maior que zero.");
    setError("");
    setLines((cur) => {
      const found = cur.find((l) => l.productId === productId);
      if (found) return cur.map((l) => (l.productId === productId ? { ...l, qty: l.qty + qty } : l));
      return [...cur, { productId, qty, price: prod.price }];
    });
    setQty(1);
  };

  const setLineQty = (pid: string, q: number) =>
    setLines((cur) => cur.map((l) => (l.productId === pid ? { ...l, qty: Math.max(1, q) } : l)));

  const submit = (send: boolean) => {
    const r = createProposal({ customerId, items: lines, discount: d, note, send });
    if (!r.ok) return setError(r.error);
    toast("ok", send ? "Proposta enviada. O cliente já foi avisado." : "Rascunho salvo. Você pode enviar quando quiser.");
    onClose();
  };

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title="Nova proposta"
      subtitle="Monte o orçamento com calma; você revê tudo antes de enviar."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="secondary" onClick={() => submit(false)}>Salvar rascunho</Button>
          <Button icon="send" onClick={() => submit(true)}>Enviar ao cliente</Button>
        </>
      }
    >
      <div className="space-y-5">
        <Field label="Cliente">
          <select className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            <option value="">Selecione o cliente…</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.company} · {c.name}</option>)}
          </select>
        </Field>

        <div className="rounded-2xl bg-paper p-4">
          <span className="label">Adicionar produto</span>
          <div className="flex flex-wrap gap-2">
            <select className="input min-w-[200px] flex-1" value={productId} onChange={(e) => setProductId(e.target.value)} aria-label="Produto">
              {products.map((p) => <option key={p.id} value={p.id}>{p.name} · {brl(p.price)}</option>)}
            </select>
            <input className="input num !w-24" type="number" min={1} value={Number.isFinite(qty) ? qty : ""} onChange={(e) => setQty(Math.floor(Number(e.target.value)))} aria-label="Quantidade" />
            <Button variant="secondary" icon="plus" onClick={addLine}>Adicionar</Button>
          </div>
        </div>

        {lines.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-paper-3 px-4 py-6 text-center text-[14px] text-ink-3">Os itens da proposta aparecem aqui.</p>
        ) : (
          <ul className="divide-y divide-paper-3/70 rounded-2xl border border-paper-3">
            {lines.map((l) => {
              const prod = products.find((p) => p.id === l.productId);
              const short = prod ? prod.stock < l.qty : false;
              return (
                <li key={l.productId} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14.5px] font-semibold">{prod?.name}</div>
                    <div className={cx("num text-[12.5px]", short ? "font-medium text-amber-700" : "text-ink-3")}>
                      {short ? `Estoque atual: ${prod?.stock} ${prod?.unit}. Dá para enviar, mas reponha antes do pedido.` : `${brl(l.price)} / ${prod?.unit}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button type="button" aria-label="Diminuir" onClick={() => setLineQty(l.productId, l.qty - 1)} className="rounded-lg border border-paper-3 p-1.5 hover:border-ink-4"><Icon name="minus" className="h-3.5 w-3.5" /></button>
                    <span className="num w-10 text-center text-[14.5px] font-semibold">{l.qty}</span>
                    <button type="button" aria-label="Aumentar" onClick={() => setLineQty(l.productId, l.qty + 1)} className="rounded-lg border border-paper-3 p-1.5 hover:border-ink-4"><Icon name="plus" className="h-3.5 w-3.5" /></button>
                  </div>
                  <div className="num w-28 text-right text-[14.5px] font-semibold">{brl(l.qty * l.price)}</div>
                  <button type="button" aria-label="Remover item" onClick={() => setLines((cur) => cur.filter((x) => x.productId !== l.productId))} className="rounded-lg p-1.5 text-ink-3 hover:bg-clay-50 hover:text-clay-600"><Icon name="trash" className="h-4 w-4" /></button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
          <Field label="Desconto (%)" hint="Até 30%">
            <input className="input num" type="number" min={0} max={30} value={discount} onChange={(e) => setDiscount(e.target.value)} />
          </Field>
          <Field label="Observações para o cliente">
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Prazo de entrega, condições de pagamento…" />
          </Field>
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-pine-50 px-5 py-4">
          <span className="text-[14px] font-semibold text-pine-800">Total da proposta</span>
          <span className="num font-display text-[28px] font-semibold text-pine-800">{brl(sum)}</span>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl bg-clay-50 px-3.5 py-3 text-[13.5px] font-medium text-clay-600" role="alert">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}
      </div>
    </Modal>
  );
}

/* ───────────────────────── Lista ───────────────────────── */

type Tab = "todas" | ProposalStatus;

export function Proposals() {
  const { user, proposals, customers } = useStore();
  const route = useRoute();
  const [tab, setTab] = useState<Tab>("todas");
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState<{ customerId?: string } | null>(null);

  const staff = user?.role !== "cliente";

  useEffect(() => {
    const id = route.query.get("id");
    if (id) {
      setOpenId(id);
      navigate("/propostas");
    } else if (staff && route.query.get("new") === "1") {
      setCreating({ customerId: route.query.get("c") ?? undefined });
      navigate("/propostas");
    }
  }, [route.query, staff]);

  const visible = useMemo(() => {
    if (!user) return [];
    if (user.role === "cliente") return proposals.filter((p) => p.customerId === user.customerId && p.status !== "rascunho");
    if (user.role === "vendedor") return proposals.filter((p) => p.sellerId === user.id);
    return proposals;
  }, [proposals, user]);

  const tabs: Tab[] = staff ? ["todas", "rascunho", "enviada", "aprovada", "recusada", "convertida"] : ["todas", "enviada", "aprovada", "recusada", "convertida"];
  const label = (t: Tab) => (t === "todas" ? "Todas" : t === "enviada" ? "Aguardando" : PROPOSAL_META[t].label);
  const list = visible.filter((p) => tab === "todas" || p.status === tab);

  return (
    <>
      <PageHeader
        title={staff ? "Propostas" : "Minhas propostas"}
        subtitle={staff ? "Do rascunho à aprovação: acompanhe cada orçamento e transforme os aprovados em pedido." : "Revise com calma, aprove ou recuse. Seu vendedor é avisado na hora."}
        actions={staff && <Button icon="plus" onClick={() => setCreating({})}>Nova proposta</Button>}
      />

      <div className="scroll-thin -mx-1 mb-6 flex gap-2 overflow-x-auto px-1 pb-1">
        {tabs.map((t) => {
          const n = visible.filter((p) => t === "todas" || p.status === t).length;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              aria-pressed={tab === t}
              className={cx("flex shrink-0 items-center gap-2 rounded-full px-4 py-1.5 text-[13.5px] font-semibold", tab === t ? "bg-pine-700 text-white" : "bg-white text-ink-2 ring-1 ring-paper-3 hover:ring-ink-4")}
            >
              {label(t)}
              <span className={cx("num rounded-full px-1.5 text-[12px]", tab === t ? "bg-white/20" : "bg-paper-2 text-ink-3")}>{n}</span>
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <Empty
          icon="file"
          title="Nenhuma proposta aqui"
          text={staff ? "Crie uma proposta para um cliente e acompanhe o andamento por aqui." : "Quando seu vendedor enviar um orçamento, ele aparece nesta lista."}
          action={staff ? <Button icon="plus" onClick={() => setCreating({})}>Nova proposta</Button> : undefined}
        />
      ) : (
        <div className="grid gap-3">
          {list.map((p, i) => {
            const c = customers.find((x) => x.id === p.customerId);
            const meta = PROPOSAL_META[p.status];
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setOpenId(p.id)}
                className="card card-hover flex animate-rise flex-wrap items-center justify-between gap-3 p-5 text-left"
                style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[13px] font-semibold text-pine-600">{p.code}</span>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </div>
                  <div className="mt-1 truncate text-[16px] font-semibold">{staff ? c?.company ?? "Cliente" : `${p.items.length} ${p.items.length === 1 ? "item" : "itens"}`}</div>
                  <div className="text-[13px] text-ink-3">{p.items.length} {p.items.length === 1 ? "item" : "itens"} · {dateShort(p.createdAt)}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="num font-display text-[22px] font-semibold">{brl(total(p.items, p.discount))}</span>
                  <Icon name="arrow" className="h-5 w-5 text-ink-4" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {openId && <ProposalDetail id={openId} onClose={() => setOpenId(null)} />}
      {creating && <NewProposalModal initialCustomerId={creating.customerId} onClose={() => setCreating(null)} />}
    </>
  );
}
