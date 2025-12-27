import { Storage } from '@google-cloud/storage';
import { randomUUID } from 'crypto';

const REPLIT_SIDECAR_ENDPOINT = 'http://127.0.0.1:1106';

const storageClient = new Storage({
  credentials: {
    audience: 'replit',
    subject_token_type: 'access_token',
    token_url: `${REPLIT_SIDECAR_ENDPOINT}/token`,
    type: 'external_account',
    credential_source: {
      url: `${REPLIT_SIDECAR_ENDPOINT}/credential`,
      format: {
        type: 'json',
        subject_token_field_name: 'access_token',
      },
    },
    universe_domain: 'googleapis.com',
  },
  projectId: '',
});

const TIER_STORAGE_LIMITS = {
  free: 100 * 1024 * 1024,
  student: 1 * 1024 * 1024 * 1024,
  one: 5 * 1024 * 1024 * 1024,
  pro: 10 * 1024 * 1024 * 1024,
  family: 20 * 1024 * 1024 * 1024,
  business: 50 * 1024 * 1024 * 1024,
  enterprise: Infinity
};

function getPrivateObjectDir() {
  const dir = process.env.PRIVATE_OBJECT_DIR || '';
  if (!dir) {
    throw new Error('PRIVATE_OBJECT_DIR not set');
  }
  return dir;
}

function parseObjectPath(path) {
  if (!path.startsWith('/')) {
    path = '/' + path;
  }
  const pathParts = path.split('/');
  if (pathParts.length < 3) {
    throw new Error('Invalid path: must contain at least a bucket name');
  }
  const bucketName = pathParts[1];
  const objectName = pathParts.slice(2).join('/');
  return { bucketName, objectName };
}

async function signObjectURL({ bucketName, objectName, method, ttlSec }) {
  const request = {
    bucket_name: bucketName,
    object_name: objectName,
    method,
    expires_at: new Date(Date.now() + ttlSec * 1000).toISOString(),
  };
  const response = await fetch(
    `${REPLIT_SIDECAR_ENDPOINT}/object-storage/signed-object-url`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    }
  );
  if (!response.ok) {
    throw new Error(`Failed to sign object URL, status: ${response.status}`);
  }
  const { signed_url: signedURL } = await response.json();
  return signedURL;
}

export async function initStorageSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS stored_files (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      family_id INTEGER REFERENCES family_groups(id) ON DELETE SET NULL,
      object_path VARCHAR(500) NOT NULL,
      filename VARCHAR(255) NOT NULL,
      mime_type VARCHAR(100),
      size_bytes BIGINT NOT NULL,
      visibility VARCHAR(20) DEFAULT 'private',
      ai_tags JSONB DEFAULT '[]'::jsonb,
      description TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE(object_path)
    )
  `);
  
  await pool.query(`
    CREATE TABLE IF NOT EXISTS conversation_files (
      id SERIAL PRIMARY KEY,
      conversation_id VARCHAR(255) NOT NULL,
      file_id INTEGER NOT NULL REFERENCES stored_files(id) ON DELETE CASCADE,
      attached_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);
  
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_stored_files_user ON stored_files(user_id)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_stored_files_family ON stored_files(family_id)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_conversation_files_conv ON conversation_files(conversation_id)
  `);
  
  // Generated videos table for permanent Sora video storage
  await pool.query(`
    CREATE TABLE IF NOT EXISTS generated_videos (
      id SERIAL PRIMARY KEY,
      video_id VARCHAR(255) NOT NULL UNIQUE,
      object_path VARCHAR(500) NOT NULL,
      prompt TEXT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      size_bytes BIGINT,
      duration_seconds INTEGER,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);
  
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_generated_videos_video_id ON generated_videos(video_id)
  `);
  
  console.log('✓ Storage schema initialized');
}

export async function getUploadURL(userId, filename, contentType, sizeBytes) {
  const privateObjectDir = getPrivateObjectDir();
  const objectId = randomUUID();
  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const fullPath = `${privateObjectDir}/user_${userId}/${objectId}_${safeFilename}`;
  const { bucketName, objectName } = parseObjectPath(fullPath);
  
  const uploadURL = await signObjectURL({
    bucketName,
    objectName,
    method: 'PUT',
    ttlSec: 900
  });
  
  const objectPath = `/objects/user_${userId}/${objectId}_${safeFilename}`;
  
  return {
    uploadURL,
    objectPath,
    objectId
  };
}

export async function getDownloadURL(objectPath, ttlSec = 3600) {
  const privateObjectDir = getPrivateObjectDir();
  if (!objectPath.startsWith('/objects/')) {
    throw new Error('Invalid object path');
  }
  const entityPath = objectPath.slice('/objects/'.length);
  const fullPath = `${privateObjectDir}/${entityPath}`;
  const { bucketName, objectName } = parseObjectPath(fullPath);
  
  return signObjectURL({
    bucketName,
    objectName,
    method: 'GET',
    ttlSec
  });
}

export async function deleteObject(objectPath) {
  const privateObjectDir = getPrivateObjectDir();
  if (!objectPath.startsWith('/objects/')) {
    throw new Error('Invalid object path');
  }
  const entityPath = objectPath.slice('/objects/'.length);
  const fullPath = `${privateObjectDir}/${entityPath}`;
  const { bucketName, objectName } = parseObjectPath(fullPath);
  
  const bucket = storageClient.bucket(bucketName);
  const file = bucket.file(objectName);
  
  try {
    await file.delete();
    return true;
  } catch (err) {
    console.error('Delete object error:', err);
    return false;
  }
}

export async function saveFileRecord(pool, userId, familyId, objectPath, filename, mimeType, sizeBytes, visibility = 'private') {
  const result = await pool.query(
    `INSERT INTO stored_files (user_id, family_id, object_path, filename, mime_type, size_bytes, visibility)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [userId, familyId, objectPath, filename, mimeType, sizeBytes, visibility]
  );
  return result.rows[0];
}

