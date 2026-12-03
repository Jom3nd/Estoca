import type { IconName } from "../components/ui";
import type { Role } from "./types";

export interface NavItem {
  path: string;
  label: string;
  icon: IconName;
}

export const NAV: Record<Role, NavItem[]> = {
  gerente: [
    { path: "/", label: "Painel", icon: "home" },
    { path: "/produtos", label: "Produtos", icon: "box" },
    { path: "/estoque", label: "Estoque", icon: "sliders" },
    { path: "/clientes", label: "Clientes", icon: "users" },
    { path: "/propostas", label: "Propostas", icon: "file" },
    { path: "/pedidos", label: "Pedidos", icon: "truck" },
    { path: "/relatorios", label: "Relatórios", icon: "chart" },
  ],
  admin: [{ path: "/usuarios", label: "Usuários", icon: "users" }],
  vendedor: [
    { path: "/", label: "Painel", icon: "home" },
    { path: "/produtos", label: "Disponibilidade", icon: "box" },
    { path: "/clientes", label: "Clientes", icon: "users" },
    { path: "/propostas", label: "Propostas", icon: "file" },
    { path: "/pedidos", label: "Pedidos", icon: "truck" },
  ],
  cliente: [
    { path: "/", label: "Início", icon: "home" },
    { path: "/propostas", label: "Minhas propostas", icon: "file" },
    { path: "/pedidos", label: "Meus pedidos", icon: "truck" },
  ],
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Administrador",
  gerente: "Gerente",
  vendedor: "Vendedor",
  cliente: "Cliente",
};
