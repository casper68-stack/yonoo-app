-- Family Groups table (for Family Plan subscribers)
CREATE TABLE IF NOT EXISTS family_groups (
    id SERIAL PRIMARY KEY,
    admin_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    invite_code VARCHAR(50) UNIQUE NOT NULL,
    max_members INTEGER DEFAULT 5,
    stripe_subscription_id VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Add family_group_id to users table if not exists
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'users' AND column_name = 'family_group_id'
    ) THEN
        ALTER TABLE users ADD COLUMN family_group_id INTEGER REFERENCES family_groups(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Add is_family_admin to users table if not exists
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'users' AND column_name = 'is_family_admin'
    ) THEN
        ALTER TABLE users ADD COLUMN is_family_admin BOOLEAN DEFAULT FALSE;
    END IF;
END $$;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_family_groups_admin ON family_groups(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_family_groups_invite ON family_groups(invite_code);
CREATE INDEX IF NOT EXISTS idx_users_family_group ON users(family_group_id);
