import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Avatar, Badge, Button, Field, Icon, Modal, PageHeader, useToast } from "../components/ui";
import { createUserAPI, deleteUserAPI, listUsersAPI, updateUserAPI } from "../lib/api/auth";
import { isRole } from "../lib/roles";
import { useStore } from "../lib/store";
import type { Role, User } from "../lib/types";

const ROLE_LABEL: Record<Role, string> = {
  admin: "Administrador",
  gerente: "Gerente",
  vendedor: "Vendedor",
  cliente: "Cliente",
};
const ROLE_OPTIONS: Role[] = ["admin", "gerente", "vendedor", "cliente"];

function EditUserModal({
  user,
  currentUserId,
  onClose,
  onSaved,
}: {
  user: User;
  currentUserId: string;
  onClose: () => void;
  onSaved: (updatedUser: User) => void;
}) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>(user.role);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const isSelf = user.id === currentUserId;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await updateUserAPI(user.id, {
        email: email.trim(),
        fullName: name.trim(),
        role,
        ...(password ? { password } : {}),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSaved({ ...user, name: name.trim(), email: email.trim(), role });
    } catch {
      setError("Não foi possível conectar ao servidor. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Editar usuário"
      subtitle="Deixe a senha em branco para manter a senha atual."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="edit-user-form" disabled={loading}>
            {loading ? "Salvando..." : "Salvar alterações"}
          </Button>
        </>
      }
    >
      <form id="edit-user-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome completo">
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required />
        </Field>
        <Field label="E-mail">
          <input className="input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={320} required />
        </Field>
        <Field label="Perfil de acesso" hint={isSelf ? "Seu próprio acesso permanece como Administrador." : undefined}>
          <select
            className="input"
            value={role}
            disabled={isSelf}
            onChange={(event) => {
              if (isRole(event.target.value)) setRole(event.target.value);
            }}
          >
            {ROLE_OPTIONS.map((option) => (
              <option key={option} value={option}>{ROLE_LABEL[option]}</option>
            ))}
          </select>
        </Field>
        <Field label="Nova senha" hint="Opcional; mínimo de 12 caracteres.">
          <input
            className="input"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
          />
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

function DeleteUserModal({
  user,
  onClose,
  onDeleted,
}: {
  user: User;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const confirmDelete = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await deleteUserAPI(user.id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onDeleted();
    } catch {
      setError("Não foi possível conectar ao servidor. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Excluir usuário?"
      subtitle={`${user.name} (${user.email}) perderá o acesso ao sistema.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button variant="danger" icon="trash" disabled={loading} onClick={confirmDelete}>
            {loading ? "Excluindo..." : "Excluir usuário"}
          </Button>
        </>
      }
    >
      {error && (
        <div className="flex items-start gap-2.5 rounded-xl bg-clay-50 px-3.5 py-3 text-[13.5px] font-medium text-clay-600" role="alert">
          <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
    </Modal>
  );
}

export function Users() {
  const { user: currentUser, updateCurrentUser } = useStore();
  const toast = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("cliente");
  const [error, setError] = useState("");
  const [listError, setListError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [editing, setEditing] = useState<User | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);

  const loadUsers = useCallback(async () => {
    setLoadingList(true);
    setListError("");
    try {
      const result = await listUsersAPI();
      if (!result.ok) {
        setListError(result.error);
      } else {
        setUsers(result.users ?? []);
      }
    } catch {
      setListError("Não foi possível carregar os usuários.");
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await createUserAPI(email.trim(), password, name.trim(), role);
      if (!result.ok) {
        setError(result.error);
        return;
      }

      toast("ok", `Conta de ${ROLE_LABEL[role].toLowerCase()} criada para ${name.trim()}.`);
      setName("");
      setEmail("");
      setPassword("");
      setRole("cliente");
      await loadUsers();
    } catch {
      setError("Não foi possível conectar ao servidor. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdated = async (updatedUser: User) => {
    setEditing(null);
    if (updatedUser.id === currentUser?.id) updateCurrentUser(updatedUser);
    toast("ok", "Dados do usuário atualizados.");
    await loadUsers();
  };

  const handleDeleted = async () => {
    setDeleting(null);
    toast("ok", "Usuário excluído.");
    await loadUsers();
  };

  return (
    <>
      <PageHeader
        title="Usuários"
        subtitle="Crie, atualize e remova acessos da equipe e dos clientes."
      />

      <section className="card max-w-3xl p-5 sm:p-7">
        <div className="mb-6 flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pine-50 text-pine-700">
            <Icon name="users" className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-[17px] font-semibold">Criar conta</h2>
            <p className="mt-1 text-[13.5px] leading-relaxed text-ink-3">
              Defina uma senha inicial de pelo menos 12 caracteres e compartilhe-a com a pessoa.
            </p>
          </div>
        </div>

        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome completo">
            <input className="input" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" maxLength={100} required />
          </Field>
          <Field label="E-mail">
            <input className="input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" maxLength={320} required />
          </Field>
          <Field label="Perfil de acesso">
            <select
              className="input"
              value={role}
              onChange={(event) => {
                if (isRole(event.target.value)) setRole(event.target.value);
              }}
            >
              {ROLE_OPTIONS.map((option) => (
                <option key={option} value={option}>{ROLE_LABEL[option]}</option>
              ))}
            </select>
          </Field>
          <Field label="Senha inicial">
            <input className="input" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={12} maxLength={128} required />
          </Field>

          {error && (
            <div className="flex items-start gap-2.5 rounded-xl bg-clay-50 px-3.5 py-3 text-[13.5px] font-medium text-clay-600 sm:col-span-2" role="alert">
              <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <div className="flex justify-end sm:col-span-2">
            <Button type="submit" icon="plus" disabled={loading}>
              {loading ? "Criando conta..." : "Criar usuário"}
            </Button>
          </div>
        </form>
      </section>

      <section className="card mt-6 p-5 sm:p-7">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold">Contas cadastradas</h2>
            <p className="mt-1 text-[13.5px] text-ink-3">{users.length} usuários</p>
          </div>
          <Button variant="secondary" size="sm" icon="down" disabled={loadingList} onClick={() => void loadUsers()}>
            Atualizar lista
          </Button>
        </div>

        {listError && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-clay-50 px-3.5 py-3 text-[13.5px] font-medium text-clay-600" role="alert">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            {listError}
          </div>
        )}

        {loadingList ? (
          <p className="py-8 text-center text-[14px] text-ink-3">Carregando usuários...</p>
        ) : users.length === 0 ? (
          <p className="py-8 text-center text-[14px] text-ink-3">Nenhum usuário cadastrado.</p>
        ) : (
          <div className="divide-y divide-paper-3/70">
            {users.map((user) => (
              <article key={user.id} className="flex flex-wrap items-center gap-3 py-4 first:pt-0 last:pb-0">
                <Avatar name={user.name} className="h-11 w-11 text-[14px]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px] font-semibold">
                    {user.name}{user.id === currentUser?.id ? " (você)" : ""}
                  </p>
                  <p className="truncate text-[13px] text-ink-3">{user.email}</p>
                </div>
                <Badge tone={user.role === "admin" ? "pine" : "neutral"}>{ROLE_LABEL[user.role]}</Badge>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" icon="edit" onClick={() => setEditing(user)}>Editar</Button>
                  <Button
                    size="sm"
                    variant="danger"
                    icon="trash"
                    disabled={user.id === currentUser?.id}
                    onClick={() => setDeleting(user)}
                  >
                    Excluir
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {editing && (
        <EditUserModal
          user={editing}
          currentUserId={currentUser?.id ?? ""}
          onClose={() => setEditing(null)}
          onSaved={(updatedUser) => void handleUpdated(updatedUser)}
        />
      )}
      {deleting && (
        <DeleteUserModal
          user={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => void handleDeleted()}
        />
      )}
    </>
  );
}
