import pkg from 'pg';
import { randomBytes, scrypt, timingSafeEqual } from 'crypto';
import { promisify } from 'util';
import { randomUUID } from 'crypto';

const { Pool } = pkg;
const scryptAsync = promisify(scrypt);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Password hashing
async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const buf = await scryptAsync(password, salt, 64);
  return `${buf.toString('hex')}.${salt}`;
}

async function comparePasswords(supplied, stored) {
  if (!stored) return false;
  const [hashed, salt] = stored.split('.');
  if (!hashed || !salt) return false;
  const hashedBuf = Buffer.from(hashed, 'hex');
  const suppliedBuf = await scryptAsync(supplied, salt, 64);
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

// User registration
export async function registerUser(email, password, name = null) {
  const client = await pool.connect();
  try {
    // Check if user already exists
    const existing = await client.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    
    if (existing.rows.length > 0) {
      const user = existing.rows[0];
      // If user exists but has no password, allow setting password (migration from token-only)
      if (!user.password_hash) {
        const passwordHash = await hashPassword(password);
        const verificationToken = randomUUID();
        
        const result = await client.query(
          `UPDATE users SET password_hash = $1, name = COALESCE($2, name), verification_token = $3, updated_at = NOW() 
           WHERE id = $4 RETURNING id, email, name, tier, email_verified, created_at`,
          [passwordHash, name, verificationToken, user.id]
        );
        return { user: result.rows[0], isNew: false };
      }
      throw new Error('Email already registered');
    }
    
    // Create new user
    const passwordHash = await hashPassword(password);
    const token = randomUUID();
    const verificationToken = randomUUID();
    
    const result = await client.query(
      `INSERT INTO users (email, password_hash, name, tier, token, verification_token, email_verified) 
       VALUES ($1, $2, $3, 'free', $4, $5, FALSE) 
       RETURNING id, email, name, tier, email_verified, created_at`,
      [email.toLowerCase(), passwordHash, name, token, verificationToken]
    );
    
    return { user: result.rows[0], isNew: true, verificationToken };
  } finally {
    client.release();
  }
}

// User login
export async function loginUser(email, password) {
  const client = await pool.connect();
  try {
    const result = await client.query(
      'SELECT * FROM users WHERE email = $1',
      [email.toLowerCase()]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Invalid email or password');
    }
    
    const user = result.rows[0];
    
    if (!user.password_hash) {
      throw new Error('Please set a password for your account');
    }
    
    const isValid = await comparePasswords(password, user.password_hash);
    
    if (!isValid) {
      throw new Error('Invalid email or password');
    }
    
    // Return user without password hash
    const { password_hash, verification_token, reset_token, reset_token_expires, ...safeUser } = user;
    return safeUser;
  } finally {
    client.release();
  }
}

// Session management
export async function createSession(userId, userAgent = null, ipAddress = null) {
  const client = await pool.connect();
  try {
    const sessionId = randomUUID();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
    
    await client.query(
      `INSERT INTO sessions (session_id, user_id, expires_at, user_agent, ip_address) 
       VALUES ($1, $2, $3, $4, $5)`,
      [sessionId, userId, expiresAt, userAgent, ipAddress]
    );
    
    return { sessionId, expiresAt };
  } finally {
    client.release();
  }
}

export async function validateSession(sessionId) {
  const client = await pool.connect();
  try {
    const result = await client.query(
      `SELECT u.id, u.email, u.name, u.tier, u.email_verified, u.created_at, u.token
       FROM sessions s 
       JOIN users u ON s.user_id = u.id 
       WHERE s.session_id = $1 AND s.expires_at > NOW()`,
      [sessionId]
    );
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return result.rows[0];
  } finally {
    client.release();
  }
}

export async function destroySession(sessionId) {
  const client = await pool.connect();
  try {
    await client.query('DELETE FROM sessions WHERE session_id = $1', [sessionId]);
  } finally {
    client.release();
  }
}

export async function destroyAllUserSessions(userId) {
  const client = await pool.connect();
  try {
    await client.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
  } finally {
    client.release();
  }
}

// Password reset
export async function generatePasswordResetToken(email) {
  const client = await pool.connect();
  try {
    const result = await client.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    
    if (result.rows.length === 0) {
      // Don't reveal if email exists
      return null;
    }
    
    const resetToken = randomUUID();
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    
    await client.query(
      'UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE email = $3',
      [resetToken, expires, email.toLowerCase()]
    );
    
    return resetToken;
  } finally {
    client.release();
  }
}

export async function resetPassword(resetToken, newPassword) {
  const client = await pool.connect();
  try {
    const result = await client.query(
      'SELECT id FROM users WHERE reset_token = $1 AND reset_token_expires > NOW()',
      [resetToken]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Invalid or expired reset token');
    }
    
    const passwordHash = await hashPassword(newPassword);
    
    await client.query(
      `UPDATE users SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL, updated_at = NOW() 
       WHERE id = $2`,
      [passwordHash, result.rows[0].id]
    );
    
    // Destroy all sessions for security
    await client.query('DELETE FROM sessions WHERE user_id = $1', [result.rows[0].id]);
    
    return true;
  } finally {
    client.release();
  }
}

// Get user by ID
export async function getUserById(userId) {
  const client = await pool.connect();
  try {
    const result = await client.query(
      'SELECT id, email, name, tier, email_verified, token, created_at FROM users WHERE id = $1',
      [userId]
    );
    return result.rows[0] || null;
  } finally {
    client.release();
  }
}

// Cleanup expired sessions (run periodically)
export async function cleanupExpiredSessions() {
  const client = await pool.connect();
  try {
    const result = await client.query('DELETE FROM sessions WHERE expires_at < NOW()');
    return result.rowCount;
  } finally {
    client.release();
  }
}
