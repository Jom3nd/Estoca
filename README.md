# Estoca

Sistema de gestão de estoque, clientes, propostas e pedidos. O projeto completo usa React/TypeScript no frontend, FastAPI no backend e PostgreSQL para persistência. O banco pode ser local (Docker) ou compartilhado no Supabase.

Este guia inicia a aplicação completa com Docker Compose. Não é necessário instalar Node.js, Python ou PostgreSQL no computador; apenas o Docker. Se `ESTOCA_DATABASE_URL` apontar para o Supabase, as instâncias configuradas com a mesma URL compartilham os dados.

O Compose deste repositório é destinado a desenvolvimento e demonstração, não a uma publicação em produção.

## Pré-requisitos

- Docker Desktop instalado e em execução (inclui Docker Compose v2).
- Git, caso vá clonar o repositório.
- Portas `5433`, `8000` e `8080` disponíveis.

## 1. Obter o projeto

Clone o repositório e entre na pasta do projeto:

```shell
git clone https://github.com/Jom3nd/Estoca.git
cd Estoca
```

Se recebeu o projeto como arquivo ZIP, extraia-o e abra um terminal na pasta que contém `docker-compose.yml`.

## 2. Configurar o ambiente

Crie o arquivo local de configuração a partir do exemplo.

PowerShell:

```powershell
Copy-Item backend\.env.example backend\.env
notepad backend\.env
```

macOS/Linux:

```shell
cp backend/.env.example backend/.env
```

No arquivo `backend/.env`, defina `ESTOCA_SECRET_KEY` com um segredo aleatório de pelo menos 32 caracteres. Para gerar um segredo no Windows PowerShell:

```powershell
$bytes = New-Object byte[] 32
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$secret = -join ($bytes | ForEach-Object { $_.ToString('x2') })
$rng.Dispose()
$secret
```

No macOS/Linux, você pode usar:

```shell
openssl rand -hex 32
```

Copie o valor gerado para `ESTOCA_SECRET_KEY` no `backend/.env`. Não compartilhe nem envie esse arquivo.

### Usar um banco Supabase compartilhado

1. No Supabase, abra **Connect** e copie a conexão PostgreSQL. Para ambientes IPv4, use o pooler em modo **Session**; a conexão direta depende de suporte IPv6 ou do adicional IPv4. Consulte a [documentação de conexão do Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres).
2. No `backend/.env`, defina `ESTOCA_DATABASE_URL` com essa URL. Como o backend usa psycopg 3, o prefixo precisa ser `postgresql+psycopg://`; mantenha `sslmode=require` e codifique caracteres especiais da senha na URL.
3. Antes do primeiro uso, execute o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) no SQL Editor do projeto. Ele cria as tabelas necessárias, inclui tokens de sessão e habilita RLS sem políticas abertas para a Data API.
4. Configure a mesma `ESTOCA_DATABASE_URL` e a mesma `ESTOCA_SECRET_KEY` em cada instância que deve compartilhar os dados. Guarde ambas somente em arquivos `.env` locais ou em um gerenciador de segredos; nunca no frontend ou no Git.

Se `ESTOCA_DATABASE_URL` ficar ausente, o Compose usa seu PostgreSQL local. A variável Supabase substitui apenas a conexão usada pelo backend; o volume local não é apagado e continua disponível como cópia dos dados anteriores.

## 3. Iniciar a aplicação

Execute na pasta do projeto:

```shell
docker compose --env-file backend/.env up --build -d
```

Na primeira execução, o Docker baixa as imagens e compila os serviços; isso pode levar alguns minutos. Confira o estado:

```shell
docker compose --env-file backend/.env ps
```

Quando os serviços estiverem ativos, abra:

- Aplicação: <http://localhost:8080>
- API: <http://localhost:8000>
- Documentação interativa da API: <http://localhost:8000/docs>
- Verificação de saúde da API: <http://localhost:8000/health>

## 4. Criar a primeira conta de equipe

O banco começa sem contas de equipe. Crie uma conta inicial com o seed antes de entrar. Para que o Administrador consiga gerenciar usuários, escolha a role `admin`. A senha deve ter pelo menos 12 caracteres.

### Windows PowerShell

Execute na pasta do projeto, com o Compose em execução. O prompt de senha não mostra o que você digita:

