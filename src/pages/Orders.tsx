import { useState } from "react";
import { useStore } from "../lib/store";
import { brl, dateShort, total } from "../lib/format";
import type { Order, OrderStatus } from "../lib/types";
import { OrderTimeline } from "../components/OrderTimeline";
import { Badge, Button, ConfirmModal, Empty, ORDER_META, PageHeader, cx, useToast } from "../components/ui";

type Tab = "todos" | OrderStatus;
const TABS: Tab[] = ["todos", "separacao", "enviado", "entregue", "cancelado"];
const NEXT_LABEL: Partial<Record<OrderStatus, string>> = {
  separacao: "Saiu para entrega",
  enviado: "Confirmar entrega",
};

export function Orders() {
  const { user, orders, customers, products, advanceOrder, cancelOrder } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("todos");
  const [cancelling, setCancelling] = useState<Order | null>(null);

  if (!user) return null;
  const staff = user.role !== "cliente";

  const visible = orders.filter((o) => {
    if (user.role === "cliente") return o.customerId === user.customerId;
    if (user.role === "vendedor") return o.sellerId === user.id;
    return true;
  });
  const list = visible.filter((o) => tab === "todos" || o.status === tab);

  const summary = (o: Order) =>
    o.items
      .slice(0, 3)
      .map((i) => {
        const p = products.find((x) => x.id === i.productId);
        return `${i.qty} ${p?.unit ?? ""} ${p?.name ?? "produto"}`;
      })
      .join(" · ") + (o.items.length > 3 ? ` · +${o.items.length - 3}` : "");

  const advance = (o: Order) => {
    const r = advanceOrder(o.id);
    if (r.ok) toast("ok", o.status === "separacao" ? `${o.code} saiu para entrega. O cliente foi avisado.` : `${o.code} entregue. Pedido concluído!`);
    else toast("warn", r.error);
  };

  const cancel = (o: Order) => {
    const r = cancelOrder(o.id);
    if (r.ok) toast("ok", `${o.code} cancelado. O estoque voltou ao saldo.`);
    else toast("warn", r.error);
  };

  return (
    <>
      <PageHeader
        title={staff ? "Pedidos" : "Meus pedidos"}
        subtitle={staff ? "Acompanhe cada pedido da separação até a entrega." : "Veja em que etapa está cada compra sua, sem precisar perguntar."}
      />

      <div className="scroll-thin -mx-1 mb-6 flex gap-2 overflow-x-auto px-1 pb-1">
        {TABS.map((t) => {
          const n = visible.filter((o) => t === "todos" || o.status === t).length;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              aria-pressed={tab === t}
              className={cx("flex shrink-0 items-center gap-2 rounded-full px-4 py-1.5 text-[13.5px] font-semibold", tab === t ? "bg-pine-700 text-white" : "bg-white text-ink-2 ring-1 ring-paper-3 hover:ring-ink-4")}
            >
              {t === "todos" ? "Todos" : ORDER_META[t].label}
              <span className={cx("num rounded-full px-1.5 text-[12px]", tab === t ? "bg-white/20" : "bg-paper-2 text-ink-3")}>{n}</span>
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <Empty icon="truck" title="Nenhum pedido nesta lista" text={staff ? "Converta uma proposta aprovada para criar o primeiro pedido." : "Quando você aprovar uma proposta, o pedido aparece aqui."} />
      ) : (
        <div className="grid gap-4">
          {list.map((o, i) => {
            const c = customers.find((x) => x.id === o.customerId);
            const next = NEXT_LABEL[o.status];
            return (
              <article key={o.id} className="card animate-rise p-5 sm:p-6" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-[16px] font-semibold">{o.code}</h3>
                      <Badge tone={ORDER_META[o.status].tone}>{ORDER_META[o.status].label}</Badge>
                    </div>
                    <p className="mt-1 text-[13.5px] text-ink-3">{staff ? `${c?.company ?? "Cliente"} · ` : ""}pedido em {dateShort(o.createdAt)}</p>
                    <p className="mt-1 max-w-xl truncate text-[13.5px] text-ink-2">{summary(o)}</p>
                  </div>
                  <div className="num font-display text-[24px] font-semibold">{brl(total(o.items))}</div>
                </div>

                <div className="mt-6">
                  <OrderTimeline order={o} />
                </div>

                {staff && (next || o.status === "separacao") && (
                  <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-paper-3/70 pt-4">
                    {o.status === "separacao" && <Button variant="ghost" onClick={() => setCancelling(o)}>Cancelar pedido</Button>}
                    {next && <Button icon="arrow" onClick={() => advance(o)}>{next}</Button>}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={cancelling !== null}
        title="Cancelar este pedido?"
        text={`${cancelling?.code ?? "O pedido"} será cancelado, os produtos voltam ao estoque e a proposta fica aprovada para uma nova conversão. O cliente é avisado.`}
        confirmLabel="Cancelar pedido"
        danger
        onConfirm={() => cancelling && cancel(cancelling)}
        onClose={() => setCancelling(null)}
      />
    </>
  );
}
