-- Medalhas de economia: conquistas persistidas com a data do feito.
-- Migration aditiva: só cria a tabela nova, nenhum dado existente muda.
-- As medalhas são recalculadas do estado real dos depósitos (sacar pode
-- fazer a medalha voltar a secreta, como no Controle Financeiro Pessoal);
-- esta tabela guarda o que está conquistado agora, para detectar
-- desbloqueios novos no depósito e mostrar a data na galeria.

CREATE TABLE user_medals (
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  medal_id TEXT NOT NULL,
  earned_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, medal_id)
);

CREATE INDEX user_medals_user_idx ON user_medals (user_id);
