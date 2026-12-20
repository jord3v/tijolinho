-- Central de notificações: migration aditiva, só cria a tabela nova.
-- Avisos persistidos por usuário (medalha desbloqueada, desafio
-- concluído, depósito vencendo/atrasado, sequência em risco),
-- deduplicados por (user_id, dedupe_key) para não repetir o mesmo
-- aviso a cada abertura do app.

CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  href TEXT NOT NULL,
  dedupe_key TEXT NOT NULL,
  read_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX notifications_user_dedupe_idx ON notifications (user_id, dedupe_key);
CREATE INDEX notifications_user_created_idx ON notifications (user_id, created_at);
CREATE INDEX notifications_user_read_idx ON notifications (user_id, read_at);
