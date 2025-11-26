CREATE TABLE IF NOT EXISTS message_feedback (
    id SERIAL PRIMARY KEY,
    message_id VARCHAR(100),
    content TEXT,
    model VARCHAR(100),
    provider VARCHAR(100),
    feedback_type VARCHAR(20) NOT NULL,
    user_email VARCHAR(255),
    user_id VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_feedback_type ON message_feedback(feedback_type);
CREATE INDEX IF NOT EXISTS idx_feedback_model ON message_feedback(model);
CREATE INDEX IF NOT EXISTS idx_feedback_created ON message_feedback(created_at DESC);
