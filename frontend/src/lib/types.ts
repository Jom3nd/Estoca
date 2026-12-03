export type Role = "admin" | "gerente" | "vendedor" | "cliente";

export interface User {
  id: string;
  name: string;
  role: Role;
  email: string;
  customerId?: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  price: number;
  stock: number;
  min: number;
}

export interface Customer {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  city: string;
}

export type MovementType = "entrada" | "saida";

export interface Movement {
  id: string;
  productId: string;
  type: MovementType;
  qty: number;
  note: string;
  by: string;
  at: string;
}

export interface Item {
  productId: string;
  qty: number;
  price: number;
}

export type ProposalStatus = "rascunho" | "enviada" | "aprovada" | "recusada" | "convertida";

export interface Proposal {
  id: string;
  code: string;
  customerId: string;
  sellerId: string;
  items: Item[];
  discount: number;
  status: ProposalStatus;
  createdAt: string;
  note?: string;
}

export type OrderStatus = "separacao" | "enviado" | "entregue" | "cancelado";

export interface Order {
  id: string;
  code: string;
  proposalId: string;
  customerId: string;
  sellerId: string;
  items: Item[];
  status: OrderStatus;
  createdAt: string;
  history: { status: OrderStatus; at: string }[];
}

export interface Notice {
  id: string;
  text: string;
  tone: "info" | "warn" | "ok";
  roles: Role[];
  customerId?: string;
  at: string;
  read: boolean;
}
