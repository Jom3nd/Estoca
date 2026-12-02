# Backend Estoca

API síncrona em FastAPI/SQLAlchemy com PostgreSQL. Os recursos de negócio ficam sob `/api/v1`; a documentação OpenAPI fica em `/docs`.

## Configuração local

1. Crie um ambiente virtual e instale as dependências com `pip install -r requirements.txt`.
2. Copie `.env.example` para `.env` e substitua `ESTOCA_SECRET_KEY` por um segredo aleatório com pelo menos 32 caracteres.
3. Configure `ESTOCA_DATABASE_URL` para um PostgreSQL disponível.
4. Inicie a API a partir deste diretório: `uvicorn app.main:app --reload`.

O serviço cria as tabelas ausentes na inicialização. Para ambientes que exigem alterações de esquema auditáveis, adote migrações antes de publicar atualizações de modelo.

## Compose

Defina `ESTOCA_SECRET_KEY` no ambiente do terminal ou no `.env` da raiz e execute `docker compose up --build`. Na inicialização de um volume PostgreSQL novo, o Compose cria também o banco isolado `estoca_test` para testes.

## Primeiro gerente

O cadastro público cria somente contas de cliente. Para provisionar gerente/vendedor, com o PostgreSQL ativo, defina `ESTOCA_BOOTSTRAP_ADMIN_EMAIL`, `ESTOCA_BOOTSTRAP_ADMIN_PASSWORD` (mínimo de 12 caracteres), `ESTOCA_BOOTSTRAP_ADMIN_NAME` e, opcionalmente, `ESTOCA_BOOTSTRAP_ROLE` (`gerente` por padrão), depois execute `python seed.py`. Não use credenciais padrão nem compartilhe esses valores.

## Testes

Os testes usam exclusivamente um banco PostgreSQL separado, `estoca_test`; nunca configure `ESTOCA_TEST_DATABASE_URL` para uma base de produção ou desenvolvimento. Inicie o Compose e execute:

```powershell
$env:ESTOCA_TEST_DATABASE_URL = "postgresql+psycopg://estoca:estoca-local@127.0.0.1:5432/estoca_test"
pytest
```

## Regras aplicadas

- Toda operação exige autenticação; operações de escrita são restritas a gerente/vendedor e decisões de proposta ao cliente associado. A associação de conta é explícita, feita por gerente após verificação de identidade fora do sistema; não é automática por e-mail.
- Estoque não pode ficar negativo; movimentações e conversão/cancelamento de pedidos são transacionais e registram histórico.
- Propostas só podem ser editadas em rascunho e pedidos só podem ser cancelados durante a separação.
- Valores são armazenados e calculados com `Decimal`; códigos são derivados de IDs gerados atomicamente pelo banco e possuem restrição única.
- Clientes com propostas são desativados em vez de removidos; produtos em processos ativos não podem ser excluídos.
