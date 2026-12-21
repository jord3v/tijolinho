# Tijolinho

Construa sua reserva um depósito por vez — cada depósito é um
tijolinho. Desafios de 52 semanas e caixinhas na sua própria instância. O Tijolinho é **self-hosted**: cada pessoa hospeda a sua cópia na
própria conta da Cloudflare e os dados ficam só com ela.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/jord3v/tijolinho)

## Hospede a sua instância

1. Clique no botão **Deploy to Cloudflare** acima. Se ainda não tiver,
   crie as contas gratuitas do GitHub e da Cloudflare no caminho.
2. A Cloudflare copia este repositório para a sua conta, provisiona o
   Worker e o banco D1 e aplica as migrations (pelo script `deploy` do
   `package.json`, usando o binding `DB`). Não há segredos obrigatórios
   para configurar.
3. Abra a URL da sua instância e faça o setup: crie o primeiro usuário
   (nome, e-mail e senha). Depois disso o setup fecha — sem cadastro
   aberto, a instância é só sua.

### Qual é a URL da minha instância?

A URL já nasce ativa (o `wrangler.jsonc` declara
`"workers_dev": true`, então não precisa habilitar nada em
Domains & Routes depois do deploy). Ela segue o padrão:

```
https://<nome-do-worker>.<subdomínio-da-sua-conta>.workers.dev
```

O nome do Worker é `tijolinho`; se já existir outro Worker com esse
nome na sua conta, a Cloudflare acrescenta um sufixo (ex.:
`tijolinho2.<subdomínio>.workers.dev`) — por isso o nome exato só dá
para confirmar ao fim do deploy, na tela de sucesso, ou em
Workers & Pages → seu Worker → Domains & Routes.

### No celular (PWA e notificações)

O Tijolinho é instalável: ao abrir no celular logado, ele sugere
salvar na tela inicial (Android mostra o botão de instalar; iPhone
mostra o passo Compartilhar → Adicionar à Tela de Início). Depois
de instalado, ative **Notificações no celular** na central de
notificações (sino → Avisos no celular): medalha desbloqueada e
desafio concluído avisam na hora; depósito vencendo/atrasado e
sequência em risco avisam no cron diário das 9h (horário de São
Paulo), mesmo com o app fechado. No iPhone, as notificações só
funcionam com o app salvo na Tela de Início. Não há nenhum segredo
para configurar: as chaves de push (VAPID) são geradas pela própria
instância na primeira ativação e ficam guardadas no banco dela.

Quem faz deploy recebe **só o sistema**: instância nova abre no setup,
depois deslogado abre no login e logado na Visão geral. Não há landing
dentro da instância.

## Página de divulgação (landing)

A landing do projeto está publicada em
<https://tijolinho-6ww.pages.dev>, num projeto **Cloudflare Pages**
separado (projeto `tijolinho`), com o botão oficial **Deploy to
Cloudflare** — é a página para mostrar o Tijolinho e mandar a pessoa
para o deploy da própria instância.

O fonte dela fica em [`landing/index.html`](landing/index.html), fora
do sistema e do bundle do Worker: um arquivo estático
autossuficiente. Quem hospeda a própria instância não recebe nem
serve essa página.

### Como atualizar a landing

O projeto Pages está conectado a este repositório (branch `main`,
pasta de saída `landing`, sem comando de build). Para atualizar a
página, basta alterar `landing/index.html` e fazer push na `main`:
a Cloudflare republica o Pages automaticamente quando algo em
`landing/` muda. Pushes que não tocam em `landing/` não geram novo
deploy da landing. Para republicar sem mudança de código, use
Workers & Pages → `tijolinho` → Create deployment no painel da
Cloudflare.

> O Tijolinho não guarda o dinheiro de ninguém. Você guarda no seu banco, do
> seu jeito, e usa o Tijolinho para planejar, marcar cada depósito e manter a
> motivação.

## O que tem hoje

