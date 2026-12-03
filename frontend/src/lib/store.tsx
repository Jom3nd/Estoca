import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { buildSeed } from "../data/seed";
import type {
  Customer,
  Item,
  Movement,
  MovementType,
  Notice,
  Order,
  OrderStatus,
  Product,
  Proposal,
  Role,
  User,
} from "./types";

export type Res = { ok: true; id?: string } | { ok: false; error: string };
const ok = (id?: string): Res => ({ ok: true, id });
const fail = (error: string): Res => ({ ok: false, error });

interface AppState {
  session: string | null;
  sessionUser: User | null;
  users: User[];
  products: Product[];
  customers: Customer[];
  movements: Movement[];
  proposals: Proposal[];
  orders: Order[];
  notices: Notice[];
}

const KEY = "estoca:v1";

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.orders)) {
        return {
          ...parsed,
          sessionUser: parsed.sessionUser ?? null,
          users: Array.isArray(parsed.users) ? parsed.users : [],
        };
      }
    }
  } catch {
    /* ignora armazenamento corrompido */
  }
  return { session: null, sessionUser: null, users: [], ...buildSeed() };
}

const uid = (p: string) => `${p}${Math.random().toString(36).slice(2, 9)}`;
const nowIso = () => new Date().toISOString();

function nextCode(prefix: string, codes: string[]): string {
  const max = codes.reduce((m, c) => Math.max(m, parseInt(c.split("-")[1] ?? "0", 10) || 0), 0);
  return `${prefix}-${String(max + 1).padStart(4, "0")}`;
}

function mkNotice(text: string, tone: Notice["tone"], roles: Role[], customerId?: string): Notice {
  return { id: uid("n"), text, tone, roles, customerId, at: nowIso(), read: false };
}

/** Aplica uma movimentação já validada e gera alerta de estoque baixo quando cruza o mínimo. */
function applyMove(
  s: AppState,
  productId: string,
  type: MovementType,
  qty: number,
  note: string,
  by: string,
): AppState {
  const p = s.products.find((x) => x.id === productId);
  if (!p) return s;
  const stock = type === "entrada" ? p.stock + qty : p.stock - qty;
  const movement: Movement = { id: uid("m"), productId, type, qty, note, by, at: nowIso() };
  let notices = s.notices;
  if (type === "saida" && stock <= p.min && p.stock > p.min) {
    notices = [
      mkNotice(`${p.name} ficou abaixo do mínimo (${stock} de ${p.min} ${p.unit}).`, "warn", ["gerente", "vendedor"]),
      ...notices,
    ];
  }
  return {
    ...s,
    products: s.products.map((x) => (x.id === productId ? { ...x, stock } : x)),
    movements: [movement, ...s.movements],
    notices,
  };
}

export interface ProductInput {
  id?: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  price: number;
  stock: number;
  min: number;
}

export interface CustomerInput {
  id?: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  city: string;
}

export interface ProposalInput {
  customerId: string;
  items: Item[];
  discount: number;
  note: string;
  send: boolean;
}

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  separacao: "enviado",
  enviado: "entregue",
};

interface Actions {
  login: (user: User) => void;
  logout: () => void;
  updateCurrentUser: (user: User) => void;
  saveProduct: (input: ProductInput) => Res;
  deleteProduct: (id: string) => Res;
  moveStock: (productId: string, type: MovementType, qty: number, note: string) => Res;
  saveCustomer: (input: CustomerInput) => Res;
  createProposal: (input: ProposalInput) => Res;
  sendProposal: (id: string) => Res;
  decideProposal: (id: string, approve: boolean) => Res;
  convertProposal: (id: string) => Res;
  advanceOrder: (id: string) => Res;
  cancelOrder: (id: string) => Res;
  markNoticesRead: (ids: string[]) => void;
  resetDemo: () => void;
}

interface StoreValue extends Actions {
  users: User[];
  products: Product[];
  customers: Customer[];
  movements: Movement[];
  proposals: Proposal[];
  orders: Order[];
  notices: Notice[];
  user: User | null;
}

