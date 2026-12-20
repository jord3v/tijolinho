# Changelog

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
