# Frontend Estoca

Frontend em React 18, TypeScript, Vite e Tailwind CSS.

## Executar o projeto completo

Para iniciar frontend, API e PostgreSQL juntos via Docker, siga o [guia principal do projeto](../README.md).

## Desenvolvimento do frontend

Inicie primeiro o backend na porta `8000` seguindo as instruções de [backend/README.md](../backend/README.md). Depois, em um terminal nesta pasta:

```shell
npm install
npm run dev
```

Abra <http://localhost:5173>. O servidor Vite encaminha as chamadas da API ao backend local.

## Verificações

```shell
npm run typecheck
npm run build
```
