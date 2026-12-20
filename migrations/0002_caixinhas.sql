-- Caixinhas: segundo tipo de desafio, igual ao Controle Financeiro Pessoal.
-- Migration aditiva e compatível: as tabelas são reconstruídas só para
-- relaxar os CHECKs/NOT NULL que só serviam às 52 semanas (tipo, valor
-- inicial, data, posição até 52) e ganhar as colunas das caixinhas.
-- Todos os dados existentes são copiados linha a linha; nada é apagado.

CREATE TABLE challenges_new (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'weeks52' CHECK (type IN ('weeks52', 'boxes')),
  name TEXT NOT NULL,
  initial_amount_cents INTEGER CHECK (initial_amount_cents IS NULL OR initial_amount_cents > 0),
  start_date TEXT,
  deposit_weekday INTEGER CHECK (deposit_weekday IS NULL OR deposit_weekday BETWEEN 0 AND 6),
  deposit_count INTEGER CHECK (deposit_count IS NULL OR deposit_count BETWEEN 1 AND 500),
  notes_cents TEXT,
  difficulty TEXT CHECK (difficulty IS NULL OR difficulty IN ('facil', 'medio', 'dificil')),
  hide_completed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

INSERT INTO challenges_new (
  id, user_id, type, name, initial_amount_cents, start_date,
  deposit_weekday, deposit_count, notes_cents, difficulty,
  hide_completed, created_at, updated_at
)
SELECT
  id, user_id, type, name, initial_amount_cents, start_date,
  deposit_weekday, NULL, NULL, NULL, 0, created_at, updated_at
FROM challenges;

CREATE TABLE challenge_deposits_new (
  id TEXT PRIMARY KEY,
  challenge_id TEXT NOT NULL REFERENCES challenges_new (id) ON DELETE CASCADE,
  week_number INTEGER NOT NULL CHECK (week_number BETWEEN 1 AND 500),
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  due_date TEXT,
  completed_at INTEGER,
  created_at INTEGER NOT NULL
);

INSERT INTO challenge_deposits_new (
  id, challenge_id, week_number, amount_cents, due_date, completed_at, created_at
)
SELECT id, challenge_id, week_number, amount_cents, due_date, completed_at, created_at
FROM challenge_deposits;

DROP TABLE challenge_deposits;
DROP TABLE challenges;

ALTER TABLE challenges_new RENAME TO challenges;
ALTER TABLE challenge_deposits_new RENAME TO challenge_deposits;

CREATE INDEX challenges_user_idx ON challenges (user_id);
CREATE INDEX challenge_deposits_challenge_idx ON challenge_deposits (challenge_id);
CREATE UNIQUE INDEX challenge_deposits_challenge_week_idx ON challenge_deposits (challenge_id, week_number);