const Ctx = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(load);
  const ref = useRef<AppState>(state);

  const actions = useMemo<Actions>(() => {
    const commit = (next: AppState) => {
      ref.current = next;
      setState(next);
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* sem persistência, segue em memória */
      }
    };
    const me = (): User | null => {
      const s = ref.current;
      return s.sessionUser ?? s.users.find((u) => u.id === s.session) ?? null;
    };
    const actor = () => me()?.name ?? "Sistema";

    return {
      login: (user) => commit({ ...ref.current, session: user.id, sessionUser: user }),
      logout: () => commit({ ...ref.current, session: null, sessionUser: null }),
      updateCurrentUser: (user) => commit({ ...ref.current, sessionUser: user }),

      saveProduct: (input) => {
        const s = ref.current;
        const name = input.name.trim();
        const sku = input.sku.trim().toUpperCase();
        if (!name) return fail("Informe o nome do produto.");
        if (!sku) return fail("Informe o código (SKU) do produto.");
        if (s.products.some((p) => p.sku === sku && p.id !== input.id)) {
          return fail(`Já existe um produto com o código ${sku}.`);
        }
        if (!(input.price > 0)) return fail("O preço precisa ser maior que zero.");
        if (!Number.isInteger(input.min) || input.min < 0) return fail("O estoque mínimo deve ser um número inteiro, 0 ou mais.");
        if (!Number.isInteger(input.stock) || input.stock < 0) return fail("O estoque inicial deve ser um número inteiro, 0 ou mais.");
        const category = input.category.trim() || "Geral";
        const unit = input.unit.trim() || "un";

        if (input.id) {
          commit({
            ...s,
            products: s.products.map((p) =>
              p.id === input.id ? { ...p, name, sku, category, unit, price: input.price, min: input.min } : p,
            ),
          });
          return ok(input.id);
        }
        const id = uid("p");
        const product: Product = { id, sku, name, category, unit, price: input.price, stock: 0, min: input.min };
        let next: AppState = { ...s, products: [product, ...s.products] };
        if (input.stock > 0) next = applyMove(next, id, "entrada", input.stock, "Saldo inicial", actor());
        commit(next);
        return ok(id);
      },

      deleteProduct: (id) => {
        const s = ref.current;
        const inUse =
          s.orders.some((o) => (o.status === "separacao" || o.status === "enviado") && o.items.some((i) => i.productId === id)) ||
          s.proposals.some(
            (p) => ["rascunho", "enviada", "aprovada"].includes(p.status) && p.items.some((i) => i.productId === id),
          );
        if (inUse) return fail("Este produto está em propostas ou pedidos em andamento e não pode ser excluído.");
        commit({ ...s, products: s.products.filter((p) => p.id !== id) });
        return ok();
      },

      moveStock: (productId, type, qty, note) => {
        const s = ref.current;
        const p = s.products.find((x) => x.id === productId);
        if (!p) return fail("Selecione um produto.");
        if (!Number.isInteger(qty) || qty <= 0) return fail("Informe uma quantidade inteira maior que zero.");
        if (type === "saida" && qty > p.stock) {
          return fail(`Saldo insuficiente: ${p.name} tem ${p.stock} ${p.unit} em estoque.`);
        }
        const fallback = type === "entrada" ? "Entrada manual" : "Saída manual";
        commit(applyMove(s, productId, type, qty, note.trim() || fallback, actor()));
        return ok();
      },

      saveCustomer: (input) => {
        const s = ref.current;
        const name = input.name.trim();
        const company = input.company.trim();
        const email = input.email.trim();
        if (!name) return fail("Informe o nome do contato.");
        if (!company) return fail("Informe o nome da empresa.");
        if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Informe um e-mail válido.");
        const data = { name, company, email, phone: input.phone.trim(), city: input.city.trim() };
        if (input.id) {
          commit({ ...s, customers: s.customers.map((c) => (c.id === input.id ? { ...c, ...data } : c)) });
          return ok(input.id);
        }
        const id = uid("c");
        commit({ ...s, customers: [{ id, ...data }, ...s.customers] });
        return ok(id);
      },

      createProposal: (input) => {
        const s = ref.current;
        const user = me();
        if (!user) return fail("Sessão expirada. Entre novamente.");
        if (!s.customers.some((c) => c.id === input.customerId)) return fail("Selecione o cliente da proposta.");
        if (input.items.length === 0) return fail("Adicione pelo menos um produto à proposta.");
        if (input.items.some((i) => !Number.isInteger(i.qty) || i.qty <= 0)) return fail("As quantidades precisam ser números inteiros maiores que zero.");
        if (!(input.discount >= 0 && input.discount <= 30)) return fail("O desconto deve ficar entre 0% e 30%.");
        const id = uid("pr");
        const code = nextCode("PRP", s.proposals.map((p) => p.code));
        const proposal: Proposal = {
          id,
          code,
          customerId: input.customerId,
          sellerId: user.id,
          items: input.items,
          discount: input.discount,
          status: input.send ? "enviada" : "rascunho",
          createdAt: nowIso(),
          note: input.note.trim() || undefined,
        };
        const notices = input.send
          ? [mkNotice(`Nova proposta ${code} enviada para você. Dá uma olhada quando puder.`, "info", ["cliente"], input.customerId), ...s.notices]
          : s.notices;
        commit({ ...s, proposals: [proposal, ...s.proposals], notices });
        return ok(id);
      },

      sendProposal: (id) => {
        const s = ref.current;
        const p = s.proposals.find((x) => x.id === id);
        if (!p) return fail("Proposta não encontrada.");
        if (p.status !== "rascunho") return fail("Só rascunhos podem ser enviados.");
        commit({
          ...s,
          proposals: s.proposals.map((x) => (x.id === id ? { ...x, status: "enviada" as const } : x)),
          notices: [mkNotice(`Nova proposta ${p.code} enviada para você. Dá uma olhada quando puder.`, "info", ["cliente"], p.customerId), ...s.notices],
        });
        return ok(id);
      },

      decideProposal: (id, approve) => {
        const s = ref.current;
        const p = s.proposals.find((x) => x.id === id);
        if (!p) return fail("Proposta não encontrada.");
        if (p.status !== "enviada") return fail("Esta proposta não está aguardando resposta.");
        const company = s.customers.find((c) => c.id === p.customerId)?.company ?? "O cliente";
        commit({
          ...s,
          proposals: s.proposals.map((x) => (x.id === id ? { ...x, status: approve ? ("aprovada" as const) : ("recusada" as const) } : x)),
          notices: [
            mkNotice(
              approve ? `${company} aprovou a proposta ${p.code}. Já dá para converter em pedido.` : `${company} recusou a proposta ${p.code}.`,
              approve ? "ok" : "warn",
              ["gerente", "vendedor"],
            ),
            ...s.notices,
          ],
        });
        return ok(id);
      },

      convertProposal: (id) => {
        const s = ref.current;
        const p = s.proposals.find((x) => x.id === id);
        if (!p) return fail("Proposta não encontrada.");
        if (p.status !== "aprovada") return fail("Só propostas aprovadas viram pedido.");
        for (const item of p.items) {
          const prod = s.products.find((x) => x.id === item.productId);
          if (!prod) return fail("Um dos produtos da proposta não existe mais.");
          if (prod.stock < item.qty) {
            return fail(`Estoque insuficiente de ${prod.name}: disponível ${prod.stock} ${prod.unit}, necessário ${item.qty}.`);
          }
        }
        const code = nextCode("PED", s.orders.map((o) => o.code));
        const orderId = uid("o");
        const at = nowIso();
        const order: Order = {
          id: orderId,
          code,
          proposalId: p.id,
          customerId: p.customerId,
          sellerId: p.sellerId,
          items: p.items,
          status: "separacao",
          createdAt: at,
          history: [{ status: "separacao", at }],
        };
        let next: AppState = { ...s, orders: [order, ...s.orders] };
        for (const item of p.items) next = applyMove(next, item.productId, "saida", item.qty, `Pedido ${code}`, actor());
        next = {
          ...next,
          proposals: next.proposals.map((x) => (x.id === id ? { ...x, status: "convertida" as const } : x)),
          notices: [mkNotice(`Seu pedido ${code} foi criado e já está em separação.`, "ok", ["cliente"], p.customerId), ...next.notices],
        };
        commit(next);
        return ok(orderId);
      },

      advanceOrder: (id) => {
        const s = ref.current;
        const o = s.orders.find((x) => x.id === id);
        if (!o) return fail("Pedido não encontrado.");
        const to = NEXT_STATUS[o.status];
        if (!to) return fail("Este pedido não pode mais avançar.");
        const text = to === "enviado" ? `Seu pedido ${o.code} saiu para entrega.` : `Seu pedido ${o.code} foi entregue. Obrigado pela confiança!`;
        commit({
          ...s,
          orders: s.orders.map((x) => (x.id === id ? { ...x, status: to, history: [...x.history, { status: to, at: nowIso() }] } : x)),
          notices: [mkNotice(text, "ok", ["cliente"], o.customerId), ...s.notices],
        });
        return ok(id);
      },

      cancelOrder: (id) => {
        const s = ref.current;
        const o = s.orders.find((x) => x.id === id);
        if (!o) return fail("Pedido não encontrado.");
        if (o.status !== "separacao") return fail("Só pedidos em separação podem ser cancelados.");
        let next: AppState = s;
        for (const item of o.items) next = applyMove(next, item.productId, "entrada", item.qty, `Cancelamento ${o.code}`, actor());
        next = {
          ...next,
          orders: next.orders.map((x) =>
            x.id === id ? { ...x, status: "cancelado" as const, history: [...x.history, { status: "cancelado" as const, at: nowIso() }] } : x,
          ),
          proposals: next.proposals.map((x) => (x.id === o.proposalId ? { ...x, status: "aprovada" as const } : x)),
          notices: [mkNotice(`Seu pedido ${o.code} foi cancelado. Fale com seu vendedor se precisar de ajuda.`, "warn", ["cliente"], o.customerId), ...next.notices],
        };
        commit(next);
        return ok(id);
      },

      markNoticesRead: (ids) => {
        const set = new Set(ids);
        const s = ref.current;
        commit({ ...s, notices: s.notices.map((n) => (set.has(n.id) ? { ...n, read: true } : n)) });
      },

      resetDemo: () =>
        commit({
          session: ref.current.session,
          sessionUser: ref.current.sessionUser,
          users: [],
          ...buildSeed(),
        }),
    };
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      ...actions,
      users: state.users,
      products: state.products,
      customers: state.customers,
      movements: state.movements,
      proposals: state.proposals,
      orders: state.orders,
      notices: state.notices,
      user: state.sessionUser ?? state.users.find((u) => u.id === state.session) ?? null,
    }),
    [state, actions],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): StoreValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore precisa estar dentro de <StoreProvider>");
  return v;
}
