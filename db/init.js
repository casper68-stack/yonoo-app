import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { backfillTokens } from './subscription-helpers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { Pool } = pg;

export async function initializeDatabase() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
  });

  try {
    const waitlistSchemaPath = path.join(__dirname, 'schema.sql');
    const waitlistSchema = fs.readFileSync(waitlistSchemaPath, 'utf8');
    await pool.query(waitlistSchema);
    console.log('✓ Waitlist schema initialized');
    
    const subscriptionSchemaPath = path.join(__dirname, 'subscription-schema.sql');
    const subscriptionSchema = fs.readFileSync(subscriptionSchemaPath, 'utf8');
    await pool.query(subscriptionSchema);
    console.log('✓ Subscription schema initialized');
    
    const familySchemaPath = path.join(__dirname, 'family-schema.sql');
    const familySchema = fs.readFileSync(familySchemaPath, 'utf8');
    await pool.query(familySchema);
    console.log('✓ Family schema initialized');
    
    const feedbackSchemaPath = path.join(__dirname, 'feedback-schema.sql');
    const feedbackSchema = fs.readFileSync(feedbackSchemaPath, 'utf8');
    await pool.query(feedbackSchema);
    console.log('✓ Feedback schema initialized');
    
    const authSchemaPath = path.join(__dirname, 'auth-schema.sql');
    const authSchema = fs.readFileSync(authSchemaPath, 'utf8');
    await pool.query(authSchema);
    console.log('✓ Auth schema initialized');
    
    const importSchemaPath = path.join(__dirname, 'import-schema.sql');
    const importSchema = fs.readFileSync(importSchemaPath, 'utf8');
    await pool.query(importSchema);
    console.log('✓ Import schema initialized');
    
    const storageSchemaPath = path.join(__dirname, 'storage-schema.sql');
    const storageSchema = fs.readFileSync(storageSchemaPath, 'utf8');
    await pool.query(storageSchema);
    console.log('✓ Storage schema initialized');
    
    // Backfill tokens for existing users
    await backfillTokens();
    
    const result = await pool.query('SELECT COUNT(*) FROM waitlist_signups');
    console.log(`✓ Current waitlist signups: ${result.rows[0].count}`);
    
    console.log('✓ Database initialization complete');
    
  } catch (error) {
    console.error('✗ Database initialization error:', error.message);
    throw error;
  } finally {
    await pool.end();
  }
}

export function createPool() {
  return new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
  });
}
