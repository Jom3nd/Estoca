import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useStore } from "../lib/store";
import { navigate, useRoute } from "../lib/router";
import type { Customer } from "../lib/types";
import { Avatar, Button, Empty, Field, Icon, Modal, PageHeader, useToast } from "../components/ui";

function CustomerModal({ customer, onClose }: { customer: Customer | null; onClose: () => void }) {
  const { saveCustomer } = useStore();
  const toast = useToast();
  const [name, setName] = useState(customer?.name ?? "");
  const [company, setCompany] = useState(customer?.company ?? "");
  const [email, setEmail] = useState(customer?.email ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [city, setCity] = useState(customer?.city ?? "");
  const [error, setError] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = saveCustomer({ id: customer?.id, name, company, email, phone, city });
    if (!r.ok) return setError(r.error);
    toast("ok", customer ? "Dados do cliente atualizados." : `${company} agora faz parte da sua carteira.`);
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={customer ? "Editar cliente" : "Novo cliente"}
      subtitle="Com o cadastro pronto, criar propostas fica rápido."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="customer-form">{customer ? "Salvar alterações" : "Cadastrar cliente"}</Button>
        </>
      }
    >
      <form id="customer-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Nome do contato">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <Field label="Empresa">
          <input className="input" value={company} onChange={(e) => setCompany(e.target.value)} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="E-mail">
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        </div>
        <Field label="Telefone">
          <input className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(79) 99999-0000" />
        </Field>
        <Field label="Cidade">
          <input className="input" value={city} onChange={(e) => setCity(e.target.value)} />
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

export function Customers() {
  const { customers, proposals, orders } = useStore();
  const route = useRoute();
  const [query, setQuery] = useState(route.query.get("q") ?? "");
  const [editing, setEditing] = useState<Customer | "new" | null>(null);

  useEffect(() => {
    setQuery(route.query.get("q") ?? "");
    if (route.query.get("new") === "1") {
      setEditing("new");
      navigate("/clientes");
    }
  }, [route.query]);

  const list = useMemo(() => {
    const t = query.trim().toLowerCase();
    return customers.filter((c) => !t || c.company.toLowerCase().includes(t) || c.name.toLowerCase().includes(t) || c.city.toLowerCase().includes(t));
  }, [customers, query]);

  return (
    <>
      <PageHeader
        title="Clientes"
        subtitle="Quem compra de você, com o histórico de propostas e pedidos à mão."
        actions={<Button icon="plus" onClick={() => setEditing("new")}>Novo cliente</Button>}
      />

      <div className="relative mb-6 max-w-sm">
        <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-4" />
        <input className="input pl-10" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por empresa, contato ou cidade" aria-label="Buscar clientes" />
      </div>

      {list.length === 0 ? (
        <Empty icon="users" title="Nenhum cliente encontrado" text={query ? "Tente outro termo de busca." : "Cadastre seu primeiro cliente para começar a enviar propostas."} action={!query ? <Button icon="plus" onClick={() => setEditing("new")}>Cadastrar cliente</Button> : undefined} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c, i) => {
            const np = proposals.filter((p) => p.customerId === c.id).length;
            const no = orders.filter((o) => o.customerId === c.id).length;
            return (
              <article key={c.id} className="card card-hover animate-rise p-5" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                <div className="flex items-center gap-3.5">
                  <Avatar name={c.company} className="h-12 w-12 text-[16px]" />
                  <div className="min-w-0">
                    <h3 className="truncate text-[16px] font-semibold">{c.company}</h3>
                    <p className="truncate text-[13.5px] text-ink-3">{c.name}</p>
                  </div>
                </div>
                <dl className="mt-4 space-y-1.5 text-[13.5px] text-ink-2">
                  <div className="truncate">{c.email}</div>
                  <div>{c.phone}</div>
                  <div className="text-ink-3">{c.city}</div>
                </dl>
                <div className="mt-4 flex gap-4 text-[13px] text-ink-3">
                  <span><strong className="num text-ink">{np}</strong> {np === 1 ? "proposta" : "propostas"}</span>
                  <span><strong className="num text-ink">{no}</strong> {no === 1 ? "pedido" : "pedidos"}</span>
                </div>
                <div className="mt-4 flex items-center gap-2 border-t border-paper-3/70 pt-4">
                  <Button size="sm" className="flex-1" icon="file" onClick={() => navigate(`/propostas?new=1&c=${c.id}`)}>Nova proposta</Button>
                  <button type="button" aria-label={`Editar ${c.company}`} onClick={() => setEditing(c)} className="rounded-lg p-2 text-ink-3 hover:bg-paper-2 hover:text-ink">
                    <Icon name="edit" className="h-[18px] w-[18px]" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editing && <CustomerModal customer={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
