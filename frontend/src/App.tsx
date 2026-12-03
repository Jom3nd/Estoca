import { useEffect, type ReactElement } from "react";
import { useStore } from "./lib/store";
import { NAV } from "./lib/nav";
import { isRole } from "./lib/roles";
import { navigate, useRoute } from "./lib/router";
import { Layout } from "./components/Layout";
import { PortalChooser, PortalLogin } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { Products } from "./pages/Products";
import { Stock } from "./pages/Stock";
import { Customers } from "./pages/Customers";
import { Proposals } from "./pages/Proposals";
import { Orders } from "./pages/Orders";
import { Reports } from "./pages/Reports";
import { Users } from "./pages/Users";

export default function App() {
  const { user } = useStore();
  const route = useRoute();

  const allowed = user ? NAV[user.role].some((n) => n.path === route.path) : false;
  const inAuthArea = route.path === "/entrar" || route.path.startsWith("/entrar/");
  const homePath = user?.role === "admin" ? "/usuarios" : "/";

  useEffect(() => {
    if (!user && !inAuthArea) navigate("/entrar");
    if (user && !allowed) navigate(homePath);
  }, [user, allowed, inAuthArea, homePath]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [route.path]);

  /* Sem sessão: cada perfil entra pelo seu próprio portal (/entrar/<perfil>). */
  if (!user) {
    const slug = route.path.split("/")[2] ?? "";
    return isRole(slug) ? <PortalLogin key={slug} role={slug} /> : <PortalChooser />;
  }
  if (!allowed) return null;

  let page: ReactElement;
  switch (route.path) {
    case "/produtos":
      page = <Products readOnly={user.role !== "gerente"} />;
      break;
    case "/estoque":
      page = <Stock />;
      break;
    case "/clientes":
      page = <Customers />;
      break;
    case "/propostas":
      page = <Proposals />;
      break;
    case "/pedidos":
      page = <Orders />;
      break;
    case "/relatorios":
      page = <Reports />;
      break;
    case "/usuarios":
      page = <Users />;
      break;
    default:
      page = <Dashboard />;
  }

  return (
    <Layout>
      <div key={route.path} className="animate-fade">
        {page}
      </div>
    </Layout>
  );
}
