import pg from 'pg';

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

export async function createImportJob(userId, sourceProvider) {
  const result = await pool.query(
    `INSERT INTO import_jobs (user_id, source_provider, status) 
     VALUES ($1, $2, 'processing') 
     RETURNING id`,
    [userId, sourceProvider]
  );
  return result.rows[0].id;
}

export async function updateImportJob(jobId, updates) {
  const { status, totalConversations, importedConversations, skippedDuplicates, errorMessage } = updates;
  await pool.query(
    `UPDATE import_jobs SET 
      status = COALESCE($2, status),
      total_conversations = COALESCE($3, total_conversations),
      imported_conversations = COALESCE($4, imported_conversations),
      skipped_duplicates = COALESCE($5, skipped_duplicates),
      error_message = COALESCE($6, error_message),
      completed_at = CASE WHEN $2 IN ('completed', 'failed') THEN NOW() ELSE completed_at END
     WHERE id = $1`,
    [jobId, status, totalConversations, importedConversations, skippedDuplicates, errorMessage]
  );
}

export async function importConversation(userId, sourceProvider, conversation, sessionId = null, forceReimport = false) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    // Check for duplicates - handle NULL user_id properly
    let existingResult;
    if (userId) {
      existingResult = await client.query(
        `SELECT id FROM imported_conversations 
         WHERE user_id = $1 AND source_provider = $2 AND external_id = $3`,
        [userId, sourceProvider, conversation.externalId]
      );
    } else if (sessionId) {
      existingResult = await client.query(
        `SELECT id FROM imported_conversations 
         WHERE session_id = $1 AND source_provider = $2 AND external_id = $3`,
        [sessionId, sourceProvider, conversation.externalId]
      );
    } else {
      existingResult = await client.query(
        `SELECT id FROM imported_conversations 
         WHERE user_id IS NULL AND source_provider = $1 AND external_id = $2`,
        [sourceProvider, conversation.externalId]
      );
    }
    
    if (existingResult.rows.length > 0) {
      if (forceReimport) {
        // Delete existing conversation and its messages to allow reimport
        const existingId = existingResult.rows[0].id;
        await client.query('DELETE FROM imported_messages WHERE conversation_id = $1', [existingId]);
        await client.query('DELETE FROM imported_conversations WHERE id = $1', [existingId]);
      } else {
        await client.query('ROLLBACK');
        return { success: false, reason: 'duplicate' };
      }
    }
    
    const convResult = await client.query(
      `INSERT INTO imported_conversations 
        (user_id, source_provider, external_id, title, created_at, message_count, metadata, session_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id`,
      [
        userId,
        sourceProvider,
        conversation.externalId,
        conversation.title,
        conversation.createdAt,
        conversation.messages.length,
        JSON.stringify(conversation.metadata || {}),
        sessionId
      ]
    );
    
    const conversationId = convResult.rows[0].id;
    
    for (const msg of conversation.messages) {
      await client.query(
        `INSERT INTO imported_messages 
          (conversation_id, role, content, created_at, model, metadata)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          conversationId,
          msg.role,
          msg.content,
          msg.createdAt,
          msg.model,
          JSON.stringify(msg.metadata || {})
        ]
      );
    }
    
    await client.query('COMMIT');
    return { success: true, conversationId };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function getImportedConversations(userId, options = {}) {
  const { limit = 50, offset = 0, provider = null, sessionId = null } = options;
  
  let query = `
    SELECT id, source_provider, external_id, title, created_at, imported_at, message_count
    FROM imported_conversations
    WHERE `;
  
  const params = [];
  
  if (userId) {
    // Logged-in user: show their conversations + ones from their session + legacy (no session)
    if (sessionId) {
      query += `(user_id = $1 OR session_id = $2 OR (user_id IS NULL AND session_id IS NULL))`;
      params.push(userId, sessionId);
    } else {
      query += `(user_id = $1 OR (user_id IS NULL AND session_id IS NULL))`;
      params.push(userId);
    }
  } else if (sessionId) {
    // Not logged in but has session: show their session's imports + legacy imports
    query += `(session_id = $1 OR (user_id IS NULL AND session_id IS NULL))`;
    params.push(sessionId);
  } else {
    // No user and no session: show legacy imports only (backward compatibility)
    query += `(user_id IS NULL AND session_id IS NULL)`;
  }
  
  if (provider) {
    query += ` AND source_provider = $${params.length + 1}`;
    params.push(provider);
  }
  
  query += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  params.push(limit, offset);
  
  const result = await pool.query(query, params);
  return result.rows;
}

export async function getImportedConversation(userId, conversationId, sessionId = null) {
  let query = `SELECT * FROM imported_conversations WHERE id = $1`;
  const params = [conversationId];
  
  if (userId) {
    if (sessionId) {
      query += ` AND (user_id = $2 OR session_id = $3 OR (user_id IS NULL AND session_id IS NULL))`;
      params.push(userId, sessionId);
    } else {
      query += ` AND (user_id = $2 OR (user_id IS NULL AND session_id IS NULL))`;
      params.push(userId);
    }
  } else if (sessionId) {
    query += ` AND (session_id = $2 OR (user_id IS NULL AND session_id IS NULL))`;
    params.push(sessionId);
  } else {
    // Allow legacy imports (no user, no session)
    query += ` AND (user_id IS NULL AND session_id IS NULL)`;
  }
  
  const convResult = await pool.query(query, params);
  
  if (convResult.rows.length === 0) return null;
  
  const messagesResult = await pool.query(
    `SELECT * FROM imported_messages WHERE conversation_id = $1 ORDER BY created_at ASC`,
    [conversationId]
  );
  
  return {
    ...convResult.rows[0],
    messages: messagesResult.rows
  };
}

export async function getImportStats(userId) {
  const result = await pool.query(
    `SELECT source_provider, COUNT(*) as count 
     FROM imported_conversations 
     WHERE user_id = $1 
     GROUP BY source_provider`,
    [userId]
  );
  return result.rows;
}

export async function getImportJobs(userId) {
  const result = await pool.query(
    `SELECT * FROM import_jobs WHERE user_id = $1 ORDER BY started_at DESC LIMIT 10`,
    [userId]
  );
  return result.rows;
}

function extractContentFromParts(parts) {
  if (!parts) return '';
  if (!Array.isArray(parts)) return String(parts);
  
  return parts.map(part => {
    if (typeof part === 'string') return part;
    if (part === null || part === undefined) return '';
    if (typeof part === 'object') {
      if (part.text) return part.text;
      if (part.content) return part.content;
      if (part.type === 'code' && part.code) return '```\n' + part.code + '\n```';
      return JSON.stringify(part);
    }
    return String(part);
  }).join('\n');
}

// Auto-detect AI provider from JSON structure
export function detectAIProvider(jsonData) {
  if (!jsonData) return null;
  
  // Check if it's an array (ChatGPT exports an array of conversations)
  if (Array.isArray(jsonData)) {
    const sample = jsonData[0];
    if (!sample) return null;
    
    // ChatGPT: Has 'mapping' with message nodes and 'create_time'
    if (sample.mapping && typeof sample.mapping === 'object' && sample.create_time !== undefined) {
      return 'chatgpt';
    }
    
    // Claude: Array with 'uuid' and 'chat_messages' or different structure
    if (sample.uuid && (sample.chat_messages || sample.name !== undefined)) {
      return 'claude';
    }
    
    // Perplexity: Has 'query_str' or specific Perplexity fields
    if (sample.query_str || sample.search_focus) {
      return 'perplexity';
    }
    
    // DeepSeek: Has specific DeepSeek fields
    if (sample.model && sample.model.includes && sample.model.includes('deepseek')) {
      return 'deepseek';
    }
  }
  
  // Check for object format (Gemini, Claude)
  if (typeof jsonData === 'object' && !Array.isArray(jsonData)) {
    // Gemini: Google Takeout format has specific structure
    if (jsonData.conversations || jsonData.Gemini) {
      return 'gemini';
    }
    
    // Claude: Sometimes exports as object with conversations array
    if (jsonData.chat_messages || jsonData.account) {
      return 'claude';
    }
  }
  
  return null; // Unknown format
}

export function parseChatGPTExport(jsonData) {
  const conversations = [];
  
  if (!jsonData || !Array.isArray(jsonData)) {
    console.log('ChatGPT parser: Invalid data format, expected array');
    return conversations;
  }
  
  for (const conv of jsonData) {
    if (!conv) continue;
    
    const messages = [];
    
    if (conv.mapping && typeof conv.mapping === 'object') {
      const sortedNodes = Object.values(conv.mapping)
        .filter(node => node && node.message && node.message.content)
        .sort((a, b) => (a.message?.create_time || 0) - (b.message?.create_time || 0));
      
      for (const node of sortedNodes) {
        const msg = node.message;
        if (!msg || !msg.content) continue;
        
        let content = '';
        if (msg.content.parts) {
          content = extractContentFromParts(msg.content.parts);
        } else if (msg.content.text) {
          content = msg.content.text;
        } else if (typeof msg.content === 'string') {
          content = msg.content;
        }
        
        if (!content || !content.trim()) continue;
        
        const authorRole = msg.author?.role || 'unknown';
        const role = authorRole === 'user' ? 'user' : 
                     authorRole === 'assistant' ? 'assistant' : 
                     authorRole === 'tool' ? 'assistant' : 'system';
        
        if (authorRole === 'system' && content.length > 5000) continue;
        
        messages.push({
          role,
          content: content.trim(),
          createdAt: msg.create_time ? new Date(msg.create_time * 1000) : null,
          model: msg.metadata?.model_slug || null,
          metadata: {
            messageId: msg.id,
            weight: msg.weight
          }
        });
      }
    }
    
    if (messages.length > 0) {
      conversations.push({
        externalId: conv.id || conv.conversation_id || `chatgpt_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        title: conv.title || 'Untitled',
        createdAt: conv.create_time ? new Date(conv.create_time * 1000) : new Date(),
        messages,
        metadata: {
          updateTime: conv.update_time,
          isArchived: conv.is_archived
        }
      });
    }
  }
  
  console.log(`ChatGPT parser: Found ${conversations.length} conversations`);
  return conversations;
}