export async function getUserFiles(pool, userId, familyId = null) {
  let query = `
    SELECT * FROM stored_files
    WHERE user_id = $1
  `;
  const params = [userId];
  
  if (familyId) {
    query = `
      SELECT * FROM stored_files
      WHERE user_id = $1 OR family_id = $2
    `;
    params.push(familyId);
  }
  
  query += ' ORDER BY created_at DESC';
  
  const result = await pool.query(query, params);
  return result.rows;
}

export async function getFileById(pool, fileId, userId) {
  const result = await pool.query(
    `SELECT sf.*, 
            (SELECT fg.id FROM family_groups fg 
             JOIN family_members fm ON fg.id = fm.family_id 
             WHERE fm.user_id = $2 AND fg.id = sf.family_id) as has_family_access
     FROM stored_files sf
     WHERE sf.id = $1 AND (sf.user_id = $2 OR sf.visibility = 'public' OR sf.family_id IN (
       SELECT family_id FROM family_members WHERE user_id = $2
     ))`,
    [fileId, userId]
  );
  return result.rows[0] || null;
}

export async function deleteFileRecord(pool, fileId, userId) {
  const file = await getFileById(pool, fileId, userId);
  if (!file) return false;
  if (file.user_id !== userId) return false;
  
  await deleteObject(file.object_path);
  
  await pool.query('DELETE FROM stored_files WHERE id = $1', [fileId]);
  return true;
}

export async function getUserStorageUsage(pool, userId) {
  const result = await pool.query(
    `SELECT COALESCE(SUM(size_bytes), 0) as total_bytes, COUNT(*) as file_count
     FROM stored_files WHERE user_id = $1`,
    [userId]
  );
  return {
    totalBytes: parseInt(result.rows[0].total_bytes) || 0,
    fileCount: parseInt(result.rows[0].file_count) || 0
  };
}

export async function checkStorageQuota(pool, userId, tier, additionalBytes) {
  const { totalBytes } = await getUserStorageUsage(pool, userId);
  const limit = TIER_STORAGE_LIMITS[tier] || TIER_STORAGE_LIMITS.free;
  const newTotal = totalBytes + additionalBytes;
  
  const isUnlimited = !isFinite(limit);
  
  return {
    allowed: isUnlimited || newTotal <= limit,
    currentUsage: totalBytes,
    limit: isUnlimited ? null : limit,
    remaining: isUnlimited ? null : Math.max(0, limit - totalBytes),
    percentUsed: isUnlimited ? 0 : Math.round((totalBytes / limit) * 100),
    isUnlimited
  };
}

export async function attachFileToConversation(pool, conversationId, fileId, userId) {
  const result = await pool.query(
    `INSERT INTO conversation_files (conversation_id, file_id, attached_by_user_id)
     VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING
     RETURNING *`,
    [conversationId, fileId, userId]
  );
  return result.rows[0] || null;
}

export async function getConversationFiles(pool, conversationId) {
  const result = await pool.query(
    `SELECT sf.* FROM stored_files sf
     JOIN conversation_files cf ON sf.id = cf.file_id
     WHERE cf.conversation_id = $1
     ORDER BY cf.created_at DESC`,
    [conversationId]
  );
  return result.rows;
}

export function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
}

// =====================================
// Generated Videos Storage Helpers
// =====================================

export async function saveVideoMapping(pool, videoId, objectPath, prompt = null, userId = null, sizeBytes = null, durationSeconds = null) {
  try {
    const result = await pool.query(
      `INSERT INTO generated_videos (video_id, object_path, prompt, user_id, size_bytes, duration_seconds)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (video_id) DO UPDATE SET object_path = EXCLUDED.object_path
       RETURNING *`,
      [videoId, objectPath, prompt, userId, sizeBytes, durationSeconds]
    );
    return result.rows[0];
  } catch (error) {
    console.error('Error saving video mapping:', error.message);
    return null;
  }
}

export async function getVideoMapping(pool, videoId) {
  try {
    const result = await pool.query(
      `SELECT * FROM generated_videos WHERE video_id = $1`,
      [videoId]
    );
    return result.rows[0] || null;
  } catch (error) {
    console.error('Error getting video mapping:', error.message);
    return null;
  }
}

export async function getUserVideos(pool, userId) {
  try {
    const result = await pool.query(
      `SELECT * FROM generated_videos WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId]
    );
    return result.rows;
  } catch (error) {
    console.error('Error getting user videos:', error.message);
    return [];
  }
}

export { TIER_STORAGE_LIMITS };
