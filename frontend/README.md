# Estoca · Gestão de Estoque

Sistema web de **gestão de estoque, propostas orçamentárias e pedidos**, com um portal de acesso e telas próprias para cada tipo de usuário: **Gerente**, **Vendedor** e **Cliente**.

Tecnologias: Vite · React 18 · TypeScript · Tailwind CSS.

> Esta versão é **somente frontend**. Os dados de demonstração ficam no navegador (`localStorage`), então tudo funciona sem backend. Veja [Próximos passos](#próximos-passos) para ligar a uma API.

---

## Como executar

### 1. Pré-requisitos

- **Node.js 18 ou superior** (recomendado 20 LTS). Para conferir: `node -v`
- **npm** (já vem com o Node). Para conferir: `npm -v`

### 2. Instalar e rodar

Dentro da pasta do projeto (onde está o `package.json`):

```bash
npm install
npm run dev
```

O terminal mostra o endereço, normalmente **http://localhost:5173**. Abra no navegador.

### 3. Outros comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento com recarga automática |
| `npm run typecheck` | Só verifica os tipos do TypeScript |
| `npm run build` | Verifica os tipos e gera a versão de produção na pasta `dist/` |
| `npm run preview` | Serve a pasta `dist/` localmente para testar o build |

Opções úteis do servidor:

```bash
npm run dev -- --port 3000     # usar outra porta
npm run dev -- --host          # abrir para outros dispositivos da rede (ex.: testar no celular)
```

---

## Executar com Docker

Alternativa sem instalar o Node: basta ter o **Docker** (o Docker Compose já vem no Docker Desktop).

### Produção

```bash
docker compose up --build
```

Abra **http://localhost:8080**. Na primeira vez demora um pouco, porque a imagem instala as dependências e gera o build. Para parar, use `Ctrl+C`.

Para rodar em segundo plano e depois desligar:

```bash
docker compose up --build -d
docker compose down
```

Sem o Compose, apenas com o Docker:

```bash
docker build -t estoca .
docker run --rm -p 8080:80 estoca
```

### Desenvolvimento com recarga automática

```bash
docker compose --profile dev up dev
```

Abra **http://localhost:5173**. Ao editar os arquivos em `src/`, a página atualiza sozinha. As dependências ficam em um volume do Docker, então só a primeira subida demora.

### Observações

- A construção da imagem roda `npm run build`, que **confere os tipos antes de gerar o app**. Se houver erro de tipo, a construção para e mostra o erro no terminal.
- Portas usadas: `8080` (produção) e `5173` (desenvolvimento). Se alguma estiver ocupada, troque o número da esquerda em `docker-compose.yml` (por exemplo, `"3000:80"`) ou use `-p 3000:80` no `docker run`.
- Os dados de demonstração ficam no `localStorage` do navegador e são separados por endereço. Trocar entre `localhost:5173` e `localhost:8080` mostra dados independentes.

---

## Acesso por perfil

Ao abrir o sistema, a tela inicial pede para **escolher o perfil**. Cada perfil tem o seu próprio portal de login, com endereço direto:

| Perfil | Endereço direto | E-mail de demonstração | Senha |
| --- | --- | --- | --- |
| Gerente | `http://localhost:5173/#/entrar/gerente` | `marina@estoca.com.br` | `demo1234` |
| Vendedor | `http://localhost:5173/#/entrar/vendedor` | `rafael@estoca.com.br` | `demo1234` |
| Cliente | `http://localhost:5173/#/entrar/cliente` | `paulo@horizonte.com.br` | `demo1234` |

Os endereços acima usam a porta `5173` (`npm run dev` ou o perfil `dev` do Docker). Na versão de produção do Docker, troque por `8080`.

Em cada portal há o botão **Preencher** no quadro "Acesso de demonstração".

Regras do login:

- Cada portal só aceita e-mails do seu perfil. Entrar com o e-mail do vendedor no portal do gerente mostra um aviso com um atalho para o portal correto.
- Como não há backend, a senha só precisa ter 4 ou mais caracteres; quem identifica o usuário é o e-mail.
- Depois do login, o menu e as rotas mostram apenas o que aquele perfil pode usar. Abrir pelo endereço uma tela de outro perfil volta para o painel.
- Para trocar de perfil: botão **Sair** no menu lateral e escolha outro portal.

---

## Telas de cada perfil

| Tela | Gerente | Vendedor | Cliente |
| --- | :---: | :---: | :---: |
| Painel (indicadores e resumo do dia) | ✓ | ✓ | ✓ (Início) |
| Produtos (cadastrar, editar, excluir) | ✓ | consulta (Disponibilidade) | — |
| Estoque (entradas, saídas e histórico) | ✓ | — | — |
| Clientes | ✓ | ✓ | — |
| Propostas | ✓ todas | ✓ as suas (cria e envia) | ✓ as suas (aprova ou recusa) |
| Pedidos | ✓ todos (avança etapas e cancela) | ✓ os seus (avança etapas e cancela) | ✓ os seus (só acompanha) |
| Relatórios e exportação em CSV | ✓ | — | — |
| Notificações e busca rápida (`Ctrl/⌘ + K`) | ✓ | ✓ | ✓ |

---

## Roteiro de teste

### Por perfil (2 minutos cada)

**Gerente (Marina)**
1. No Painel, veja o resumo do dia, os indicadores e o gráfico de saídas dos últimos 30 dias.
2. Em **Pedem reposição**, clique em **Repor**: você vai direto para o Estoque com o produto escolhido.
3. Registre uma **entrada** e veja o saldo mudar antes de confirmar. Depois tente uma **saída maior que o saldo** para ver a validação.
4. Em **Relatórios**, baixe o CSV de estoque.

**Vendedor (Rafael)**
1. No Painel, veja a proposta aprovada pronta para virar pedido.
2. Em **Propostas → Nova proposta**, escolha um cliente, adicione produtos e envie.
3. Em **Disponibilidade**, consulte o saldo de qualquer produto.

**Cliente (Paulo, da Construtora Horizonte)**
1. No Início, veja a proposta que espera sua resposta.
2. Abra a proposta e aprove ou recuse.
3. Em **Meus pedidos**, acompanhe a linha do tempo de cada pedido.

### Fluxo completo, de ponta a ponta

1. **Cliente** (Paulo): abra a proposta PRP-0001 em *Minhas propostas* e clique em **Aprovar proposta**.
2. **Vendedor** (Rafael): no Painel, em *Prontas para virar pedido*, clique em **Converter**. O pedido é criado e o estoque dos itens baixa na hora.
3. **Gerente** (Marina): em *Estoque → Histórico*, veja as saídas do novo pedido. Em *Pedidos*, avance com **Saiu para entrega** e depois **Confirmar entrega**.
4. **Cliente** (Paulo): veja a linha do tempo avançar e as notificações no sino.

Para repetir o fluxo do zero, restaure os dados (veja abaixo).

---

## Regras de negócio implementadas

- A saída de estoque não pode ser maior que o saldo disponível.
- O saldo é atualizado automaticamente a cada movimentação, e todo movimento fica no histórico.
- A proposta só vira pedido se estiver **aprovada** e houver estoque de todos os itens.
- Ao converter, o estoque dos itens baixa. Ao **cancelar** um pedido em separação, o estoque volta e a proposta retorna para "aprovada".
- Um produto em propostas ou pedidos em andamento não pode ser excluído.
- Quando um item cruza o estoque mínimo, o gerente e o vendedor são avisados.
- Ao enviar, aprovar, recusar ou avançar etapas, o outro lado recebe uma notificação.

---

## Estrutura do projeto

```
src/
  components/
    ui.tsx            botões, selos, modal, avisos (toasts), cartões de indicadores
    Layout.tsx        menu lateral, notificações e busca rápida (Ctrl/⌘ + K)
    Charts.tsx        gráfico de área e barras
    OrderTimeline.tsx linha do tempo do pedido
  pages/
    Login.tsx         escolha de perfil e portal de login de cada perfil
    Dashboard.tsx     painel do gerente, do vendedor e do cliente
    Products.tsx · Stock.tsx · Customers.tsx · Proposals.tsx · Orders.tsx · Reports.tsx
  lib/
    store.tsx         estado da aplicação e regras de negócio
    roles.ts          textos e dados de cada perfil nos portais de login
    nav.ts            menu e rotas permitidas por perfil
    router.ts         roteador simples por hash (#/rota)
    types.ts · format.ts · csv.ts
  data/
    seed.ts           dados de demonstração
```

Na raiz do projeto, `Dockerfile`, `nginx.conf`, `.dockerignore` e `docker-compose.yml` cuidam da execução em contêiner.

As rotas usam `#` (por exemplo, `#/pedidos`). Por isso o resultado de `npm run build` funciona em qualquer hospedagem estática, sem configuração de redirecionamento.

---

## Dados de demonstração

Os dados ficam no `localStorage` do navegador, na chave `estoca:v1`. Para voltar ao estado inicial, use qualquer uma das opções:

- Na tela de escolha de perfil (depois de **Sair**), clique em **Restaurar dados de exemplo**.
- Ou, no console do navegador: `localStorage.removeItem("estoca:v1"); location.reload()`

---

## Solução de problemas

| Problema | O que fazer |
| --- | --- |
| `npm install` falha por rede | Confira a conexão. Em rede corporativa, configure o proxy do npm (`npm config set proxy ...`) ou o registro interno da empresa. |
| `Port 5173 is in use` | Use outra porta: `npm run dev -- --port 3000`. |
| Tela em branco ou dados estranhos depois de alterar o código | Restaure os dados de exemplo (seção anterior) e recarregue a página. |
| Fontes diferentes do esperado | As fontes vêm do Google Fonts. Sem internet, o sistema usa fontes parecidas do próprio computador. |
| Versão do Node antiga (`Unexpected token` ou erro do Vite) | Atualize para Node 18 ou superior. |
| `docker compose up` falha na etapa `npm run build` | O build confere os tipos; leia a mensagem de erro no terminal, corrija o arquivo indicado e rode de novo com `--build`. |
| `Cannot connect to the Docker daemon` | Abra o Docker Desktop (ou inicie o serviço do Docker) e tente novamente. |
| Recarga automática não funciona no modo `dev` do Docker | Confirme que subiu com `--profile dev` e que acessa `localhost:5173`; em Windows, mantenha o projeto dentro do WSL ou de uma pasta compartilhada com o Docker. |

---

## Próximos passos

Para ligar a um backend (por exemplo, em Python), o ponto de troca é o `src/lib/store.tsx`: cada ação (`saveProduct`, `moveStock`, `convertProposal` etc.) passa a chamar a API, e as telas continuam como estão. A autenticação também sairia de lá: hoje o login só procura o e-mail na lista de demonstração.

Itens marcados como **Futuros** no relatório do projeto (aplicativo mobile, pagamentos, integração com transportadoras) e a exportação em PDF não estão incluídos.
#   E s t o c a  
 