export function parseClaudeExport(jsonData) {
  const conversations = [];
  
  if (!jsonData) {
    console.log('Claude parser: No data provided');
    return conversations;
  }
  
  const convArray = Array.isArray(jsonData) ? jsonData : [jsonData];
  
  for (const conv of convArray) {
    if (!conv) continue;
    
    const messages = [];
    
    const msgArray = conv.messages || conv.chat_messages || conv.conversation || [];
    if (!Array.isArray(msgArray)) continue;
    
    for (const msg of msgArray) {
      if (!msg) continue;
      
      const role = msg.role || msg.sender || 'user';
      let content = '';
      
      if (typeof msg.content === 'string') {
        content = msg.content;
      } else if (Array.isArray(msg.content)) {
        content = msg.content.map(c => {
          if (typeof c === 'string') return c;
          if (c?.text) return c.text;
          if (c?.type === 'text' && c?.value) return c.value;
          return '';
        }).join('\n');
      } else if (msg.text) {
        content = msg.text;
      }
      
      if (!content || !content.trim()) continue;
      
      messages.push({
        role: role === 'human' ? 'user' : role === 'assistant' ? 'assistant' : role,
        content: content.trim(),
        createdAt: msg.created_at ? new Date(msg.created_at) : 
                   msg.timestamp ? new Date(msg.timestamp) : null,
        model: msg.model || 'claude',
        metadata: {}
      });
    }
    
    if (messages.length > 0) {
      conversations.push({
        externalId: conv.uuid || conv.id || `claude_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        title: conv.name || conv.title || 'Untitled',
        createdAt: conv.created_at ? new Date(conv.created_at) : new Date(),
        messages,
        metadata: {}
      });
    }
  }
  
  console.log(`Claude parser: Found ${conversations.length} conversations`);
  return conversations;
}

export function parseGeminiExport(jsonData) {
  const conversations = [];
  
  if (!jsonData) {
    console.log('Gemini parser: No data provided');
    return conversations;
  }
  
  const convArray = Array.isArray(jsonData) ? jsonData : [jsonData];
  
  for (const conv of convArray) {
    if (!conv) continue;
    
    const messages = [];
    
    const entries = conv.conversationEntries || conv.entries || conv.turns || conv.messages || [];
    if (!Array.isArray(entries)) continue;
    
    for (const entry of entries) {
      if (!entry) continue;
      
      let content = '';
      const parts = entry.parts || entry.content?.parts || entry.content || [];
      
      if (typeof parts === 'string') {
        content = parts;
      } else if (Array.isArray(parts)) {
        content = parts
          .filter(p => p && (p.text || typeof p === 'string'))
          .map(p => p.text || (typeof p === 'string' ? p : ''))
          .join('\n');
      } else if (parts?.text) {
        content = parts.text;
      }
      
      if (!content || !content.trim()) continue;
      
      const role = entry.role || entry.author || 'user';
      
      messages.push({
        role: role === 'model' ? 'assistant' : role === 'MODEL' ? 'assistant' : role.toLowerCase(),
        content: content.trim(),
        createdAt: entry.createTime ? new Date(entry.createTime) : 
                   entry.timestamp ? new Date(entry.timestamp) : null,
        model: 'gemini',
        metadata: {}
      });
    }
    
    if (messages.length > 0) {
      conversations.push({
        externalId: conv.id || conv.conversationId || `gemini_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        title: conv.title || conv.name || 'Untitled',
        createdAt: conv.createTime ? new Date(conv.createTime) : new Date(),
        messages,
        metadata: {}
      });
    }
  }
  
  console.log(`Gemini parser: Found ${conversations.length} conversations`);
  return conversations;
}