- **Desafio de 52 semanas**: você informa o valor inicial e o dia da semana
  do depósito; na semana 1 guarda o valor inicial, na semana 2 o dobro, e
  assim por diante. Com valor inicial de R$ 15,00, por exemplo, são
  R$ 20.670,00 ao final do ano.
- **Desafio das caixinhas**: você escolhe quantos depósitos, quais cédulas
  podem ser sorteadas (R$ 2 a R$ 200) e o nível (fácil, médio ou difícil);
  cada caixinha é uma nota real para tocar e guardar, com opção de ocultar
  as já depositadas.
- Marcar cada depósito, acompanhar progresso, quanto falta e qual é o
  próximo depósito.
- **Seleção múltipla**: toque nas semanas/caixinhas para selecionar
  várias e depositar (ou sacar) de uma vez, com confirmação.
- **Medalhas de economia** com requisitos ocultos: 42 conquistas
  calculadas dos depósitos reais; a bloqueada aparece em cinza e a
  conquistada revela o feito e a data. Sacar recalcula tudo.
- **Central de notificações**: sino com badge e histórico — medalha
  desbloqueada, desafio concluído, depósito vencendo ou atrasado.
- Editar e excluir desafios.
- Conta com e-mail e senha, criada no primeiro acesso (setup). Não há
  cadastro aberto: a instância é sua.

Nos próximos passos: meta livre e simulação de rendimento.

## Como rodar localmente

Pré-requisitos: Node.js 20 ou mais recente.

```bash
npm install
npm run dev
```

Isso compila a interface, aplica as migrations num banco D1 local e sobe o
Worker em <http://localhost:8787>. Na primeira abertura, o Tijolinho pede a
criação do primeiro usuário em `/setup`.

Outros comandos:

```bash
npm test          # testes automatizados
npm run typecheck # checagem de tipos (front e servidor)
npm run build     # build da interface em dist/
```

## Arquitetura e segurança

Detalhes em [docs/ARQUITETURA.md](docs/ARQUITETURA.md) e
[docs/SEGURANCA.md](docs/SEGURANCA.md). Versões em
[CHANGELOG.md](CHANGELOG.md).

## Segurança

- Senhas com hash PBKDF2-HMAC-SHA256 e salt único por usuário (100 mil
  iterações, o máximo do WebCrypto dos Workers); a senha nunca é guardada
  em texto puro.
- Sessão opaca e revogável no servidor; o banco guarda só o hash do token.
  Cookie `HttpOnly`, `SameSite=Lax` e `Secure` (relaxado apenas em
  `localhost` de desenvolvimento). A sessão expira em 7 dias e o logout a
  revoga na hora.
- Limite de tentativas de login por e-mail/IP, com mensagem de erro
  genérica que não revela se o e-mail existe.
- Cada usuário só acessa os próprios desafios; todas as rotas da API são
  protegidas, exceto setup (só quando ainda não há usuário), login e health.
- Validação de entrada no servidor em todos os endpoints e headers de
  segurança nas respostas da API.

### Pendência conhecida: recuperação de senha

Ainda não há fluxo de “esqueci minha senha”, porque ele depende de um
provedor de e-mail configurado na instância. Por enquanto, guarde bem a sua
senha. Se esquecer, quem hospeda pode redefinir o hash direto no banco D1.

## Estrutura

Um Worker só na raiz serve a interface (Vue 3 + TypeScript + Vite + Pinia +
Router, Tailwind) e a API (Hono + TypeScript) na mesma origem, com Drizzle
ORM sobre Cloudflare D1. Sem segredos obrigatórios: o `database_id` no
`wrangler.jsonc` é um placeholder que o botão **Deploy to Cloudflare**
substitui pelo D1 provisionado na conta de quem hospeda.

```
src/
  client/   interface (Vue)
  server/   API (Hono) e autenticação
  shared/   regras dos desafios e tipos compartilhados
migrations/ schema do banco D1
tests/      testes automatizados
landing/    página de divulgação (fora do sistema, ver acima)
```

## Licença

[MIT](LICENSE)
