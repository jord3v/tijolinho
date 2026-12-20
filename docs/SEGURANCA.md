# Segurança do Guardei

Resumo do que a aplicação faz hoje e do que falta. A instância é
self-hosted: cada pessoa hospeda a sua, com os dados na própria
conta Cloudflare.

## Autenticação e sessão

- E-mail e senha, sem cadastro aberto: o setup cria o primeiro
  usuário e fecha (rota e API, inclusive contra setups simultâneos).
- Senha com **PBKDF2-HMAC-SHA256**, salt único de 16 bytes e 100 mil
  iterações (o máximo do WebCrypto dos Workers); as iterações ficam
  gravadas junto do hash para poder subir no futuro. Comparação em
  tempo constante; senha nunca em texto puro.
- Sessão **opaca e revogável**: token aleatório de 32 bytes, o banco
  guarda só o SHA-256 dele. Cookie `HttpOnly`, `SameSite=Lax` e
  `Secure` (relaxado apenas em `localhost` de desenvolvimento),
  expira em 7 dias e o logout revoga na hora. Sessões expiradas e
  tentativas de login antigas são limpas oportunisticamente.
- **Limite de tentativas** de login por e-mail+IP e por e-mail, com
  erro genérico que não revela se o e-mail existe (inclusive com
  verificação de hash descartável para não vazar pelo tempo).

## Autorização e dados

- Toda rota da API exige sessão, exceto health, bootstrap, setup
  (só sem usuário) e login. A identidade vem da sessão, nunca de
  campo enviado pelo cliente.
- **Isolamento por usuário** em todos os endpoints: desafios,
  depósitos (individual e lote), medalhas, visão geral e
  notificações só enxergam registros do próprio usuário; registro
  de outro usuário responde 404, sem confirmar que existe.
- Validação de entrada no servidor (zod) em todos os endpoints, com
  limites de tamanho/quantidade (lote de até 500 depósitos, até 100
  desafios por usuário, corpo da requisição com teto de 64 KB, data
  de depósito não futura).
- SQL sempre parametrizado (Drizzle); a interface não usa `v-html`
  com conteúdo do usuário.

## Transporte e headers

- API: CSP fechada (`default-src 'none'`), `no-store`, `nosniff`,
  `Referrer-Policy: no-referrer` e HSTS em HTTPS.
- HTML/assets: CSP da própria origem (permitindo só o badge oficial
  do Deploy to Cloudflare como imagem externa), `nosniff`,
  `X-Frame-Options: DENY` e HSTS em HTTPS.
- CSRF em camadas: cookie `SameSite=Lax`, conferência de `Origin`
  nas escritas e recusa de `Sec-Fetch-Site: cross-site`.
- Erros internos respondem mensagem genérica, sem stack trace.
- Nenhum segredo no repositório: o `database_id` do `wrangler.jsonc`
  é placeholder substituído pelo deploy de quem hospeda.

## O que falta (conhecido)

- **Recuperação de senha**: depende de provedor de e-mail
  configurado na instância; não é simulada. Quem hospeda pode
  redefinir o hash direto no D1.
- **Push/e-mail de notificações**: a central é dentro do app.
- **2FA**: não implementado; a senha forte + limite de tentativas é
  a proteção atual de login.
