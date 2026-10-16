import type {
  Customer,
  Item,
  Movement,
  Notice,
  Order,
  Product,
  Proposal,
  User,
} from "../lib/types";

export interface Persisted {
  users: User[];
  products: Product[];
  customers: Customer[];
  movements: Movement[];
  proposals: Proposal[];
  orders: Order[];
  notices: Notice[];
}

const DAY = 86_400_000;
const ago = (days: number, hours = 0) =>
  new Date(Date.now() - days * DAY - hours * 3_600_000).toISOString();

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildSeed(): Persisted {
  const users: User[] = [
    { id: "u1", name: "Marina Alves", role: "gerente", email: "marina@estoca.com.br" },
    { id: "u2", name: "Rafael Souza", role: "vendedor", email: "rafael@estoca.com.br" },
    {
      id: "u3",
      name: "Paulo Ribeiro",
      role: "cliente",
      email: "paulo@horizonte.com.br",
      customerId: "c1",
    },
  ];

  const products: Product[] = [
    { id: "p1", sku: "CIM-050", name: "Cimento CP-II 50 kg", category: "Cimentos", unit: "sc", price: 38.9, stock: 420, min: 150 },
    { id: "p2", sku: "ARG-020", name: "Argamassa AC-III 20 kg", category: "Cimentos", unit: "sc", price: 24.5, stock: 64, min: 120 },
    { id: "p3", sku: "TJL-008", name: "Tijolo baiano 8 furos (milheiro)", category: "Alvenaria", unit: "mil", price: 890, stock: 36, min: 10 },
    { id: "p4", sku: "VER-010", name: "Vergalhão CA-50 10 mm · 12 m", category: "Aço", unit: "br", price: 62.4, stock: 210, min: 80 },
    { id: "p5", sku: "TUB-100", name: "Tubo PVC esgoto 100 mm · 6 m", category: "Hidráulica", unit: "br", price: 71.9, stock: 18, min: 40 },
    { id: "p6", sku: "TIN-018", name: "Tinta acrílica premium 18 L", category: "Tintas", unit: "lt", price: 289, stock: 55, min: 20 },
    { id: "p7", sku: "FUR-650", name: "Furadeira de impacto 650 W", category: "Ferramentas", unit: "un", price: 349.9, stock: 14, min: 6 },
    { id: "p8", sku: "EPI-CAP", name: "Capacete de segurança classe A", category: "EPI", unit: "un", price: 28.5, stock: 120, min: 40 },
    { id: "p9", sku: "FIO-025", name: "Fio flexível 2,5 mm · rolo 100 m", category: "Elétrica", unit: "rl", price: 219, stock: 9, min: 15 },
    { id: "p10", sku: "PIS-060", name: "Porcelanato 60×60 · caixa 2,2 m²", category: "Revestimentos", unit: "cx", price: 112.7, stock: 88, min: 30 },
  ];

  const customers: Customer[] = [
    { id: "c1", name: "Paulo Ribeiro", company: "Construtora Horizonte", email: "paulo@horizonte.com.br", phone: "(79) 99811-2040", city: "Aracaju, SE" },
    { id: "c2", name: "Luciana Matos", company: "Casa & Obra Materiais", email: "luciana@casaeobra.com.br", phone: "(79) 99702-1188", city: "Itabaiana, SE" },
    { id: "c3", name: "Henrique Dias", company: "HD Reformas", email: "henrique@hdreformas.com.br", phone: "(79) 99655-4310", city: "N. Sra. do Socorro, SE" },
    { id: "c4", name: "Fernanda Lima", company: "Lima Engenharia", email: "fernanda@limaeng.com.br", phone: "(79) 99933-7782", city: "Estância, SE" },
    { id: "c5", name: "Marcos Teles", company: "Distribuidora Teles", email: "marcos@teles.com.br", phone: "(79) 99544-9021", city: "Lagarto, SE" },
  ];

  // Histórico de movimentações dos últimos 30 dias (determinístico).
  const rand = rng(7);
  const movements: Movement[] = [];
  for (let d = 29; d >= 0; d--) {
    const boost = d % 7 === 3 ? 2 : 1;
    const n = (2 + Math.floor(rand() * 3)) * boost;
    for (let k = 0; k < n; k++) {
      const p = products[Math.floor(rand() * products.length)];
      const entrada = rand() < 0.3;
      const qty = entrada ? 20 + Math.floor(rand() * 100) : 3 + Math.floor(rand() * 30);
      movements.push({
        id: `m${d}-${k}`,
        productId: p.id,
        type: entrada ? "entrada" : "saida",
        qty,
        note: entrada ? "Reposição de fornecedor" : "Venda balcão",
        by: rand() < 0.5 ? "Marina Alves" : "Rafael Souza",
        at: ago(d, 1 + Math.floor(rand() * 9)),
      });
    }
  }
  movements.sort((a, b) => b.at.localeCompare(a.at));

  const price = (id: string) => products.find((p) => p.id === id)?.price ?? 0;
  const it = (productId: string, qty: number): Item => ({ productId, qty, price: price(productId) });

  const i1 = [it("p1", 100), it("p4", 40)];
  const i2 = [it("p6", 10), it("p8", 20)];
  const i3 = [it("p10", 30)];
  const i4 = [it("p7", 2)];
  const i5 = [it("p3", 4), it("p1", 60)];
  const i6 = [it("p5", 12)];
  const i7 = [it("p9", 3)];
  const i8 = [it("p2", 20)];

  const proposals: Proposal[] = [
    { id: "pr1", code: "PRP-0001", customerId: "c1", sellerId: "u2", items: i1, discount: 3, status: "enviada", createdAt: ago(2), note: "Entrega em até 3 dias úteis na obra do Bairro Jardins." },
    { id: "pr2", code: "PRP-0002", customerId: "c1", sellerId: "u2", items: i2, discount: 0, status: "aprovada", createdAt: ago(1, 4) },
    { id: "pr3", code: "PRP-0003", customerId: "c2", sellerId: "u2", items: i3, discount: 5, status: "enviada", createdAt: ago(1) },
    { id: "pr4", code: "PRP-0004", customerId: "c3", sellerId: "u2", items: i4, discount: 0, status: "rascunho", createdAt: ago(0, 3) },
    { id: "pr5", code: "PRP-0005", customerId: "c4", sellerId: "u2", items: i5, discount: 0, status: "convertida", createdAt: ago(5) },
    { id: "pr6", code: "PRP-0006", customerId: "c1", sellerId: "u2", items: i6, discount: 0, status: "convertida", createdAt: ago(9) },
    { id: "pr7", code: "PRP-0007", customerId: "c5", sellerId: "u2", items: i7, discount: 0, status: "recusada", createdAt: ago(6), note: "Cliente optou por outro fornecedor." },
    { id: "pr8", code: "PRP-0008", customerId: "c1", sellerId: "u2", items: i8, discount: 0, status: "convertida", createdAt: ago(3) },
  ];

  const orders: Order[] = [
    {
      id: "o1", code: "PED-0001", proposalId: "pr5", customerId: "c4", sellerId: "u2", items: i5,
      status: "enviado", createdAt: ago(4),
      history: [{ status: "separacao", at: ago(4) }, { status: "enviado", at: ago(1, 2) }],
    },
    {
      id: "o2", code: "PED-0002", proposalId: "pr6", customerId: "c1", sellerId: "u2", items: i6,
      status: "entregue", createdAt: ago(8),
      history: [{ status: "separacao", at: ago(8) }, { status: "enviado", at: ago(7) }, { status: "entregue", at: ago(5) }],
    },
    {
      id: "o3", code: "PED-0003", proposalId: "pr8", customerId: "c1", sellerId: "u2", items: i8,
      status: "separacao", createdAt: ago(2),
      history: [{ status: "separacao", at: ago(2) }],
    },
  ];

  const notices: Notice[] = [
    { id: "n1", text: "Argamassa AC-III 20 kg está abaixo do mínimo (64 de 120 sc).", tone: "warn", roles: ["gerente", "vendedor"], at: ago(0, 2), read: false },
    { id: "n2", text: "Tubo PVC esgoto 100 mm · 6 m está abaixo do mínimo (18 de 40 br).", tone: "warn", roles: ["gerente", "vendedor"], at: ago(0, 5), read: false },
    { id: "n3", text: "A proposta PRP-0001 aguarda resposta de Construtora Horizonte.", tone: "info", roles: ["gerente", "vendedor"], at: ago(2), read: true },
    { id: "n4", text: "Nova proposta PRP-0001 enviada para você. Dá uma olhada quando puder.", tone: "info", roles: ["cliente"], customerId: "c1", at: ago(2), read: false },
    { id: "n5", text: "Seu pedido PED-0003 está em separação.", tone: "ok", roles: ["cliente"], customerId: "c1", at: ago(2), read: false },
  ];

  return { users, products, customers, movements, proposals, orders, notices };
}
