# Arquitetura do Tijolinho

Um Worker só, na raiz do repositório, serve a interface e a API na
mesma origem. Quem hospeda clica em **Deploy to Cloudflare**, a
Cloudflare copia o repositório, provisiona o Worker e o banco D1 e
roda o script `deploy` do `package.json` (migrations pelo binding
`DB` + `wrangler deploy`). Não há segredos obrigatórios.

```
Navegador ──► Worker (src/server/index.ts)
                ├─ /api/*  ─► Hono (src/server/app.ts) ─► Drizzle ─► D1
                └─ resto   ─► assets da SPA (dist/, build do Vite)
```

## Pastas

```
src/
  client/   interface Vue 3 + TypeScript (Vite, Pinia, Router, Tailwind)
    views/        telas (login, setup, visão geral, desafios,
                  medalhas, notificações)
    components/   peças reutilizáveis (modal, sino, caixinha, toast)
    stores/       estado global (sessão, toasts, badge do sino)
  server/   API Hono + TypeScript
    app.ts          rotas e regras de acesso (todas isoladas por usuário)
    auth.ts         hash de senha e tokens de sessão
    medals.ts       definições e avaliação das medalhas (só no servidor)
    notifications.ts central de notificações (eventos e dedupe)
    schema.ts       tabelas Drizzle
    validation.ts   validação de entrada (zod) de todos os endpoints
    index.ts        entrada do Worker: API + assets + headers
  shared/   regras dos desafios e tipos usados dos dois lados
migrations/ schema do D1, em ordem, sempre aditivas
tests/      testes de API no runtime dos Workers (vitest + D1 local)
docs/       este documento e o de segurança
landing/    página de divulgação estática (fora do sistema e do
            bundle do Worker; quem faz deploy recebe só o app)
```

## Decisões

- **Dinheiro em centavos** (inteiro) no banco e na API; formatação
  pt-BR só na interface.
- **Depósito em lote transacional**: selecionar várias semanas ou
  caixinhas e depositar/sacar de uma vez é tudo ou nada (batch do D1
  com updates condicionais).
- **Medalhas recalculadas do estado real**: sacar pode fazer a
  medalha voltar a bloqueada. As definições vivem só no servidor;
  da bloqueada a API entrega apenas nome e ícone.
- **Central de notificações é a fonte do push**: medalha e desafio
  concluído empurram na hora do evento; vencimento, atraso e
  sequência em risco são sincronizados pelo cron diário do Worker
  (`0 12 * * *` UTC = 9h em America/Sao_Paulo) e empurrados mesmo
  com o app fechado. Dedupe por aparelho/notificação, rajada vira
  resumo e horário silencioso 22h–7h para avisos comuns.
- **PWA sem cache**: manifest + service worker só para push, clique
  com deep link e `pushsubscriptionchange` — nunca cacheia HTML,
  JS ou API, para um deploy novo nunca ficar preso em versão velha.
  Ícones PNG são gerados no build (`scripts/generate-icons.mjs`).
- **VAPID automático**: as chaves de push são geradas pela própria
  instância na primeira ativação e guardadas em `app_settings` no
  D1 dela — nenhum segredo obrigatório no deploy e nada no
  repositório. Se a chave mudar, os aparelhos se reinscrevem
  sozinhos ao abrir o app logado.
- **URL de production automática**: `wrangler.jsonc` declara
  `"workers_dev": true`, então o Deploy to Cloudflare já entrega a
  instância em
  `https://<nome-do-worker>.<subdomínio-da-conta>.workers.dev`
  (com sufixo no nome se já houver outro Worker igual na conta),
  sem habilitar nada manualmente em Domains & Routes.
- **Sem cadastro aberto**: a instância nasce com zero usuários, o
  setup cria o primeiro e fecha na rota e na API.
- **Só o sistema na instância**: raiz deslogada cai no login e não há
  landing dentro do app; a página de divulgação vive em
  `landing/index.html` e é publicada separadamente num projeto
  Cloudflare Pages (`tijolinho`, https://tijolinho-6ww.pages.dev)
  conectado a este repositório — push em `landing/` na `main`
  republica a página, sem tocar em nenhuma instância do sistema.
- **Navegação no padrão do Controle Financeiro Pessoal**: topo com
  logo, nome, sino e menu do usuário; navegação em pílulas no
  computador e barra inferior fixa com ícone + rótulo no celular.

## Como rodar e testar

Pré-requisitos: Node.js 20+.

```bash
npm install
npm run dev        # build + migrations locais + wrangler dev (localhost:8787)
npm test           # testes automatizados
npm run typecheck  # tipos do front e do servidor
npm run build      # build da interface em dist/
```

## Migrations

Arquivos numerados em `migrations/`, aplicados pelo script `deploy`
no deploy e por `npm run db:migrate:local` no desenvolvimento.
Migration nova é sempre aditiva (cria tabela/coluna, não apaga dado)
para a atualização de uma instância existente nunca perder registros.
