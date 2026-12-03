import type { IconName } from "../components/ui";
import type { Role } from "./types";

export const ROLES: Role[] = ["admin", "gerente", "vendedor", "cliente"];

export const isRole = (v: string): v is Role => (ROLES as string[]).includes(v);

export interface RoleInfo {
  role: Role;
  title: string;
  portal: string;
  headline: string;
  text: string;
  icon: IconName;
  demoEmail: string;
  abilities: { icon: IconName; text: string }[];
}

export const ROLE_INFO: Record<Role, RoleInfo> = {
  admin: {
    role: "admin",
    title: "Administrador",
    portal: "Portal do Administrador",
    headline: "Acessos organizados e seguros.",
    text: "Gerencie as contas de acesso da equipe e dos clientes.",
    icon: "shield",
    demoEmail: "",
    abilities: [
      { icon: "users", text: "Crie contas com o perfil adequado" },
      { icon: "edit", text: "Atualize os dados dos usuários" },
      { icon: "trash", text: "Remova acessos quando necessário" },
    ],
  },
  gerente: {
    role: "gerente",
    title: "Gerente",
    portal: "Portal do Gerente",
    headline: "Visão completa do seu negócio.",
    text: "Acompanhe estoque, vendas e pedidos e decida com segurança, sem depender de planilhas.",
    icon: "chart",
    demoEmail: "marina@estoca.com.br",
    abilities: [
      { icon: "sliders", text: "Entradas e saídas com saldo atualizado na hora" },
      { icon: "box", text: "Catálogo de produtos e alertas de reposição" },
      { icon: "chart", text: "Painel e relatórios para decidir com segurança" },
    ],
  },
  vendedor: {
    role: "vendedor",
    title: "Vendedor",
    portal: "Portal do Vendedor",
    headline: "Da proposta ao pedido, sem retrabalho.",
    text: "Cadastre clientes, monte propostas e acompanhe cada pedido até a entrega.",
    icon: "file",
    demoEmail: "rafael@estoca.com.br",
    abilities: [
      { icon: "users", text: "Carteira de clientes sempre à mão" },
      { icon: "file", text: "Propostas que viram pedido em um clique" },
      { icon: "box", text: "Disponibilidade de produtos antes de prometer prazo" },
    ],
  },
  cliente: {
    role: "cliente",
    title: "Cliente",
    portal: "Portal do Cliente",
    headline: "Suas compras, com total transparência.",
    text: "Aprove propostas com calma e acompanhe seus pedidos etapa por etapa.",
    icon: "truck",
    demoEmail: "paulo@horizonte.com.br",
    abilities: [
      { icon: "check", text: "Aprove ou recuse orçamentos quando quiser" },
      { icon: "truck", text: "Acompanhe o pedido da separação até a entrega" },
      { icon: "clock", text: "Histórico das suas propostas e compras" },
    ],
  },
};
