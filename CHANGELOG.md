# Changelog

## Não lançado (v1.1.0)

- **README refeito**: apresentação do projeto, o que faz em lista curta e
  instalação em passos sucintos (Deploy to Cloudflare → contas →
  confirmar o deploy → setup do primeiro usuário → salvar na tela
  inicial e ativar notificações), além de como atualizar a instância e
  rodar localmente.
- A tag/release **v1.0.0** da época em que o projeto se chamava Guardei
  foi arquivada (removida do GitHub); o histórico dela segue registrado
  abaixo.

- **Novo nome: Tijolinho** (antes Guardei) — construir a reserva um
  depósito por vez. Nome trocado em tudo: interface, landing,
  repositório, Worker, banco e ícones (BrickWall oficial do Lucide
  no lugar do porquinho, com terracota discreto como assinatura da
  marca). A medalha "Cofrinho cheio" virou "Primeira parede".

- **PWA instalável + notificações no celular**: manifest, ícones e
  service worker (sem cache de HTML/JS/API, para deploy nunca ficar
  preso em versão velha); convite discreto para salvar na tela
  inicial (Android com botão de instalar, iPhone com instruções);
  Web Push a partir da central de notificações — medalha e desafio
  concluído na hora, vencimento/atraso/sequência pelo cron diário
  das 9h (America/Sao_Paulo), horário silencioso 22h–7h, dedupe por
  aparelho e rajada virando resumo. As chaves VAPID são geradas
  automaticamente pela instância e guardadas no banco dela: nenhum
  segredo novo para configurar no deploy.
- **URL `workers.dev` automática no deploy**: `wrangler.jsonc` agora
  declara `"workers_dev": true`, então a URL de production já nasce
  ativa após o Deploy to Cloudflare, sem habilitar manualmente em
  Domains & Routes. Padrão documentado no README e na landing
  (`https://<nome-do-worker>.<subdomínio-da-conta>.workers.dev`, com
  sufixo se o nome já existir na conta).

- Landing de divulgação restaurada para a versão completa (hero,
  mock com cédulas reais, os dois desafios, depositar/sacar em
  massa, visão geral, medalhas secretas com nomes em cinza, central
  de notificações, self-host em 3 passos e privacidade), com o
  PiggyBank oficial do Lucide no topo, rodapé e favicon
  (ícone da época, antes da renomeação para Tijolinho).
- Landing de divulgação publicada em Cloudflare Pages separado
  (<https://guardei-b6p.pages.dev> na época, projeto `guardei`
  conectado a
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

Primeira versão marcada, ainda com o nome Guardei.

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
