import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useStore } from "../lib/store";
import { navigate, useRoute } from "../lib/router";
import { brl } from "../lib/format";
import type { Product } from "../lib/types";
import { Badge, Button, ConfirmModal, Empty, Field, Icon, Modal, PageHeader, cx, useToast } from "../components/ui";

function stockState(p: Product): { label: string; tone: "pine" | "amber" | "clay"; bar: string } {
  if (p.stock === 0) return { label: "Esgotado", tone: "clay", bar: "bg-clay-500" };
  if (p.stock <= p.min) return { label: "Hora de repor", tone: "amber", bar: "bg-amber-400" };
  return { label: "Em estoque", tone: "pine", bar: "bg-pine-500" };
}

function ProductModal({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const { saveProduct, products } = useStore();
  const toast = useToast();
  const [name, setName] = useState(product?.name ?? "");
  const [sku, setSku] = useState(product?.sku ?? "");
  const [category, setCategory] = useState(product?.category ?? "");
  const [unit, setUnit] = useState(product?.unit ?? "un");
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [stock, setStock] = useState(product ? String(product.stock) : "0");
  const [min, setMin] = useState(product ? String(product.min) : "10");
  const [error, setError] = useState("");

  const categories = useMemo(() => [...new Set(products.map((p) => p.category))].sort(), [products]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = saveProduct({
      id: product?.id,
      name,
      sku,
      category,
      unit,
      price: Number(price.replace(",", ".")),
      stock: Number(stock),
      min: Number(min),
    });
    if (!r.ok) return setError(r.error);
    toast("ok", product ? "Produto atualizado." : "Produto cadastrado. Já está disponível para propostas.");
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={product ? "Editar produto" : "Novo produto"}
      subtitle={product ? "O saldo muda apenas por movimentações de estoque." : "Preencha o essencial; dá para ajustar depois."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="product-form">{product ? "Salvar alterações" : "Cadastrar produto"}</Button>
        </>
      }
    >
      <form id="product-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <div className="sm:col-span-2">
          <Field label="Nome do produto">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Cimento CP-II 50 kg" autoFocus />
          </Field>
        </div>
        <Field label="Código (SKU)">
          <input className="input font-mono uppercase" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="CIM-050" />
        </Field>
        <Field label="Categoria">
          <input className="input" list="cats" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Cimentos" />
          <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label="Preço (R$)">
          <input className="input num" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0,00" />
        </Field>
        <Field label="Unidade">
          <input className="input" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="un, sc, cx…" />
        </Field>
        {!product && (
          <Field label="Estoque inicial" hint="Vira uma entrada no histórico.">
            <input className="input num" type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} />
          </Field>
        )}
        <Field label="Estoque mínimo" hint="Abaixo disso, avisamos sua equipe.">
          <input className="input num" type="number" min={0} value={min} onChange={(e) => setMin(e.target.value)} />
        </Field>
        {error && (
          <div className="flex items-start gap-2.5 rounded-xl bg-clay-50 px-3.5 py-3 text-[13.5px] font-medium text-clay-600 sm:col-span-2" role="alert">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}
      </form>
    </Modal>
  );
}

export function Products({ readOnly = false }: { readOnly?: boolean }) {
  const { products, deleteProduct } = useStore();
  const toast = useToast();
  const route = useRoute();
  const [query, setQuery] = useState(route.query.get("q") ?? "");
  const [cat, setCat] = useState("Todas");
  const [onlyLow, setOnlyLow] = useState(false);
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);

  useEffect(() => {
    setQuery(route.query.get("q") ?? "");
    if (!readOnly && route.query.get("new") === "1") {
      setEditing("new");
      navigate("/produtos");
    }
  }, [route.query, readOnly]);

  const categories = useMemo(() => ["Todas", ...[...new Set(products.map((p) => p.category))].sort()], [products]);
  const lowCount = products.filter((p) => p.stock <= p.min).length;

  const list = useMemo(() => {
    const t = query.trim().toLowerCase();
    return products.filter(
      (p) =>
        (cat === "Todas" || p.category === cat) &&
        (!onlyLow || p.stock <= p.min) &&
        (!t || p.name.toLowerCase().includes(t) || p.sku.toLowerCase().includes(t)),
    );
  }, [products, query, cat, onlyLow]);

  const remove = (p: Product) => {
    const r = deleteProduct(p.id);
    if (r.ok) toast("ok", `${p.name} foi removido do catálogo.`);
    else toast("warn", r.error);
  };

  return (
    <>
      <PageHeader
        title={readOnly ? "Disponibilidade" : "Produtos"}
        subtitle={readOnly ? "Consulte o saldo em tempo real antes de prometer prazo ao cliente." : "Seu catálogo e o saldo de cada item, sempre atualizados."}
        actions={!readOnly && <Button icon="plus" onClick={() => setEditing("new")}>Novo produto</Button>}
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-4" />
          <input className="input pl-10" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nome ou código" aria-label="Buscar produtos" />
        </div>
        <button
          type="button"
          onClick={() => setOnlyLow((v) => !v)}
          aria-pressed={onlyLow}
          className={cx("flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-[13.5px] font-semibold", onlyLow ? "border-amber-300 bg-amber-50 text-amber-700" : "border-paper-3 bg-white text-ink-2 hover:border-ink-4")}
        >
          <Icon name="alert" className="h-4 w-4" />
          Só o que pede reposição ({lowCount})
        </button>
      </div>

      <div className="scroll-thin -mx-1 mb-6 flex gap-2 overflow-x-auto px-1 pb-1">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            aria-pressed={cat === c}
            className={cx("shrink-0 rounded-full px-4 py-1.5 text-[13.5px] font-semibold", cat === c ? "bg-pine-700 text-white" : "bg-white text-ink-2 ring-1 ring-paper-3 hover:ring-ink-4")}
          >
            {c}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <Empty
          icon="box"
          title="Nenhum produto por aqui"
          text={query || cat !== "Todas" || onlyLow ? "Tente ajustar a busca ou os filtros." : "Cadastre o primeiro produto para começar."}
          action={(query || cat !== "Todas" || onlyLow) ? <Button variant="secondary" onClick={() => { setQuery(""); setCat("Todas"); setOnlyLow(false); }}>Limpar filtros</Button> : undefined}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p, i) => {
            const st = stockState(p);
            return (
              <article key={p.id} className="card card-hover flex animate-rise flex-col p-5" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                <div className="flex items-start justify-between gap-2">
                  <Badge>{p.category}</Badge>
                  <Badge tone={st.tone}>{st.label}</Badge>
                </div>
                <h3 className="mt-3 text-[16px] font-semibold leading-snug">{p.name}</h3>
                <p className="mt-0.5 font-mono text-[12px] text-ink-4">{p.sku}</p>
                <div className="num mt-3 font-display text-[24px] font-semibold">
                  {brl(p.price)}<span className="ml-1 font-sans text-[13px] font-medium text-ink-3">/ {p.unit}</span>
                </div>
                <div className="mt-4">
                  <div className="mb-1.5 flex justify-between text-[13px]">
                    <span className="num font-semibold">{p.stock} {p.unit} em estoque</span>
                    <span className="num text-ink-3">mín. {p.min}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-paper-2">
                    <div className={cx("h-full rounded-full transition-[width] duration-700", st.bar)} style={{ width: `${Math.min(100, (p.stock / Math.max(1, p.min * 3)) * 100)}%` }} />
                  </div>
                </div>
                {!readOnly && (
                  <div className="mt-5 flex items-center gap-2 border-t border-paper-3/70 pt-4">
                    <Button size="sm" variant="secondary" icon="sliders" className="flex-1" onClick={() => navigate(`/estoque?p=${p.id}`)}>Movimentar</Button>
                    <button type="button" aria-label={`Editar ${p.name}`} onClick={() => setEditing(p)} className="rounded-lg p-2 text-ink-3 hover:bg-paper-2 hover:text-ink">
                      <Icon name="edit" className="h-[18px] w-[18px]" />
                    </button>
                    <button type="button" aria-label={`Excluir ${p.name}`} onClick={() => setDeleting(p)} className="rounded-lg p-2 text-ink-3 hover:bg-clay-50 hover:text-clay-600">
                      <Icon name="trash" className="h-[18px] w-[18px]" />
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {editing && <ProductModal product={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmModal
        open={deleting !== null}
        title="Excluir este produto?"
        text={`${deleting?.name ?? "O produto"} sai do catálogo. O histórico de movimentações continua guardado.`}
        confirmLabel="Excluir produto"
        danger
        onConfirm={() => deleting && remove(deleting)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
