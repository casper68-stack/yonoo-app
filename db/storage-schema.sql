CREATE TABLE IF NOT EXISTS stored_files (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  family_id INTEGER REFERENCES family_groups(id) ON DELETE SET NULL,
  object_path VARCHAR(500) NOT NULL UNIQUE,
  filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100),
  size_bytes BIGINT NOT NULL,
  visibility VARCHAR(20) DEFAULT 'private',
  ai_tags JSONB DEFAULT '[]'::jsonb,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversation_files (
  id SERIAL PRIMARY KEY,
  conversation_id VARCHAR(255) NOT NULL,
  file_id INTEGER NOT NULL REFERENCES stored_files(id) ON DELETE CASCADE,
  attached_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stored_files_user ON stored_files(user_id);
CREATE INDEX IF NOT EXISTS idx_stored_files_family ON stored_files(family_id);
CREATE INDEX IF NOT EXISTS idx_stored_files_visibility ON stored_files(visibility);
CREATE INDEX IF NOT EXISTS idx_conversation_files_conv ON conversation_files(conversation_id);
CREATE INDEX IF NOT EXISTS idx_conversation_files_file ON conversation_files(file_id);

-- Generated videos table for permanent storage mapping
CREATE TABLE IF NOT EXISTS generated_videos (
  id SERIAL PRIMARY KEY,
  video_id VARCHAR(255) NOT NULL UNIQUE,
  object_path VARCHAR(500) NOT NULL,
  prompt TEXT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  size_bytes BIGINT,
  duration_seconds INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_generated_videos_video_id ON generated_videos(video_id);
CREATE INDEX IF NOT EXISTS idx_generated_videos_user ON generated_videos(user_id);
