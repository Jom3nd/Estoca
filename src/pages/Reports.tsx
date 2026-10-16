import { useMemo } from "react";
import { useStore } from "../lib/store";
import { brl, dateTime, int, total } from "../lib/format";
import { downloadCsv } from "../lib/csv";
import { BarList, type BarRow } from "../components/Charts";
import { Button, PageHeader, PROPOSAL_META, StatCard, useToast } from "../components/ui";
import type { ProposalStatus } from "../lib/types";

export function Reports() {
  const { products, orders, proposals, movements, customers } = useStore();
  const toast = useToast();

  const live = orders.filter((o) => o.status !== "cancelado");
  const delivered = orders.filter((o) => o.status === "entregue");
  const deliveredValue = delivered.reduce((s, o) => s + total(o.items), 0);
  const ticket = live.length ? live.reduce((s, o) => s + total(o.items), 0) / live.length : 0;
  const decided = proposals.filter((p) => ["aprovada", "convertida", "recusada"].includes(p.status));
  const approved = decided.filter((p) => p.status !== "recusada").length;
  const rate = decided.length ? (approved / decided.length) * 100 : 0;

  const byCategory = useMemo<BarRow[]>(() => {
    const map = new Map<string, number>();
    for (const p of products) map.set(p.category, (map.get(p.category) ?? 0) + p.price * p.stock);
    return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value, display: brl(value) }));
  }, [products]);

  const topOut = useMemo<BarRow[]>(() => {
    const since = Date.now() - 30 * 86_400_000;
    const map = new Map<string, number>();
    for (const m of movements) if (m.type === "saida" && new Date(m.at).getTime() >= since) map.set(m.productId, (map.get(m.productId) ?? 0) + m.qty);
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([id, value]) => {
        const p = products.find((x) => x.id === id);
        return { label: p?.name ?? "Produto removido", value, display: int(value), hint: p?.unit };
      });
  }, [movements, products]);

  const funnel = useMemo<BarRow[]>(() => {
    const order: ProposalStatus[] = ["rascunho", "enviada", "aprovada", "convertida", "recusada"];
    return order.map((s) => {
      const n = proposals.filter((p) => p.status === s).length;
      return { label: PROPOSAL_META[s].label, value: n, display: String(n) };
    });
  }, [proposals]);

  const exportStock = () => {
    downloadCsv("estoque.csv", [
      ["Código", "Produto", "Categoria", "Unidade", "Preço", "Saldo", "Mínimo", "Valor em estoque"],
      ...products.map((p) => [p.sku, p.name, p.category, p.unit, p.price.toFixed(2).replace(".", ","), p.stock, p.min, (p.price * p.stock).toFixed(2).replace(".", ",")]),
    ]);
    toast("ok", "Relatório de estoque baixado. Abre direto no Excel.");
  };

  const exportOrders = () => {
    downloadCsv("pedidos.csv", [
      ["Pedido", "Cliente", "Status", "Criado em", "Total"],
      ...orders.map((o) => [o.code, customers.find((c) => c.id === o.customerId)?.company ?? "", o.status, dateTime(o.createdAt), total(o.items).toFixed(2).replace(".", ",")]),
    ]);
    toast("ok", "Relatório de pedidos baixado.");
  };

  const exportMoves = () => {
    downloadCsv("movimentacoes.csv", [
      ["Data", "Produto", "Tipo", "Quantidade", "Observação", "Responsável"],
      ...movements.map((m) => [dateTime(m.at), products.find((p) => p.id === m.productId)?.name ?? "", m.type === "entrada" ? "Entrada" : "Saída", m.qty, m.note, m.by]),
    ]);
    toast("ok", "Histórico de movimentações baixado.");
  };

  return (
    <>
      <PageHeader
        title="Relatórios"
        subtitle="Os números que ajudam a decidir com segurança. Exporte quando precisar compartilhar."
        actions={
          <>
            <Button variant="secondary" icon="download" onClick={exportStock}>Estoque</Button>
            <Button variant="secondary" icon="download" onClick={exportOrders}>Pedidos</Button>
            <Button variant="secondary" icon="download" onClick={exportMoves}>Movimentações</Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Entregue até agora" value={deliveredValue} format={brl} icon="truck" hint={`${delivered.length} ${delivered.length === 1 ? "pedido concluído" : "pedidos concluídos"}`} delay={0} />
        <StatCard label="Ticket médio" value={ticket} format={brl} icon="chart" tone="sky" hint="Por pedido ativo" delay={70} />
        <StatCard label="Taxa de aprovação" value={rate} format={(n) => `${Math.round(n)}%`} icon="check" tone="amber" hint="Das propostas respondidas" delay={140} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card animate-rise p-6" style={{ animationDelay: "200ms" }}>
          <h2 className="font-display text-[20px] font-semibold">Valor em estoque por categoria</h2>
          <p className="mb-5 text-[13.5px] text-ink-3">Onde seu capital está parado hoje.</p>
          <BarList rows={byCategory} />
        </section>
        <section className="card animate-rise p-6" style={{ animationDelay: "260ms" }}>
          <h2 className="font-display text-[20px] font-semibold">Mais saem do estoque</h2>
          <p className="mb-5 text-[13.5px] text-ink-3">Unidades vendidas nos últimos 30 dias.</p>
          <BarList rows={topOut} color="bg-amber-400" />
        </section>
        <section className="card animate-rise p-6 lg:col-span-2" style={{ animationDelay: "320ms" }}>
          <h2 className="font-display text-[20px] font-semibold">Funil de propostas</h2>
          <p className="mb-5 text-[13.5px] text-ink-3">Como seus orçamentos se distribuem entre as etapas.</p>
          <BarList rows={funnel} color="bg-sky-500" />
        </section>
      </div>
    </>
  );
}
