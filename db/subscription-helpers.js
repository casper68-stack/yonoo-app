import pkg from 'pg';
import { randomUUID } from 'crypto';
const { Pool } = pkg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

export async function getOrCreateUser(email) {
  const client = await pool.connect();
  try {
    let result = await client.query('SELECT * FROM users WHERE email = $1', [email]);
    
    if (result.rows.length === 0) {
      // Generate unique token for new user
      const token = randomUUID();
      
      result = await client.query(
        'INSERT INTO users (email, tier, token) VALUES ($1, $2, $3) RETURNING *',
        [email, 'free', token]
      );
    }
    
    return result.rows[0];
  } finally {
    client.release();
  }
}

export async function updateUserTier(userId, tier) {
  const client = await pool.connect();
  try {
    await client.query(
      'UPDATE users SET tier = $1, updated_at = NOW() WHERE id = $2',
      [tier, userId]
    );
  } finally {
    client.release();
  }
}

export async function getOrCreateUsage(userId) {
  const client = await pool.connect();
  const today = new Date().toISOString().slice(0, 10);
  
  try {
    let result = await client.query(
      'SELECT * FROM usage WHERE user_id = $1 AND date = $2',
      [userId, today]
    );
    
    if (result.rows.length === 0) {
      result = await client.query(
        'INSERT INTO usage (user_id, date, messages_used, tokens_used, images_generated) VALUES ($1, $2, 0, 0, 0) RETURNING *',
        [userId, today]
      );
    }
    
    return result.rows[0];
  } finally {
    client.release();
  }
}

export async function incrementUsage(userId, { messages = 0, tokens = 0, images = 0 }) {
  const client = await pool.connect();
  const today = new Date().toISOString().slice(0, 10);
  
  try {
    // First ensure row exists
    await getOrCreateUsage(userId);
    
    // Then increment
    await client.query(
      `UPDATE usage 
       SET messages_used = messages_used + $1,
           tokens_used = tokens_used + $2,
           images_generated = images_generated + $3
       WHERE user_id = $4 AND date = $5`,
      [messages, tokens, images, userId, today]
    );
  } finally {
    client.release();
  }
}

export async function verifyUserToken(email, token) {
  const client = await pool.connect();
  try {
    const result = await client.query(
      'SELECT * FROM users WHERE email = $1 AND token = $2',
      [email, token]
    );
    
    return result.rows.length > 0 ? result.rows[0] : null;
  } finally {
    client.release();
  }
}

// Check if user has remaining daily chats based on their tier
export async function checkDailyLimit(userId, tier, tierLimits) {
  const client = await pool.connect();
  const today = new Date().toISOString().slice(0, 10);
  
  try {
    // Get today's usage
    const usageResult = await client.query(
      'SELECT messages_used FROM usage WHERE user_id = $1 AND date = $2',
      [userId, today]
    );
    
    const messagesUsed = usageResult.rows.length > 0 ? usageResult.rows[0].messages_used : 0;
    const limit = tierLimits[tier]?.messagesPerDay || tierLimits.free.messagesPerDay;
    
    // -1 means unlimited
    if (limit === -1) {
      return { allowed: true, remaining: -1, used: messagesUsed, limit: -1 };
    }
    
    const remaining = Math.max(0, limit - messagesUsed);
    
    return {
      allowed: messagesUsed < limit,
      remaining: remaining,
      used: messagesUsed,
      limit: limit
    };
  } finally {
    client.release();
  }
}

// Backfill tokens for existing users
export async function backfillTokens() {
  const client = await pool.connect();
  try {
    // Find all users without tokens
    const result = await client.query(
      'SELECT id FROM users WHERE token IS NULL'
    );
    
    // Generate tokens for each
    for (const row of result.rows) {
      const token = randomUUID();
      await client.query(
        'UPDATE users SET token = $1 WHERE id = $2',
        [token, row.id]
      );
    }
    
    console.log(`✓ Backfilled tokens for ${result.rows.length} users`);
  } finally {
    client.release();
  }
}

export { pool };
