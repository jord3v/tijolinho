# Changelog

## Não lançado

- Landing de divulgação restaurada para a versão completa (hero,
  mock com cédulas reais, os dois desafios, depositar/sacar em
  massa, visão geral, medalhas secretas com nomes em cinza, central
  de notificações, self-host em 3 passos e privacidade), com o
  PiggyBank oficial do Lucide no topo, rodapé e favicon.
- Landing de divulgação publicada em Cloudflare Pages separado
  (<https://guardei-b6p.pages.dev>, projeto `guardei` conectado a
  este repositório): push em `landing/` na `main` republica a
  página automaticamente. O sistema continua sem landing — quem
  faz deploy recebe só o app.
- Navegação igual à do Controle Financeiro Pessoal: topo com logo,
  nome do app, sino e menu do usuário; pílulas no computador e barra
  inferior fixa com ícone + rótulo no celular.
- Landing fora do sistema: quem faz deploy recebe só o app (setup,
  login, Visão geral). A página de divulgação, com o botão oficial
  Deploy to Cloudflare, vive em `landing/index.html` no repositório,
  para publicar separadamente (ex.: GitHub Pages).

## v1.0.0 — 20 de dezembro de 2026

Primeira versão marcada do Guardei.

- Desafios de **52 semanas** e **caixinhas** com as notas reais do
  real, seleção múltipla para depositar e sacar em massa, visão
  geral e filtro de ocultar depositadas.
- **42 medalhas de economia** com requisitos ocultos: bloqueada
  aparece em cinza (nome e ícone), conquistada revela o feito e a
  data. Sacar recalcula tudo.
- **Central de notificações**: sino com badge, painel de recentes e
  histórico — medalha desbloqueada, desafio concluído, depósito
  vencendo/atrasado e sequência em risco, sem spam.
- Landing enxuta, login e setup profissionais e botão oficial
  **Deploy to Cloudflare** (self-hosted, sem segredos obrigatórios).
- Revisão de arquitetura e segurança: headers também no HTML, teto
  de corpo nas requisições, limpeza de sessões/tentativas antigas,
  limites por usuário e documentação em `docs/`.
