-- Imported conversations from external AI platforms
CREATE TABLE IF NOT EXISTS imported_conversations (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    source_provider VARCHAR(50) NOT NULL CHECK (source_provider IN ('chatgpt', 'claude', 'gemini', 'perplexity', 'other')),
    external_id VARCHAR(255),
    title VARCHAR(500),
    created_at TIMESTAMP,
    imported_at TIMESTAMP DEFAULT NOW(),
    message_count INTEGER DEFAULT 0,
    metadata JSONB,
    UNIQUE(user_id, source_provider, external_id)
);

-- Imported messages within conversations
CREATE TABLE IF NOT EXISTS imported_messages (
    id SERIAL PRIMARY KEY,
    conversation_id INTEGER REFERENCES imported_conversations(id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    created_at TIMESTAMP,
    model VARCHAR(100),
    metadata JSONB
);

-- Import jobs to track bulk imports
CREATE TABLE IF NOT EXISTS import_jobs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    source_provider VARCHAR(50) NOT NULL,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    total_conversations INTEGER DEFAULT 0,
    imported_conversations INTEGER DEFAULT 0,
    skipped_duplicates INTEGER DEFAULT 0,
    error_message TEXT,
    started_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP
);

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_imported_conversations_user ON imported_conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_imported_conversations_provider ON imported_conversations(source_provider);
CREATE INDEX IF NOT EXISTS idx_imported_conversations_created ON imported_conversations(created_at);
CREATE INDEX IF NOT EXISTS idx_imported_messages_conversation ON imported_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_import_jobs_user ON import_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_import_jobs_status ON import_jobs(status);
