import { useEffect, useState, type FormEvent } from "react";
import { useStore } from "../lib/store";
import { useRoute } from "../lib/router";
import { dateTime } from "../lib/format";
import { Button, Empty, Field, Icon, PageHeader, cx, useToast } from "../components/ui";
import type { MovementType } from "../lib/types";

export function Stock() {
  const { products, movements, moveStock } = useStore();
  const toast = useToast();
  const route = useRoute();
  const [productId, setProductId] = useState(route.query.get("p") ?? products[0]?.id ?? "");
  const [type, setType] = useState<MovementType>("entrada");
  const [qty, setQty] = useState(10);
  const [note, setNote] = useState("");
  const [filter, setFilter] = useState("todos");
  const [error, setError] = useState("");

  useEffect(() => {
    const p = route.query.get("p");
    if (p) {
      setProductId(p);
      setType("entrada");
    }
  }, [route.query]);

  const product = products.find((p) => p.id === productId);
  const after = product ? (type === "entrada" ? product.stock + qty : product.stock - qty) : 0;
  const invalid = !product || !Number.isInteger(qty) || qty <= 0 || after < 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    const r = moveStock(productId, type, qty, note);
    if (!r.ok) return setError(r.error);
    const name = product?.name ?? "Produto";
    toast("ok", `${type === "entrada" ? "Entrada" : "Saída"} registrada. ${name} agora tem ${after} ${product?.unit ?? ""}.`);
    setNote("");
  };

  const history = movements.filter((m) => filter === "todos" || m.productId === filter).slice(0, 40);
  const nameOf = (id: string) => products.find((p) => p.id === id)?.name ?? "Produto removido";
  const unitOf = (id: string) => products.find((p) => p.id === id)?.unit ?? "";

  return (
    <>
      <PageHeader title="Estoque" subtitle="Registre entradas e saídas. O saldo é atualizado na hora e cada movimento fica guardado no histórico." />

      <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
        <form onSubmit={submit} className="card h-fit animate-rise p-6" noValidate>
          <h2 className="font-display text-[20px] font-semibold">Nova movimentação</h2>

          <div className="mt-5 space-y-4">
            <Field label="Produto">
              <select className="input" value={productId} onChange={(e) => { setProductId(e.target.value); setError(""); }}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </Field>

            <div role="radiogroup" aria-label="Tipo de movimentação" className="grid grid-cols-2 gap-1.5 rounded-2xl bg-paper-2 p-1.5">
              {(["entrada", "saida"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={type === t}
                  onClick={() => { setType(t); setError(""); }}
                  className={cx(
                    "flex items-center justify-center gap-2 rounded-xl py-2.5 text-[14px] font-semibold",
                    type === t ? (t === "entrada" ? "bg-white text-pine-700 shadow-soft" : "bg-white text-amber-700 shadow-soft") : "text-ink-3 hover:text-ink",
                  )}
                >
                  <Icon name={t === "entrada" ? "up" : "down"} className="h-4 w-4" />
                  {t === "entrada" ? "Entrada" : "Saída"}
                </button>
              ))}
            </div>

            <Field label="Quantidade">
              <div className="flex items-center gap-2">
                <button type="button" aria-label="Diminuir" onClick={() => setQty((q) => Math.max(1, q - 1))} className="rounded-xl border border-paper-3 bg-white p-3 text-ink-2 hover:border-ink-4">
                  <Icon name="minus" className="h-4 w-4" />
                </button>
                <input className="input num text-center text-[18px] font-semibold" type="number" min={1} value={Number.isFinite(qty) ? qty : ""} onChange={(e) => setQty(Math.floor(Number(e.target.value)))} />
                <button type="button" aria-label="Aumentar" onClick={() => setQty((q) => q + 1)} className="rounded-xl border border-paper-3 bg-white p-3 text-ink-2 hover:border-ink-4">
                  <Icon name="plus" className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2 flex gap-2">
                {[5, 10, 50, 100].map((n) => (
                  <button key={n} type="button" onClick={() => setQty((q) => (Number.isFinite(q) ? q : 0) + n)} className="rounded-full bg-paper-2 px-3 py-1 text-[12.5px] font-semibold text-ink-2 hover:bg-pine-100 hover:text-pine-800">
                    +{n}
                  </button>
                ))}
              </div>
            </Field>

            <Field label="Observação (opcional)">
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={type === "entrada" ? "Ex.: compra do fornecedor" : "Ex.: venda balcão"} />
            </Field>

            {product && (
              <div className={cx("flex items-center justify-between rounded-2xl px-4 py-3.5 text-[14px]", after < 0 ? "bg-clay-50" : "bg-pine-50")}>
                <span className="text-ink-2">Saldo de <strong>{product.stock}</strong> {product.unit} passa para</span>
                <span className={cx("num font-display text-[24px] font-semibold", after < 0 ? "text-clay-600" : "text-pine-700")}>
                  {Number.isFinite(after) ? after : "—"}
                </span>
              </div>
            )}

            {after < 0 && product && <p className="text-[13px] font-medium text-clay-600" role="alert">A saída é maior que o saldo disponível.</p>}
            {error && (
              <div className="flex items-start gap-2.5 rounded-xl bg-clay-50 px-3.5 py-3 text-[13.5px] font-medium text-clay-600" role="alert">
                <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            <Button type="submit" className="w-full py-3" disabled={invalid} icon="check">
              Registrar {type === "entrada" ? "entrada" : "saída"}
            </Button>
          </div>
        </form>

        <section className="card animate-rise p-6" style={{ animationDelay: "80ms" }}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-[20px] font-semibold">Histórico</h2>
            <select className="input !w-auto max-w-[230px]" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtrar histórico por produto">
              <option value="todos">Todos os produtos</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          {history.length === 0 ? (
            <Empty icon="clock" title="Sem movimentações" text="As entradas e saídas registradas aparecem aqui." />
          ) : (
            <ul className="divide-y divide-paper-3/70">
              {history.map((m) => (
                <li key={m.id} className="flex items-center gap-3.5 py-3">
                  <span className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", m.type === "entrada" ? "bg-pine-50 text-pine-600" : "bg-amber-50 text-amber-600")}>
                    <Icon name={m.type === "entrada" ? "up" : "down"} className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14.5px] font-semibold">{nameOf(m.productId)}</div>
                    <div className="truncate text-[12.5px] text-ink-3">{m.note} · {m.by}</div>
                  </div>
                  <div className="text-right">
                    <div className={cx("num text-[15px] font-semibold", m.type === "entrada" ? "text-pine-700" : "text-amber-700")}>
                      {m.type === "entrada" ? "+" : "−"}{m.qty} {unitOf(m.productId)}
                    </div>
                    <div className="text-[12px] text-ink-4">{dateTime(m.at)}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
