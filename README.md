# Guardei

Desafios para guardar dinheiro, um depósito de cada vez — na sua própria
instância. O Guardei é **self-hosted**: cada pessoa hospeda a sua cópia na
própria conta da Cloudflare e os dados ficam só com ela.

> O Guardei não guarda o dinheiro de ninguém. Você guarda no seu banco, do
> seu jeito, e usa o Guardei para planejar, marcar cada depósito e manter a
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
- Editar e excluir desafios.
- Conta com e-mail e senha, criada no primeiro acesso (setup). Não há
  cadastro aberto: a instância é sua.

Nos próximos passos: meta livre, simulação de rendimento e o botão
**Deploy to Cloudflare** para hospedar a sua instância com poucos cliques.

## Como rodar localmente

Pré-requisitos: Node.js 20 ou mais recente.

```bash
npm install
npm run dev
```

Isso compila a interface, aplica as migrations num banco D1 local e sobe o
Worker em <http://localhost:8787>. Na primeira abertura, o Guardei pede a
criação do primeiro usuário em `/setup`.

Outros comandos:

```bash
npm test          # testes automatizados
npm run typecheck # checagem de tipos (front e servidor)
npm run build     # build da interface em dist/
```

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
`wrangler.jsonc` é um placeholder que será provisionado pelo botão de
deploy numa parte posterior.

```
src/
  client/   interface (Vue)
  server/   API (Hono) e autenticação
  shared/   regras dos desafios e tipos compartilhados
migrations/ schema do banco D1
tests/      testes automatizados
```

## Licença

[MIT](LICENSE)