```powershell
$env:ESTOCA_BOOTSTRAP_ADMIN_EMAIL = Read-Host 'E-mail do administrador'
$env:ESTOCA_BOOTSTRAP_ADMIN_NAME = Read-Host 'Nome do administrador'
$env:ESTOCA_BOOTSTRAP_ROLE = 'admin'
$securePassword = Read-Host 'Senha inicial (mínimo 12 caracteres)' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)

try {
    $env:ESTOCA_BOOTSTRAP_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    docker compose --env-file backend/.env exec `
        -e ESTOCA_BOOTSTRAP_ADMIN_EMAIL `
        -e ESTOCA_BOOTSTRAP_ADMIN_PASSWORD `
        -e ESTOCA_BOOTSTRAP_ADMIN_NAME `
        -e ESTOCA_BOOTSTRAP_ROLE `
        backend python seed.py
}
finally {
    Remove-Item Env:ESTOCA_BOOTSTRAP_ADMIN_EMAIL, Env:ESTOCA_BOOTSTRAP_ADMIN_PASSWORD, `
        Env:ESTOCA_BOOTSTRAP_ADMIN_NAME, Env:ESTOCA_BOOTSTRAP_ROLE -ErrorAction SilentlyContinue
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
}
```

### macOS/Linux

Execute na pasta do projeto. A senha é lida sem exibição e não é salva no arquivo `.env`:

```shell
read -r -p 'E-mail do administrador: ' ESTOCA_BOOTSTRAP_ADMIN_EMAIL
read -r -p 'Nome do administrador: ' ESTOCA_BOOTSTRAP_ADMIN_NAME
read -r -s -p 'Senha inicial (mínimo 12 caracteres): ' ESTOCA_BOOTSTRAP_ADMIN_PASSWORD
printf '\n'
export ESTOCA_BOOTSTRAP_ADMIN_EMAIL ESTOCA_BOOTSTRAP_ADMIN_NAME ESTOCA_BOOTSTRAP_ADMIN_PASSWORD
export ESTOCA_BOOTSTRAP_ROLE=admin

docker compose --env-file backend/.env exec \
  -e ESTOCA_BOOTSTRAP_ADMIN_EMAIL \
  -e ESTOCA_BOOTSTRAP_ADMIN_PASSWORD \
  -e ESTOCA_BOOTSTRAP_ADMIN_NAME \
  -e ESTOCA_BOOTSTRAP_ROLE \
  backend python seed.py

unset ESTOCA_BOOTSTRAP_ADMIN_EMAIL ESTOCA_BOOTSTRAP_ADMIN_PASSWORD
unset ESTOCA_BOOTSTRAP_ADMIN_NAME ESTOCA_BOOTSTRAP_ROLE
```

O seed cria uma conta nova e não altera contas existentes. Se o e-mail já estiver cadastrado, escolha outro e-mail ou altere a senha pela área de usuários, após entrar como Administrador.

Depois, acesse <http://localhost:8080/#/entrar/admin>. Na seção **Usuários**, o Administrador pode criar, editar e excluir contas e definir nome, e-mail, senha inicial e perfil (Administrador, Gerente, Vendedor ou Cliente).

## Parar, reiniciar e dados

Parar os serviços mantendo os dados:

```shell
docker compose --env-file backend/.env down
```

Iniciá-los novamente:

```shell
docker compose --env-file backend/.env up -d
```

O PostgreSQL local persiste em um volume Docker. Ao usar o Supabase, os dados da aplicação ficam no banco remoto compartilhado; o volume local é mantido, não apagado. **`docker compose down -v` apaga o banco e os dados locais**; não use esse comando durante a migração ou se quiser preservar uma cópia local.

## Problemas comuns

| Problema | Solução |
| --- | --- |
| `ESTOCA_SECRET_KEY` ausente ou curta | Defina no `backend/.env` um segredo aleatório com pelo menos 32 caracteres e recrie os serviços. |
| Backend não conecta ao Supabase | Confirme que `ESTOCA_DATABASE_URL` está no `backend/.env`, usa `postgresql+psycopg://`, `sslmode=require` e uma conexão acessível pela rede (pooler Session para IPv4). |
| Docker não conecta ou daemon indisponível | Inicie o Docker Desktop e tente novamente. |
| Uma porta já está em uso | Libere `5433` (PostgreSQL), `8000` (API) ou `8080` (aplicação), ou altere o lado esquerdo do mapeamento correspondente em `docker-compose.yml`. |
| Menu **Usuários** não aparece | Essa área é exclusiva do Administrador. Entre pelo portal `/entrar/admin`; a conta Gerente não tem acesso a ela. |
| `Conta não encontrada` ao tentar redefinir uma senha | Verifique se a conta existe. Crie uma conta de equipe pelo seed; para alterar a senha de uma conta existente, use **Editar usuário** como Administrador. |
| Backend não inicia | Confira `docker compose --env-file backend/.env logs backend` e `docker compose --env-file backend/.env logs db`. |

## Desenvolvimento

Para instruções de desenvolvimento e testes específicos, consulte [backend/README.md](backend/README.md) e [frontend/README.md](frontend/README.md).
