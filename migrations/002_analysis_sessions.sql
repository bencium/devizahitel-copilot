-- Analysis session persistence
CREATE TABLE analysis_sessions (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    analysis_json TEXT NOT NULL,
    analysis_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'completed',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_analysis_sessions_created_at ON analysis_sessions(created_at);

CREATE TRIGGER update_analysis_sessions_updated_at
    AFTER UPDATE ON analysis_sessions FOR EACH ROW
    WHEN OLD.updated_at = NEW.updated_at
BEGIN
    UPDATE analysis_sessions SET updated_at = datetime('now') WHERE id = NEW.id;
END;
