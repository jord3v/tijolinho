# Tijolinho

**Construa sua reserva, um tijolinho por vez.**

O Tijolinho transforma guardar dinheiro em desafio: cada depósito é um
tijolinho na construção da sua reserva — semana a semana ou caixinha a
caixinha. É **self-hosted**: você hospeda a sua própria instância na sua
conta da Cloudflare, e os seus dados ficam só com você.

🌐 Página do projeto: <https://tijolinho-6ww.pages.dev>

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/jord3v/tijolinho)

> O Tijolinho não guarda o seu dinheiro: você guarda no seu banco, do seu
> jeito, e registra cada depósito aqui para planejar, acompanhar e manter
> a motivação.

## O que faz

- **Desafio de 52 semanas** — você informa o valor inicial; na semana 1
  guarda esse valor, na semana 2 o dobro, e assim por diante (começando
  com R$ 15, são R$ 20.670 ao fim do ano), com as semanas agrupadas por
  mês e a composição em cédulas de cada depósito.
- **Desafio das caixinhas** — depósitos sorteados com as notas reais do
  real (R$ 2 a R$ 200): você escolhe a quantidade, as cédulas e o nível
  (fácil, médio ou difícil), com opção de ocultar as já depositadas.
- **Seleção múltipla** — toque em várias semanas/caixinhas e deposite (ou
  saque) de uma vez, com confirmação.
- **Visão geral** — quanto já guardou, quanto falta, próximo depósito e
  depósitos recentes.
- **42 medalhas de economia secretas** — requisitos ocultos, calculadas
  dos seus depósitos reais; a bloqueada aparece em cinza e a conquistada
  revela o feito e a data.
- **Central de notificações + push no celular** — medalha desbloqueada e
  desafio concluído na hora; depósito vencendo/atrasado e sequência em
  risco no aviso diário das 9h (horário de São Paulo), mesmo com o app
  fechado.
- **PWA instalável** — salve na tela inicial e use como aplicativo.
- **Self-hosted** — sua instância, seus dados, sem cadastro aberto e sem
  segredos para configurar.

## Instalação

Pré-requisitos: uma conta gratuita no [GitHub](https://github.com) e uma
na [Cloudflare](https://www.cloudflare.com) (dá para criar as duas no
caminho). Nada para instalar no seu computador.

1. **Clique no botão Deploy to Cloudflare** acima (ou na
   [página do projeto](https://tijolinho-6ww.pages.dev)).
2. **Entre com suas contas** do GitHub e da Cloudflare — ou crie as contas
   gratuitas se ainda não tiver.
3. **Confirme o deploy.** A Cloudflare clona este repositório para a sua
   conta, provisiona o Worker e o banco D1 e aplica as migrations. A URL
   já nasce ativa, no padrão
   `https://tijolinho.<subdomínio-da-sua-conta>.workers.dev` (com sufixo no
   nome se já houver outro Worker igual na conta) — sem habilitar nada
   manualmente. Nenhum segredo para configurar.
4. **Abra a URL e faça o setup**: crie o primeiro usuário (nome, e-mail e
   senha). Depois disso o setup fecha — a instância é só sua, sem
   cadastro aberto.
5. **No celular**, aceite o convite para salvar na tela inicial (no
   iPhone: Compartilhar → Adicionar à Tela de Início e abra pelo ícone) e
   ative as notificações em **sino → Avisos no celular**.

Pronto: crie seu primeiro desafio e deposite o primeiro tijolinho. 🧱

## Atualizar sua instância

Sua instância segue o repositório clonado na sua conta, não este. Para
atualizar: no GitHub, abra o seu clone e clique em **Sync fork** para
sincronizar com este repositório. O build na Cloudflare redeploya sozinho,
aplica as migrations novas e preserva os seus dados.

## Desenvolvimento local

Pré-requisito: Node.js 20 ou mais recente.

```bash
npm install
npm run dev
```

Isso compila a interface, aplica as migrations num banco D1 local e sobe
o Worker em <http://localhost:8787>. Na primeira abertura, o Tijolinho
pede a criação do primeiro usuário em `/setup`.

```bash
npm test          # testes automatizados
npm run typecheck # checagem de tipos (front e servidor)
npm run build     # build da interface em dist/
```

Estrutura: um Worker só serve a interface (Vue 3 + TypeScript + Vite +
Pinia + Router, Tailwind) e a API (Hono + TypeScript) na mesma origem,
com Drizzle ORM sobre Cloudflare D1.

```
src/
  client/   interface (Vue)
  server/   API (Hono) e autenticação
  shared/   regras dos desafios e tipos compartilhados
migrations/ schema do banco D1
tests/      testes automatizados
landing/    página de divulgação (fora do sistema)
```

A landing em [`landing/index.html`](landing/index.html) é a página pública
do projeto, publicada separadamente no Cloudflare Pages — quem faz deploy
recebe só o sistema, sem landing dentro da instância. Alterar a landing e
dar push na `main` republica a página automaticamente.

## Segurança e privacidade

Senha com hash forte e salt único, sessão opaca e revogável, limite de
tentativas de login e isolamento total entre usuários. Como cada pessoa
hospeda a própria instância, não existe banco central com os dados de
todo mundo. Detalhes em [docs/SEGURANCA.md](docs/SEGURANCA.md) e
[docs/ARQUITETURA.md](docs/ARQUITETURA.md); versões em
[CHANGELOG.md](CHANGELOG.md).

## Licença

[MIT](LICENSE)
