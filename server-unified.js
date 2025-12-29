import express from "express";
import bodyParser from "body-parser";
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import Stripe from "stripe";
import { GoogleGenerativeAI } from "@google/generative-ai";
import path from "path";
import http from "http";
import { fileURLToPath } from "url";
import { WebSocketServer } from "ws";
import { initializeDatabase, createPool } from "./db/init.js";
import { getOrCreateUser, updateUserTier, getOrCreateUsage, incrementUsage, verifyUserToken } from './db/subscription-helpers.js';
import { routeAI, getLimitsForTier, PROVIDER_STATUS, COMPOSER_MODE_CONFIG } from './ai-router.js';
import { createFamilyGroup, joinFamilyGroup, getFamilyGroupDetails, removeFamilyMember, cancelFamilyGroup } from './db/family-helpers.js';
import { registerUser, loginUser, createSession, validateSession, destroySession, generatePasswordResetToken, resetPassword, getUserById, cleanupExpiredSessions } from './db/auth-helpers.js';
import { sendSubscriptionConfirmation, sendWelcomeEmail, sendInfluencerConfirmation } from './db/email-helpers.js';
import { createImportJob, updateImportJob, importConversation, getImportedConversations, getImportedConversation, getImportStats, parseChatGPTExport, parseClaudeExport, parseGeminiExport, detectAIProvider } from './db/import-helpers.js';
import { initStorageSchema, getUploadURL, getDownloadURL, saveFileRecord, getUserFiles, getFileById, deleteFileRecord, getUserStorageUsage, checkStorageQuota, attachFileToConversation, getConversationFiles, formatFileSize, TIER_STORAGE_LIMITS, saveVideoMapping, getVideoMapping } from './db/storage-helpers.js';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import AdmZip from 'adm-zip';
import { authenticator } from 'otplib';
import QRCode from 'qrcode';

// WebSocket clients for realtime updates
const studentWsClients = new Set();

function broadcastStudentUpdate(data) {
  const message = JSON.stringify(data);
  studentWsClients.forEach(client => {
    if (client.readyState === 1) { // WebSocket.OPEN
      client.send(message);
    }
  });
}

// Configure multer for file uploads
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 200 * 1024 * 1024 } // 200MB max for large exports
});

const __filename = fileURLToPath(import.meta.url);

// Test admin accounts - always get Pro tier access without needing Stripe subscription
// Set via environment variable for security (comma-separated emails)
const TEST_ADMIN_EMAILS = (process.env.TEST_ADMIN_EMAILS || '')
  .split(',')
  .map(e => e.trim().toLowerCase())
  .filter(e => e.length > 0);

/**
 * Sanitize AI Response - Strips markdown headings and fixes bullet formatting
 * This is a failsafe to ensure clean, consistent responses regardless of AI model
 */
function sanitizeAIResponse(text) {
  if (!text) return text;
  
  return text
    // Remove markdown headings (##, ###, #)
    .replace(/^#{1,6}\s+/gm, '')
    // Replace dash bullets with proper bullets
    .replace(/^- /gm, '• ')
    .replace(/^\* /gm, '• ')
    // Clean up any double spaces
    .replace(/  +/g, ' ')
    .trim();
}

/**
 * Smart Image Intent Detection using GPT-4o-mini
 * Returns true if the message is requesting image generation
 * Note: Uses global openai client defined below
 */
let openaiClient = null;
function getOpenAIClient() {
  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openaiClient;
}

/**
 * Smart Video Intent Detection using GPT-4o-mini
 * Returns true if the message is requesting video generation
 */
async function detectVideoIntent(message, conversationHistory = []) {
  const openai = getOpenAIClient();
  
  console.log(`🎬 Video intent check: "${message.substring(0, 50)}..."`);
  
  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `You are an intent classifier. Determine if the user wants to GENERATE/CREATE a VIDEO.

Return "YES" if:
- They explicitly want to CREATE, GENERATE, or MAKE a video/clip/animation/movie
- Keywords like "video of", "animate", "create a video", "make a video", "generate video"
- They want to see motion/movement of a scene
- They mention video-specific terms like "4 seconds", "8 seconds", "clip"

Return "NO" if they:
- Want an IMAGE/picture/photo (not video)
- Ask questions about videos
- Want to edit existing video
- Discuss video concepts without requesting generation

Examples:
"create a video of a cat playing" → YES
"generate a 8 second video of waves" → YES
"animate a sunset scene" → YES
"make me a video clip of dancing robots" → YES
"draw me a picture of a cat" → NO (image, not video)
"create an image of a sunset" → NO (image, not video)
"what is a video codec" → NO
"how to edit videos" → NO

Reply with only YES or NO.`
        },
        { role: 'user', content: message }
      ],
      max_tokens: 3,
      temperature: 0
    });
    
    const answer = response.choices[0]?.message?.content?.trim().toUpperCase();
    console.log(`🎬 Video intent result: ${answer}`);
    return answer === 'YES';
  } catch (error) {
    console.error('Video intent detection failed:', error.message);
    return false;
  }
}

async function detectImageIntent(message, conversationHistory = []) {
  const openai = getOpenAIClient();
  
  // Check if the previous assistant message was an image - strong signal for follow-up
  const lastAssistantMsg = [...conversationHistory].reverse().find(m => m.role === 'assistant');
  const previousWasImage = lastAssistantMsg && (lastAssistantMsg.type === 'image' || lastAssistantMsg.content?.startsWith('[Image:'));
  
  // Get last 3 messages for context (helps with follow-up requests)
  const recentContext = conversationHistory.slice(-3).map(m => 
    `${m.role}: ${m.content?.substring(0, 150)}${m.content?.length > 150 ? '...' : ''}`
  ).join('\n');
  
  console.log(`🔍 Image intent check: "${message.substring(0, 50)}..." | previousWasImage: ${previousWasImage}`);
  
  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `You are an intent classifier. Determine if the user wants to GENERATE/CREATE a new image.

Return "YES" if:
- They explicitly want to CREATE, GENERATE, DRAW, DESIGN, or MAKE an image/picture/photo/illustration/logo/artwork
- Follow-up requests like "create it", "make that", "create me the picture", "now make it" after discussing art/visuals
- They mention a famous painting, artwork, or visual scene AND ${previousWasImage ? 'the previous message was an image (FOLLOW-UP)' : 'seem to want it recreated'}
- They name an artist followed by a subject (e.g., "van Gogh style sunset", "Picasso cats")
- Requests that reference a previous topic with CREATE verbs: "create me the picture please", "make that image"

Return "NO" if they:
- Ask questions ABOUT images or art (e.g., "what is the image of AI in society?")
- Use idioms like "draw conclusions", "make sure", "draw attention"
- Ask for descriptions, history, or explanations about art
- Ask "what is..." or "tell me about..." regarding artwork

${previousWasImage ? 'IMPORTANT: The previous message was an image generation. Follow-ups are likely requesting another image.' : ''}

${recentContext ? `RECENT CONVERSATION CONTEXT:\n${recentContext}\n` : ''}

Examples:
"create me an image of a cat" → YES
"generate a logo for my company" → YES  
"draw me a picture of a sunset" → YES
"create me the picture please" → YES (follow-up to previous art discussion)
"now make it" → YES (follow-up to previous art discussion)
"create that for me" → YES
"the Mona Lisa" (after previous image) → YES
"de nachtwacht of rembrandt" (after previous image) → YES
"starry night van gogh style" → YES
"what is the image of AI?" → NO
"draw conclusions from this data" → NO
"describe the Mona Lisa" → NO
"tell me about the nachtwacht" → NO
"how to make an image in photoshop" → NO

Reply with only YES or NO.`
        },
        { role: 'user', content: message }
      ],
      max_tokens: 3,
      temperature: 0
    });
    
    const answer = response.choices[0]?.message?.content?.trim().toUpperCase();
    console.log(`🔍 Image intent result: ${answer}`);
    return answer === 'YES';
  } catch (error) {
    console.error('Image intent detection failed:', error.message);
    return false; // Default to text on error
  }
}

const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1); // Trust first proxy (Cloudflare/Replit) for secure cookies
const PORT = 5000;

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_dummy');

app.post(
  '/api/stripe-webhook',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const sig = req.headers['stripe-signature'];
    let event;

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      console.error('⚠️  Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    console.log(`📨 Webhook received: ${event.type} (${event.id})`);

    try {
      switch (event.type) {
        case 'checkout.session.completed': {
          const session = event.data.object;
          const userId = session.metadata?.userId;
          const priceId = session.metadata?.priceId;
          const email = session.metadata?.email || session.customer_email;

          if (!userId) {
            console.error('❌ Webhook error: Missing userId in metadata', session.id);
            return res.status(400).json({ 
              error: 'Missing userId in metadata',
              sessionId: session.id 
            });
          }

          if (!priceId) {
            console.error('❌ Webhook error: Missing priceId in metadata', session.id);
            return res.status(400).json({ 
              error: 'Missing priceId in metadata',
              sessionId: session.id 
            });
          }

          const tierMap = {
            [process.env.STRIPE_PRICE_ONE]: 'one',
            [process.env.STRIPE_PRICE_FAMILY]: 'family',
            [process.env.STRIPE_PRICE_STUDENT]: 'student',
            [process.env.STRIPE_PRICE_PRO]: 'pro',
            [process.env.STRIPE_PRICE_BUSINESS]: 'business'
          };

          const tier = tierMap[priceId] || 'free';

          await updateUserTier(parseInt(userId), tier);
          
          await dbPool.query(
            `INSERT INTO subscriptions (user_id, stripe_subscription_id, stripe_price_id, status, current_period_start, current_period_end)
             VALUES ($1, $2, $3, 'active', NOW(), NOW() + INTERVAL '1 month')
             ON CONFLICT (stripe_subscription_id) 
             DO UPDATE SET status = 'active', current_period_end = NOW() + INTERVAL '1 month'`,
            [parseInt(userId), session.subscription, priceId]
          );
          
          // If this is a Family plan purchase, create a family group
          let inviteCode = null;
          if (tier === 'family') {
            const familyResult = await createFamilyGroup(dbPool, parseInt(userId), session.subscription);
            inviteCode = familyResult.inviteCode;
            console.log(`✅ Family group created for user ${userId} - Invite code: ${inviteCode}`);
          }
          
          // Send branded confirmation email via Resend
          try {
            const userName = session.metadata?.userName || session.customer_details?.name || null;
            await sendSubscriptionConfirmation(email, userName, tier, inviteCode);
            console.log(`📧 Confirmation email sent to ${email}`);
          } catch (emailError) {
            console.error(`⚠️ Failed to send confirmation email: ${emailError.message}`);
          }
          
          console.log(`✅ User ${userId} (${email}) upgraded to ${tier} - Subscription: ${session.subscription}`);
          break;
        }

        case 'customer.subscription.updated': {
          const subscription = event.data.object;
          const userId = subscription.metadata?.userId;

          if (!userId) {
            console.log('ℹ️  Subscription update without userId metadata, skipping');
            break;
          }

          await dbPool.query(
            `UPDATE subscriptions 
             SET status = $1, current_period_end = to_timestamp($2)
             WHERE stripe_subscription_id = $3`,
            [subscription.status, subscription.current_period_end, subscription.id]
          );

          console.log(`✅ Subscription updated for user ${userId} - Status: ${subscription.status}`);
          break;
        }

        case 'customer.subscription.deleted': {
          const subscription = event.data.object;
          const userId = subscription.metadata?.userId;

          if (!userId) {
            console.log('ℹ️  Subscription deletion without userId metadata, skipping');
            break;
          }

          const userResult = await dbPool.query(
            'SELECT family_group_id, is_family_admin FROM users WHERE id = $1',
            [parseInt(userId)]
          );
          
          const user = userResult.rows[0];
          
          if (user?.is_family_admin && user?.family_group_id) {
            console.log(`🔄 Canceling family group ${user.family_group_id} for admin user ${userId}`);
            await cancelFamilyGroup(dbPool, user.family_group_id);
            console.log(`✅ Family group ${user.family_group_id} canceled - All members downgraded to free`);
          } else {
            await updateUserTier(parseInt(userId), 'free');
            console.log(`✅ User ${userId} downgraded to free`);
          }

          await dbPool.query(
            `UPDATE subscriptions 
             SET status = 'canceled', current_period_end = NOW()
             WHERE stripe_subscription_id = $1`,
            [subscription.id]
          );

          console.log(`✅ Subscription canceled: ${subscription.id}`);
          break;
        }

        case 'invoice.payment_failed': {
          const invoice = event.data.object;
          const subscriptionId = invoice.subscription;

          if (subscriptionId) {
            await dbPool.query(
              `UPDATE subscriptions 
               SET status = 'past_due'
               WHERE stripe_subscription_id = $1`,
              [subscriptionId]
            );

            console.log(`⚠️  Payment failed for subscription ${subscriptionId}`);
          }
          break;
        }

        default:
          console.log(`ℹ️  Unhandled webhook event type: ${event.type}`);
      }

      res.json({ received: true, type: event.type });

    } catch (err) {
      console.error('❌ Webhook processing error:', err);
      return res.status(500).json({ 
        error: 'Webhook processing failed',
        type: event.type 
      });
    }
  }
);

app.use(bodyParser.json({ limit: '150mb' }));

// ========================================
// RATE LIMITING (Protection against abuse)
// ========================================
const rateLimitStore = new Map();

function rateLimit(windowMs, maxRequests, keyGenerator = (req) => req.ip) {
  return (req, res, next) => {
    const key = keyGenerator(req);
    const now = Date.now();
    const windowStart = now - windowMs;
    
    if (!rateLimitStore.has(key)) {
      rateLimitStore.set(key, []);
    }
    
    const requests = rateLimitStore.get(key).filter(time => time > windowStart);
    requests.push(now);
    rateLimitStore.set(key, requests);
    
    if (requests.length > maxRequests) {
      return res.status(429).json({ 
        error: 'Too many requests. Please slow down.',
        retryAfter: Math.ceil(windowMs / 1000)
      });
    }
    
    next();
  };
}

// Clean up old rate limit entries every 5 minutes
setInterval(() => {
  const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
  for (const [key, requests] of rateLimitStore.entries()) {
    const filtered = requests.filter(time => time > fiveMinutesAgo);
    if (filtered.length === 0) {
      rateLimitStore.delete(key);
    } else {
      rateLimitStore.set(key, filtered);
    }
  }
}, 5 * 60 * 1000);

// API rate limits
const apiRateLimit = rateLimit(60 * 1000, 60); // 60 requests per minute for general API
const chatRateLimit = rateLimit(60 * 1000, 20); // 20 chat requests per minute
const authRateLimit = rateLimit(15 * 60 * 1000, 10); // 10 auth attempts per 15 minutes

// Prevent aggressive caching of HTML pages
app.use((req, res, next) => {
  if (req.path === '/' || req.path.endsWith('.html')) {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
  next();
});

app.use(cookieParser());
app.use('/static', express.static(path.join(__dirname, 'static')));
app.use(express.static(__dirname));

// ========================================
// AUTH ENDPOINTS
// ========================================

// Auth middleware - adds user to request if session cookie exists
async function authMiddleware(req, res, next) {
  const sessionId = req.cookies?.yonoo_session;
  if (req.path.includes('/api/auth') || req.path.includes('/api/import')) {
    console.log(`[${req.method}] ${req.path} - Cookie: ${sessionId ? '✓' : '✗'}`);
  }
  if (sessionId) {
    try {
      const user = await validateSession(sessionId);
      if (user) {
        req.user = user;
        if (req.path === '/api/auth/me') console.log(`✓ Session valid for user ${user.email}`);
      }
    } catch (error) {
      console.error('Session validation error:', error.message);
    }
  }
  next();
}

// Apply auth middleware globally
app.use(authMiddleware);

// Register endpoint
app.post('/api/auth/register', authRateLimit, async (req, res) => {
  try {
    const { email, password, name } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }
    
    const result = await registerUser(email, password, name);
    const session = await createSession(
      result.user.id,
      req.get('User-Agent'),
      req.ip
    );
    
    res.cookie('yonoo_session', session.sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
    });
    
    // Send welcome email to new users
    if (result.isNew) {
      try {
        await sendWelcomeEmail(email, name || email.split('@')[0]);
        console.log(`📧 Welcome email sent to ${email}`);
      } catch (emailError) {
        console.error(`⚠️ Failed to send welcome email: ${emailError.message}`);
      }
    }
    
    res.status(201).json({
      success: true,
      user: result.user,
      isNew: result.isNew
    });
  } catch (error) {
    console.error('Registration error:', error.message);
    res.status(400).json({ error: error.message });
  }
});

// Login endpoint
app.post('/api/auth/login', authRateLimit, async (req, res) => {
  try {
    const { email, password, totpCode } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    
    const user = await loginUser(email, password);
    
    // Check if 2FA is enabled for this user
    if (user.totp_enabled) {
      if (!totpCode) {
        // User needs to provide 2FA code
        return res.json({
          success: false,
          requires2FA: true,
          message: 'Please enter your 2FA code'
        });
      }
      
      // Verify TOTP code
      const isValidCode = authenticator.verify({ 
        token: totpCode, 
        secret: user.totp_secret 
      });
      
      // Also check backup codes if TOTP fails
      let usedBackupCode = false;
      if (!isValidCode && user.backup_codes && user.backup_codes.length > 0) {
        const backupIndex = user.backup_codes.indexOf(totpCode);
        if (backupIndex !== -1) {
          usedBackupCode = true;
          // Remove used backup code
          const newBackupCodes = [...user.backup_codes];
          newBackupCodes.splice(backupIndex, 1);
          await dbPool.query(
            'UPDATE users SET backup_codes = $1 WHERE id = $2',
            [newBackupCodes, user.id]
          );
        }
      }
      
      if (!isValidCode && !usedBackupCode) {
        return res.status(401).json({ error: 'Invalid 2FA code' });
      }
    }
    
    const session = await createSession(
      user.id,
      req.get('User-Agent'),
      req.ip
    );
    
    res.cookie('yonoo_session', session.sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
    });
    
    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        tier: user.tier
      }
    });
  } catch (error) {
    console.error('Login error:', error.message);
    res.status(401).json({ error: error.message });
  }
});

// Logout endpoint
app.post('/api/auth/logout', async (req, res) => {
  try {
    const sessionId = req.cookies?.yonoo_session;
    if (sessionId) {
      await destroySession(sessionId);
    }
    
    res.clearCookie('yonoo_session');
    res.json({ success: true });
  } catch (error) {
    console.error('Logout error:', error.message);
    res.status(500).json({ error: 'Logout failed' });
  }
});

// Get current user endpoint
app.get('/api/auth/me', async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  
  res.json({
    user: {
      id: req.user.id,
      email: req.user.email,
      name: req.user.name,
      tier: req.user.tier
    }
  });
});

// Update user profile
app.put('/api/auth/profile', async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  
  try {
    const { name } = req.body;
    
    if (!name || name.trim().length === 0) {
      return res.status(400).json({ error: 'Name is required' });
    }
    
    await dbPool.query(
      'UPDATE users SET name = $1 WHERE id = $2',
      [name.trim(), req.user.id]
    );
    
    res.json({ success: true, name: name.trim() });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Request password reset
app.post('/api/auth/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }
    
    const resetToken = await generatePasswordResetToken(email);
    
    // In production, send email with reset link
    // For now, just return success (don't reveal if email exists)
    console.log(`Password reset requested for ${email}, token: ${resetToken}`);
    
    res.json({ 
      success: true, 
      message: 'If an account exists with this email, you will receive a password reset link.' 
    });
  } catch (error) {
    console.error('Password reset error:', error.message);
    res.status(500).json({ error: 'Failed to process request' });
  }
});

// Reset password
app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body;
    
    if (!token || !password) {
      return res.status(400).json({ error: 'Token and password are required' });
    }
    
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }
    
    await resetPassword(token, password);
    
    res.json({ success: true, message: 'Password reset successfully' });
  } catch (error) {
    console.error('Password reset error:', error.message);
    res.status(400).json({ error: error.message });
  }
});

// ==================== 2FA ENDPOINTS ====================

// Get 2FA status for logged-in user
app.get('/api/auth/2fa/status', async (req, res) => {
  try {
    const sessionId = req.cookies?.yonoo_session;
    if (!sessionId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const session = await validateSession(sessionId);
    if (!session) {
      return res.status(401).json({ error: 'Invalid session' });
    }
    
    const result = await dbPool.query(
      'SELECT totp_enabled, backup_codes FROM users WHERE id = $1',
      [session.id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const user = result.rows[0];
    res.json({
      enabled: user.totp_enabled || false,
      backupCodesRemaining: user.backup_codes ? user.backup_codes.length : 0
    });
  } catch (error) {
    console.error('2FA status error:', error);
    res.status(500).json({ error: 'Failed to get 2FA status' });
  }
});

// Generate 2FA setup (secret + QR code)
app.post('/api/auth/2fa/setup', async (req, res) => {
  try {
    const sessionId = req.cookies?.yonoo_session;
    if (!sessionId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const session = await validateSession(sessionId);
    if (!session) {
      return res.status(401).json({ error: 'Invalid session' });
    }
    
    // Get user email
    const userResult = await dbPool.query(
      'SELECT email, totp_enabled FROM users WHERE id = $1',
      [session.id]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const user = userResult.rows[0];
    
    if (user.totp_enabled) {
      return res.status(400).json({ error: '2FA is already enabled' });
    }
    
    // Generate new secret
    const secret = authenticator.generateSecret();
    
    // Store secret (not yet enabled)
    await dbPool.query(
      'UPDATE users SET totp_secret = $1 WHERE id = $2',
      [secret, session.id]
    );
    
    // Generate QR code
    const otpauth = authenticator.keyuri(user.email, 'Yonoo', secret);
    const qrCodeDataUrl = await QRCode.toDataURL(otpauth);
    
    res.json({
      secret,
      qrCode: qrCodeDataUrl,
      manualEntry: secret
    });
  } catch (error) {
    console.error('2FA setup error:', error);
    res.status(500).json({ error: 'Failed to setup 2FA' });
  }
});

// Verify and enable 2FA
app.post('/api/auth/2fa/enable', async (req, res) => {
  try {
    const sessionId = req.cookies?.yonoo_session;
    if (!sessionId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const session = await validateSession(sessionId);
    if (!session) {
      return res.status(401).json({ error: 'Invalid session' });
    }
    
    const { code } = req.body;
    if (!code) {
      return res.status(400).json({ error: 'Verification code is required' });
    }
    
    // Get user's pending secret
    const userResult = await dbPool.query(
      'SELECT totp_secret, totp_enabled FROM users WHERE id = $1',
      [session.id]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const user = userResult.rows[0];
    
    if (user.totp_enabled) {
      return res.status(400).json({ error: '2FA is already enabled' });
    }
    
    if (!user.totp_secret) {
      return res.status(400).json({ error: 'Please setup 2FA first' });
    }
    
    // Verify the code
    const isValid = authenticator.verify({ 
      token: code, 
      secret: user.totp_secret 
    });
    
    if (!isValid) {
      return res.status(400).json({ error: 'Invalid verification code' });
    }
    
    // Generate backup codes (10 codes, 8 chars each)
    const backupCodes = [];
    for (let i = 0; i < 10; i++) {
      backupCodes.push(crypto.randomBytes(4).toString('hex').toUpperCase());
    }
    
    // Enable 2FA and save backup codes
    await dbPool.query(
      'UPDATE users SET totp_enabled = true, backup_codes = $1 WHERE id = $2',
      [backupCodes, session.id]
    );
    
    res.json({
      success: true,
      message: '2FA enabled successfully',
      backupCodes
    });
  } catch (error) {
    console.error('2FA enable error:', error);
    res.status(500).json({ error: 'Failed to enable 2FA' });
  }
});

// Disable 2FA
app.post('/api/auth/2fa/disable', async (req, res) => {
  try {
    const sessionId = req.cookies?.yonoo_session;
    if (!sessionId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const session = await validateSession(sessionId);
    if (!session) {
      return res.status(401).json({ error: 'Invalid session' });
    }
    
    const { password, code } = req.body;
    if (!password) {
      return res.status(400).json({ error: 'Password is required to disable 2FA' });
    }
    
    // Verify password
    const userResult = await dbPool.query(
      'SELECT email, password_hash, totp_secret, totp_enabled FROM users WHERE id = $1',
      [session.id]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const user = userResult.rows[0];
    
    // Import bcrypt for password verification
    const bcrypt = await import('bcrypt');
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    
    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid password' });
    }
    
    // Optionally verify current 2FA code for extra security
    if (user.totp_enabled && code) {
      const isCodeValid = authenticator.verify({
        token: code,
        secret: user.totp_secret
      });
      
      if (!isCodeValid) {
        return res.status(401).json({ error: 'Invalid 2FA code' });
      }
    }
    
    // Disable 2FA
    await dbPool.query(
      'UPDATE users SET totp_enabled = false, totp_secret = NULL, backup_codes = NULL WHERE id = $1',
      [session.id]
    );
    
    res.json({
      success: true,
      message: '2FA has been disabled'
    });
  } catch (error) {
    console.error('2FA disable error:', error);
    res.status(500).json({ error: 'Failed to disable 2FA' });
  }
});

// Regenerate backup codes
app.post('/api/auth/2fa/backup-codes', async (req, res) => {
  try {
    const sessionId = req.cookies?.yonoo_session;
    if (!sessionId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const session = await validateSession(sessionId);
    if (!session) {
      return res.status(401).json({ error: 'Invalid session' });
    }
    
    const { code } = req.body;
    if (!code) {
      return res.status(400).json({ error: '2FA code is required' });
    }
    
    // Verify current 2FA code
    const userResult = await dbPool.query(
      'SELECT totp_secret, totp_enabled FROM users WHERE id = $1',
      [session.id]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const user = userResult.rows[0];
    
    if (!user.totp_enabled) {
      return res.status(400).json({ error: '2FA is not enabled' });
    }
    
    const isValid = authenticator.verify({
      token: code,
      secret: user.totp_secret
    });
    
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid 2FA code' });
    }
    
    // Generate new backup codes
    const backupCodes = [];
    for (let i = 0; i < 10; i++) {
      backupCodes.push(crypto.randomBytes(4).toString('hex').toUpperCase());
    }
    
    await dbPool.query(
      'UPDATE users SET backup_codes = $1 WHERE id = $2',
      [backupCodes, session.id]
    );
    
    res.json({
      success: true,
      backupCodes
    });
  } catch (error) {
    console.error('Backup codes error:', error);
    res.status(500).json({ error: 'Failed to regenerate backup codes' });
  }
});

// Cleanup expired sessions every hour
setInterval(async () => {
  try {
    const deleted = await cleanupExpiredSessions();
    if (deleted > 0) {
      console.log(`Cleaned up ${deleted} expired sessions`);
    }
  } catch (error) {
    console.error('Session cleanup error:', error.message);
  }
}, 60 * 60 * 1000);

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// Google Generative AI for Nano Banana (Gemini 2.5 Flash Image)
const googleAI = process.env.GOOGLE_API_KEY 
  ? new GoogleGenerativeAI(process.env.GOOGLE_API_KEY)
  : null;

// Nano Banana image generation function
async function generateNanoBananaImage(prompt) {
  if (!googleAI) {
    throw new Error('Google API key not configured');
  }
  
  try {
    // Use Gemini 2.5 Flash with image generation capability
    const model = googleAI.getGenerativeModel({ 
      model: "gemini-2.0-flash-exp-image-generation",
      generationConfig: {
        responseModalities: ["Text", "Image"]
      }
    });
    
    const result = await model.generateContent(prompt);
    const response = result.response;
    
    // Extract image from response
    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        // Return base64 image data
        return {
          imageData: part.inlineData.data,
          mimeType: part.inlineData.mimeType || 'image/png',
          promptUsed: prompt
        };
      }
    }
    
    throw new Error('No image generated in response');
  } catch (error) {
    console.error('Nano Banana generation error:', error.message);
    throw error;
  }
}

const dbPool = createPool();

const rateLimitMap = new Map();
const anonMessageLimits = new Map();

// Helper function to verify Stripe subscription status (MVP version)
// For production: query Stripe API to check active subscription
async function hasActiveSubscription(userId) {
  const client = await dbPool.connect();
  try {
    const result = await client.query(
      `SELECT * FROM subscriptions 
       WHERE user_id = $1 
       AND status = 'active' 
       AND current_period_end > NOW()`,
      [userId]
    );
    
    return result.rows.length > 0;
  } finally {
    client.release();
  }
}

function checkRateLimit(ip) {
  const now = Date.now();
  const oneHour = 60 * 60 * 1000;
  
  if (!rateLimitMap.has(ip)) {
    rateLimitMap.set(ip, []);
  }
  
  const attempts = rateLimitMap.get(ip).filter(timestamp => now - timestamp < oneHour);
  rateLimitMap.set(ip, attempts);
  
  if (attempts.length >= 5) {
    return false;
  }
  
  attempts.push(now);
  rateLimitMap.set(ip, attempts);
  return true;
}

function checkAnonymousMessageLimit(ip) {
  const now = Date.now();
  const oneDay = 24 * 60 * 60 * 1000;
  
  if (!anonMessageLimits.has(ip)) {
    anonMessageLimits.set(ip, { count: 0, resetTime: now + oneDay });
  }
  
  const limit = anonMessageLimits.get(ip);
  
  if (now > limit.resetTime) {
    limit.count = 0;
    limit.resetTime = now + oneDay;
  }
  
  if (limit.count >= 20) {
    return { allowed: false, remaining: 0 };
  }
  
  limit.count++;
  anonMessageLimits.set(ip, limit);
  
  return { allowed: true, remaining: 20 - limit.count };
}

function getAIConfig(taskType) {
  const hasAnthropicKey = process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY.startsWith('sk-ant-');
  
  // Common instruction to prevent AI from adding follow-up questions
  const noFollowUp = " Do NOT include follow-up questions or suggestions at the end of your response. Just answer directly.";
  
  const configs = {
    write: {
      provider: hasAnthropicKey ? "anthropic" : "openai",
      model: hasAnthropicKey ? "claude-sonnet-4-20250514" : "gpt-4o",
      systemPrompt: "You are Yonoo Write, an AI writing assistant. Help the user write and improve texts in a clear, friendly tone." + noFollowUp
    },
    learn: {
      provider: "openai",
      model: "gpt-4o",
      systemPrompt: "You are Yonoo Learn, a patient teacher. Explain things step by step in simple language." + noFollowUp
    },
    ask: {
      provider: "openai",
      model: "gpt-4o",
      systemPrompt: "You are Yonoo Ask, a helpful assistant answering questions concisely and practically." + noFollowUp
    },
    create: {
      provider: hasAnthropicKey ? "anthropic" : "openai",
      model: hasAnthropicKey ? "claude-opus-4-20250514" : "gpt-4o",
      systemPrompt: "You are Yonoo Create, a creative assistant helping with ideas, stories, and concepts." + noFollowUp
    },
    translate: {
      provider: "openai",
      model: "gpt-4o",
      systemPrompt: "You are Yonoo Translate. Translate accurately and keep the tone natural." + noFollowUp
    },
    plan: {
      provider: hasAnthropicKey ? "anthropic" : "openai",
      model: hasAnthropicKey ? "claude-sonnet-4-20250514" : "gpt-4o",
      systemPrompt: "You are Yonoo Plan. Help the user plan tasks, trips, schedules and give clear structured suggestions." + noFollowUp
    },
    fix: {
      provider: "openai",
      model: "gpt-4o",
      systemPrompt: "You are Yonoo Fix. Fix spelling, grammar and clarity while keeping the original meaning." + noFollowUp
    },
    kids: {
      provider: hasAnthropicKey ? "anthropic" : "openai",
      model: hasAnthropicKey ? "claude-haiku-4-20250514" : "gpt-4o",
      systemPrompt: "You are Yonoo Kids. Answer in simple, child-friendly language. No adult topics. Be short and kind." + noFollowUp
    },
    default: {
      provider: "openai",
      model: "gpt-4o",
      systemPrompt: "You are Yonoo, a friendly AI assistant. Be helpful, concise and safe." + noFollowUp
    }
  };
  
  return configs[taskType] || configs.default;
}

app.post('/api/auth/signup', async (req, res) => {
  const { email } = req.body;
  
  try {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }
    
    const user = await getOrCreateUser(email);
    
    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        tier: user.tier
      }
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Failed to register user' });
  }
});

// Alias endpoint for /api/register (same functionality)
app.post('/api/register', async (req, res) => {
  const { email } = req.body;
  
  try {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Email required' });
    }
    
    const user = await getOrCreateUser(email);
    
    // Return simplified response matching the requested format
    res.json({
      userId: user.id,
      tier: user.tier,
      email: user.email
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Could not register user' });
  }
});

app.post('/api/transfer-history', async (req, res) => {
  const { userId, messages, taskType } = req.body;
  
  try {
    if (!userId || !messages) {
      return res.status(400).json({ error: 'userId and messages are required' });
    }
    
    // Get user from database by userId
    const userResult = await dbPool.query('SELECT id, email FROM users WHERE id = $1', [parseInt(userId)]);
    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: 'User not found' });
    }
    const user = userResult.rows[0];
    
    // For MVP: just log the transfer
    // Future: Could save to a chat_history table
    console.log(`📝 Transferring ${messages.length} messages for user ${userId} (${user.email})`);
    console.log(`   Task type: ${taskType || 'default'}`);
    
    // Increment usage count for the transferred messages
    // (Counting both user and assistant messages as message usage)
    const userMessages = messages.filter(m => m.role === 'user').length;
    if (userMessages > 0) {
      await incrementUsage(parseInt(userId), {
        messages: userMessages,
        tokens: 0,
        images: 0
      });
      console.log(`   ✅ Added ${userMessages} messages to usage count`);
    }
    
    res.json({ 
      success: true,
      messagesTransferred: messages.length,
      userMessagesCount: userMessages
    });
  } catch (error) {
    console.error('Transfer history error:', error);
    res.status(500).json({ error: 'Failed to transfer history' });
  }
});

app.get('/api/me', async (req, res) => {
  const { email } = req.query;
  
  try {
    if (!email) {
      return res.status(401).json({ 
        error: 'missing_auth',
        tier: 'free' 
      });
    }
    
    // Get user from database by email
    const userResult = await dbPool.query('SELECT id, email, tier FROM users WHERE email = $1', [email]);
    
    if (userResult.rows.length === 0) {
      return res.status(401).json({ 
        error: 'user_not_found',
        tier: 'free' 
      });
    }
    
    const user = userResult.rows[0];
    
    res.json({
      id: user.id,
      email: user.email,
      tier: user.tier || 'free'
    });
  } catch (error) {
    console.error('Get user info error:', error);
    res.status(500).json({ 
      error: 'cant_load_user',
      tier: 'free' 
    });
  }
});

// Get user info from Stripe checkout session (for auto-login after purchase)
app.get('/api/checkout-session/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    // Retrieve session from Stripe
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    
    if (!session || !session.metadata) {
      return res.status(404).json({ error: 'Session not found' });
    }
    
    const userId = session.metadata.userId;
    const email = session.metadata.email || session.customer_email;
    
    if (!userId || !email) {
      return res.status(400).json({ error: 'Missing user information in session' });
    }
    
    // Get user from database to get token
    const userResult = await dbPool.query(
      'SELECT id, email, token, tier FROM users WHERE id = $1',
      [parseInt(userId)]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const user = userResult.rows[0];
    
    res.json({
      userId: user.id,
      email: user.email,
      token: user.token,
      tier: user.tier
    });
  } catch (error) {
    console.error('Error retrieving checkout session:', error);
    res.status(500).json({ error: 'Failed to retrieve session info' });
  }
});

app.get('/api/analytics', async (req, res) => {
  try {
    const client = await dbPool.connect();
    
    try {
      // Get total users
      const totalUsersResult = await client.query('SELECT COUNT(*) FROM users');
      const totalUsers = parseInt(totalUsersResult.rows[0].count);
      
      // Get free tier users
      const freeUsersResult = await client.query("SELECT COUNT(*) FROM users WHERE tier = 'free'");
      const freeUsers = parseInt(freeUsersResult.rows[0].count);
      
      // Get premium users
      const premiumUsers = totalUsers - freeUsers;
      
      // Get today's signups
      const todaySignupsResult = await client.query(
        "SELECT COUNT(*) FROM users WHERE created_at >= NOW() - INTERVAL '24 hours'"
      );
      const todaySignups = parseInt(todaySignupsResult.rows[0].count);
      
      // Get recent users with usage data
      const usersResult = await client.query(`
        SELECT 
          u.id, 
          u.email, 
          u.tier, 
          u.created_at,
          COALESCE(SUM(us.messages_used), 0) as messages_used
        FROM users u
        LEFT JOIN usage us ON u.id = us.user_id
        GROUP BY u.id, u.email, u.tier, u.created_at
        ORDER BY u.created_at DESC
        LIMIT 50
      `);
      
      res.json({
        stats: {
          totalUsers,
          freeUsers,
          premiumUsers,
          todaySignups
        },
        users: usersResult.rows
      });
      
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({ error: 'Failed to load analytics' });
  }
});

// ==================== VISITOR TRACKING & INVESTOR METRICS ====================

// Track anonymous visitor
app.post('/api/visitor/track', async (req, res) => {
  try {
    const { visitorId, action, duration } = req.body;
    const ip = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('User-Agent');
    
    if (!visitorId) {
      return res.status(400).json({ error: 'visitorId required' });
    }
    
    const client = await dbPool.connect();
    try {
      // Get current week start (Monday) - correctly handles Sunday
      const weekStart = new Date();
      const day = weekStart.getDay();
      const diff = (day === 0 ? 6 : day - 1); // Days since Monday (Sunday = 6 days ago)
      weekStart.setDate(weekStart.getDate() - diff);
      weekStart.setHours(0, 0, 0, 0);
      
      // Upsert visitor
      const result = await client.query(`
        INSERT INTO anonymous_visitors (visitor_id, ip_address, user_agent, week_start, last_visit)
        VALUES ($1, $2, $3, $4, NOW())
        ON CONFLICT (visitor_id) DO UPDATE SET
          last_visit = NOW(),
          total_session_seconds = anonymous_visitors.total_session_seconds + COALESCE($5, 0),
          chats_used = CASE 
            WHEN anonymous_visitors.week_start < $4 THEN 0 
            ELSE anonymous_visitors.chats_used 
          END + CASE WHEN $6 = 'chat' THEN 1 ELSE 0 END,
          images_used = CASE 
            WHEN anonymous_visitors.week_start < $4 THEN 0 
            ELSE anonymous_visitors.images_used 
          END + CASE WHEN $6 = 'image' THEN 1 ELSE 0 END,
          week_start = $4
        RETURNING *
      `, [visitorId, ip, userAgent, weekStart.toISOString().slice(0, 10), duration || 0, action || 'visit']);
      
      const visitor = result.rows[0];
      
      // Calculate remaining
      const chatsRemaining = Math.max(0, 50 - visitor.chats_used);
      const imagesRemaining = Math.max(0, 10 - visitor.images_used);
      const requiresEmail = visitor.chats_used >= 50 || visitor.images_used >= 10;
      
      res.json({
        success: true,
        chatsUsed: visitor.chats_used,
        imagesUsed: visitor.images_used,
        chatsRemaining,
        imagesRemaining,
        requiresEmail,
        weekResetsAt: getNextMondayDate()
      });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Visitor tracking error:', error);
    res.status(500).json({ error: 'Tracking failed' });
  }
});

// Get visitor limits
app.get('/api/visitor/limits/:visitorId', async (req, res) => {
  try {
    const { visitorId } = req.params;
    const client = await dbPool.connect();
    
    try {
      const result = await client.query(
        'SELECT * FROM anonymous_visitors WHERE visitor_id = $1',
        [visitorId]
      );
      
      if (result.rows.length === 0) {
        return res.json({
          chatsUsed: 0,
          imagesUsed: 0,
          chatsRemaining: 100,
          imagesRemaining: 10,
          requiresEmail: false
        });
      }
      
      const visitor = result.rows[0];
      
      // Check if week has reset - correctly handles Sunday
      const weekStart = new Date();
      const day = weekStart.getDay();
      const diff = (day === 0 ? 6 : day - 1); // Days since Monday (Sunday = 6 days ago)
      weekStart.setDate(weekStart.getDate() - diff);
      weekStart.setHours(0, 0, 0, 0);
      
      const storedWeekStart = new Date(visitor.week_start);
      const needsReset = storedWeekStart < weekStart;
      
      const chatsUsed = needsReset ? 0 : visitor.chats_used;
      const imagesUsed = needsReset ? 0 : visitor.images_used;
      
      res.json({
        chatsUsed,
        imagesUsed,
        chatsRemaining: Math.max(0, 50 - chatsUsed),
        imagesRemaining: Math.max(0, 10 - imagesUsed),
        requiresEmail: chatsUsed >= 50 || imagesUsed >= 10,
        weekResetsAt: getNextMondayDate()
      });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Get visitor limits error:', error);
    res.status(500).json({ error: 'Failed to get limits' });
  }
});

// Convert anonymous visitor to registered user
app.post('/api/visitor/convert', async (req, res) => {
  try {
    const { visitorId, userId } = req.body;
    
    if (!visitorId || !userId) {
      return res.status(400).json({ error: 'visitorId and userId required' });
    }
    
    const client = await dbPool.connect();
    try {
      await client.query(
        'UPDATE anonymous_visitors SET converted_to_user_id = $1 WHERE visitor_id = $2',
        [userId, visitorId]
      );
      res.json({ success: true });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Visitor conversion error:', error);
    res.status(500).json({ error: 'Conversion failed' });
  }
});

// Log session for duration tracking
app.post('/api/session/log', async (req, res) => {
  try {
    const { visitorId, userId, action, duration, chats, pages } = req.body;
    const client = await dbPool.connect();
    
    try {
      if (action === 'start') {
        const result = await client.query(
          'INSERT INTO session_logs (visitor_id, user_id) VALUES ($1, $2) RETURNING id',
          [visitorId, userId || null]
        );
        res.json({ sessionId: result.rows[0].id });
      } else if (action === 'end') {
        await client.query(`
          UPDATE session_logs 
          SET session_end = NOW(), 
              duration_seconds = $1,
              chats_in_session = COALESCE($2, 0),
              pages_visited = COALESCE($3, 1)
          WHERE visitor_id = $4 AND session_end IS NULL
          ORDER BY session_start DESC LIMIT 1
        `, [duration, chats, pages, visitorId]);
        res.json({ success: true });
      }
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Session log error:', error);
    res.status(500).json({ error: 'Session logging failed' });
  }
});

// VISITOR TRACKING - Track page views for funnel analytics
app.post('/api/track/pageview', async (req, res) => {
  try {
    const { visitorId, page, referrer } = req.body;
    
    // Update or insert daily analytics
    await dbPool.query(`
      INSERT INTO daily_analytics (date, unique_visitors, page_views)
      VALUES (CURRENT_DATE, 1, 1)
      ON CONFLICT (date) 
      DO UPDATE SET 
        page_views = daily_analytics.page_views + 1,
        updated_at = NOW()
    `);
    
    // Track unique visitor for today (using session_logs)
    const existing = await dbPool.query(
      `SELECT id FROM session_logs 
       WHERE visitor_id = $1 AND DATE(session_start) = CURRENT_DATE`,
      [visitorId]
    );
    
    if (existing.rows.length === 0) {
      // New unique visitor today
      await dbPool.query(`
        UPDATE daily_analytics 
        SET unique_visitors = unique_visitors + 1 
        WHERE date = CURRENT_DATE
      `);
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Pageview tracking error:', error);
    res.json({ success: false });
  }
});

// Aggregate daily analytics (call this periodically or on dashboard load)
async function aggregateDailyAnalytics() {
  try {
    const today = new Date().toISOString().split('T')[0];
    
    // Get today's stats from various tables
    const stats = await dbPool.query(`
      SELECT 
        (SELECT COUNT(DISTINCT visitor_id) FROM session_logs WHERE DATE(session_start) = CURRENT_DATE) as unique_visitors,
        (SELECT COUNT(*) FROM users WHERE DATE(created_at) = CURRENT_DATE) as new_registrations,
        (SELECT COUNT(*) FROM anonymous_visitors WHERE converted_to_user_id IS NOT NULL AND DATE(last_visit) = CURRENT_DATE) as conversions,
        (SELECT COALESCE(SUM(messages_used), 0) FROM usage WHERE date = CURRENT_DATE) as total_chats,
        (SELECT COALESCE(AVG(duration_seconds), 0) FROM session_logs WHERE DATE(session_start) = CURRENT_DATE AND duration_seconds > 0) as avg_session
    `);
    
    // Get tier distribution
    const tiers = await dbPool.query(`
      SELECT tier, COUNT(*) as count FROM users GROUP BY tier
    `);
    
    const tierCounts = { free: 0, student: 0, one: 0, family: 0, pro: 0 };
    tiers.rows.forEach(r => {
      if (tierCounts.hasOwnProperty(r.tier)) {
        tierCounts[r.tier] = parseInt(r.count);
      }
    });
    
    // Upsert daily analytics
    await dbPool.query(`
      INSERT INTO daily_analytics (
        date, unique_visitors, new_registrations, anonymous_to_registered,
        tier_free, tier_student, tier_one, tier_family, tier_pro,
        total_chats, avg_session_seconds
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (date) DO UPDATE SET
        unique_visitors = EXCLUDED.unique_visitors,
        new_registrations = EXCLUDED.new_registrations,
        anonymous_to_registered = EXCLUDED.anonymous_to_registered,
        tier_free = EXCLUDED.tier_free,
        tier_student = EXCLUDED.tier_student,
        tier_one = EXCLUDED.tier_one,
        tier_family = EXCLUDED.tier_family,
        tier_pro = EXCLUDED.tier_pro,
        total_chats = EXCLUDED.total_chats,
        avg_session_seconds = EXCLUDED.avg_session_seconds,
        updated_at = NOW()
    `, [
      today,
      parseInt(stats.rows[0].unique_visitors) || 0,
      parseInt(stats.rows[0].new_registrations) || 0,
      parseInt(stats.rows[0].conversions) || 0,
      tierCounts.free,
      tierCounts.student,
      tierCounts.one,
      tierCounts.family,
      tierCounts.pro,
      parseInt(stats.rows[0].total_chats) || 0,
      Math.round(parseFloat(stats.rows[0].avg_session) || 0)
    ]);
    
    return true;
  } catch (error) {
    console.error('Daily analytics aggregation error:', error);
    return false;
  }
}

// INVESTOR DASHBOARD - Comprehensive metrics
app.get('/api/investor/metrics', async (req, res) => {
  // Aggregate today's analytics first
  await aggregateDailyAnalytics();
  try {
    const client = await dbPool.connect();
    
    try {
      // Total registered users (with email)
      const registeredResult = await client.query('SELECT COUNT(*) FROM users');
      const totalRegistered = parseInt(registeredResult.rows[0].count);
      
      // Anonymous visitors (no email yet)
      const anonResult = await client.query('SELECT COUNT(*) FROM anonymous_visitors WHERE converted_to_user_id IS NULL');
      const totalAnonymous = parseInt(anonResult.rows[0].count);
      
      // Conversion rate
      const convertedResult = await client.query('SELECT COUNT(*) FROM anonymous_visitors WHERE converted_to_user_id IS NOT NULL');
      const totalConverted = parseInt(convertedResult.rows[0].count);
      const conversionRate = totalAnonymous + totalConverted > 0 
        ? ((totalConverted / (totalAnonymous + totalConverted)) * 100).toFixed(1) 
        : 0;
      
      // Total chats (all time)
      const chatsResult = await client.query('SELECT COALESCE(SUM(messages_used), 0) as total FROM usage');
      const totalChats = parseInt(chatsResult.rows[0].total);
      
      // Chats this week
      const weeklyChatsResult = await client.query(`
        SELECT COALESCE(SUM(messages_used), 0) as total FROM usage 
        WHERE date >= DATE_TRUNC('week', NOW())
      `);
      const weeklyChats = parseInt(weeklyChatsResult.rows[0].total);
      
      // Anonymous chats this week
      const anonChatsResult = await client.query(`
        SELECT COALESCE(SUM(chats_used), 0) as total FROM anonymous_visitors 
        WHERE week_start >= DATE_TRUNC('week', NOW())
      `);
      const anonWeeklyChats = parseInt(anonChatsResult.rows[0].total);
      
      // Average session duration
      const avgSessionResult = await client.query(`
        SELECT COALESCE(AVG(duration_seconds), 0) as avg_duration FROM session_logs 
        WHERE duration_seconds IS NOT NULL AND duration_seconds > 0
      `);
      const avgSessionSeconds = Math.round(parseFloat(avgSessionResult.rows[0].avg_duration));
      
      // Users by tier
      const tierResult = await client.query(`
        SELECT tier, COUNT(*) as count FROM users GROUP BY tier
      `);
      const usersByTier = {};
      tierResult.rows.forEach(row => {
        usersByTier[row.tier] = parseInt(row.count);
      });
      
      // Today's activity
      const todayResult = await client.query(`
        SELECT COUNT(*) as new_users FROM users WHERE created_at >= NOW() - INTERVAL '24 hours'
      `);
      const newUsersToday = parseInt(todayResult.rows[0].new_users);
      
      // Today's visitors
      const todayVisitorsResult = await client.query(`
        SELECT COUNT(*) as visitors FROM anonymous_visitors WHERE last_visit >= NOW() - INTERVAL '24 hours'
      `);
      const visitorsToday = parseInt(todayVisitorsResult.rows[0].visitors);
      
      // Weekly growth (users)
      const weekAgoResult = await client.query(`
        SELECT COUNT(*) as count FROM users WHERE created_at < NOW() - INTERVAL '7 days'
      `);
      const usersWeekAgo = parseInt(weekAgoResult.rows[0].count);
      const weeklyGrowth = usersWeekAgo > 0 
        ? (((totalRegistered - usersWeekAgo) / usersWeekAgo) * 100).toFixed(1) 
        : totalRegistered > 0 ? 100 : 0;
      
      // Recent signups (last 10)
      const recentSignupsResult = await client.query(`
        SELECT email, tier, created_at FROM users ORDER BY created_at DESC LIMIT 10
      `);
      
      // Daily active users (DAU) - users who chatted today
      const dauResult = await client.query(`
        SELECT COUNT(DISTINCT user_id) as dau FROM usage WHERE date = CURRENT_DATE
      `);
      const dau = parseInt(dauResult.rows[0].dau);
      
      // Waitlist count
      const waitlistResult = await client.query('SELECT COUNT(*) FROM waitlist_signups');
      const waitlistCount = parseInt(waitlistResult.rows[0].count);
      
      // Student Program metrics - REAL DATA ONLY
      const studentCountResult = await client.query(`
        SELECT COUNT(*) FROM waitlist_signups WHERE university IS NOT NULL AND university != ''
      `);
      const studentAmbassadors = parseInt(studentCountResult.rows[0].count);
      
      const universitiesResult = await client.query(`
        SELECT COUNT(DISTINCT university) FROM waitlist_signups WHERE university IS NOT NULL AND university != ''
      `);
      const universitiesReached = parseInt(universitiesResult.rows[0].count);
      
      const referralsResult = await client.query(`
        SELECT COUNT(*) FROM referrals WHERE status = 'completed'
      `);
      const totalReferrals = parseInt(referralsResult.rows[0].count);
      const referralRate = studentAmbassadors > 0 ? (totalReferrals / studentAmbassadors) : 0;
      const viralCoefficient = studentAmbassadors > 0 && totalReferrals > 0 ? (1 + (totalReferrals / studentAmbassadors)) : 0;
      
      const leaderboardResult = await client.query(`
        SELECT university, COUNT(*) as count 
        FROM waitlist_signups 
        WHERE university IS NOT NULL AND university != '' 
        GROUP BY university 
        ORDER BY count DESC 
        LIMIT 10
      `);
      
      // Real leaderboard data only
      const studentLeaderboard = leaderboardResult.rows.map(r => ({
        university: r.university,
        count: parseInt(r.count)
      }));
      
      // Get funnel analytics (last 7 days)
      const funnelResult = await client.query(`
        SELECT 
          date,
          unique_visitors,
          page_views,
          new_registrations,
          anonymous_to_registered,
          tier_free,
          tier_student,
          tier_one,
          tier_family,
          tier_pro,
          total_chats
        FROM daily_analytics
        WHERE date >= CURRENT_DATE - INTERVAL '7 days'
        ORDER BY date DESC
      `);
      
      const funnel = {
        daily: funnelResult.rows,
        totals: {
          visitors: funnelResult.rows.reduce((sum, r) => sum + (parseInt(r.unique_visitors) || 0), 0),
          registrations: funnelResult.rows.reduce((sum, r) => sum + (parseInt(r.new_registrations) || 0), 0),
          conversions: funnelResult.rows.reduce((sum, r) => sum + (parseInt(r.anonymous_to_registered) || 0), 0),
          chats: funnelResult.rows.reduce((sum, r) => sum + (parseInt(r.total_chats) || 0), 0)
        },
        rates: {
          visitorToRegistration: 0,
          registrationToActive: 0,
          freeToPaid: 0
        }
      };
      
      // Calculate conversion rates
      if (funnel.totals.visitors > 0) {
        funnel.rates.visitorToRegistration = ((funnel.totals.registrations / funnel.totals.visitors) * 100).toFixed(1);
      }
      if (totalRegistered > 0) {
        const paidUsers = (usersByTier.student || 0) + (usersByTier.one || 0) + (usersByTier.family || 0) + (usersByTier.pro || 0);
        funnel.rates.freeToPaid = ((paidUsers / totalRegistered) * 100).toFixed(1);
      }
      if (funnel.totals.registrations > 0 && dau > 0) {
        funnel.rates.registrationToActive = ((dau / funnel.totals.registrations) * 100).toFixed(1);
      }
      
      res.json({
        overview: {
          totalUsers: totalRegistered + totalAnonymous,
          registeredUsers: totalRegistered,
          anonymousVisitors: totalAnonymous,
          conversionRate: parseFloat(conversionRate),
          waitlistSignups: waitlistCount
        },
        engagement: {
          totalChatsAllTime: totalChats + anonWeeklyChats,
          weeklyChats: weeklyChats + anonWeeklyChats,
          avgSessionMinutes: Math.round(avgSessionSeconds / 60),
          dailyActiveUsers: dau
        },
        growth: {
          newUsersToday,
          visitorsToday,
          weeklyGrowthPercent: parseFloat(weeklyGrowth)
        },
        studentProgram: {
          ambassadors: studentAmbassadors,
          universities: universitiesReached,
          referralRate: referralRate,
          viralCoefficient: viralCoefficient,
          leaderboard: studentLeaderboard
        },
        funnel: funnel,
        tiers: usersByTier,
        recentSignups: recentSignupsResult.rows,
        timestamp: new Date().toISOString()
      });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Investor metrics error:', error);
    res.status(500).json({ error: 'Failed to load metrics' });
  }
});

function getNextMondayDate() {
  const now = new Date();
  const daysUntilMonday = (8 - now.getDay()) % 7 || 7;
  const nextMonday = new Date(now);
  nextMonday.setDate(now.getDate() + daysUntilMonday);
  nextMonday.setHours(0, 0, 0, 0);
  return nextMonday.toISOString();
}

// Diagnostics endpoint for admin panel
app.get('/api/diagnostics', async (req, res) => {
  try {
    // Get provider status and composer mode config
    const diagnostics = {
      providers: Object.entries(PROVIDER_STATUS).map(([provider, available]) => ({
        provider,
        available,
        model: {
          openai: 'GPT-4o',
          anthropic: 'Claude Sonnet 4',
          gemini: 'Gemini 2.0',
          deepseek: 'DeepSeek Chat',
          grok: 'Grok 3',
          perplexity: 'Perplexity Sonar',
          llama: 'Llama 3.3 70B'
        }[provider]
      })),
      composerModes: Object.entries(COMPOSER_MODE_CONFIG).map(([mode, config]) => ({
        mode,
        preferredProvider: config.provider,
        description: config.description,
        providerAvailable: config.provider === 'auto' || (config.provider === 'claude' ? PROVIDER_STATUS.anthropic : PROVIDER_STATUS[config.provider])
      })),
      routingTestQueries: [
        { query: "Write a poem about the sunset", expectedIntent: "creative", expectedProvider: "claude" },
        { query: "What's happening in the stock market today?", expectedIntent: "research", expectedProvider: "perplexity" },
        { query: "Solve this equation: 2x + 5 = 15", expectedIntent: "analytical", expectedProvider: "deepseek" },
        { query: "Write a Python function to sort a list", expectedIntent: "coding", expectedProvider: "openai" },
        { query: "Hello, how are you?", expectedIntent: "conversational", expectedProvider: "llama" },
        { query: "Translate 'hello' to German", expectedIntent: "translation", expectedProvider: "grok" }
      ],
      demoMode: process.env.YONOO_DEMO_MODE === 'true',
      timestamp: new Date().toISOString()
    };
    
    res.json(diagnostics);
  } catch (error) {
    console.error('Diagnostics error:', error);
    res.status(500).json({ error: 'Failed to load diagnostics' });
  }
});

// Video storage: in-memory cache of videoId -> objectPath mapping
// This is backed by the database (generated_videos table) for persistence across restarts
const videoStorageMap = new Map();

// Helper function to save video to Object Storage and database
async function saveVideoToStorage(videoId, videoBuffer, prompt = null, userId = null) {
  try {
    const privateObjectDir = process.env.PRIVATE_OBJECT_DIR;
    if (!privateObjectDir) {
      console.log('🎬 PRIVATE_OBJECT_DIR not set, skipping permanent storage');
      return null;
    }
    
    const objectPath = `/objects/videos/${videoId}.mp4`;
    const fullPath = `${privateObjectDir}/videos/${videoId}.mp4`;
    
    // Parse path for GCS upload
    const pathParts = fullPath.split('/');
    if (pathParts.length < 3) {
      throw new Error('Invalid storage path');
    }
    const bucketName = pathParts[1];
    const objectName = pathParts.slice(2).join('/');
    
    // Get presigned URL for upload
    const uploadURL = await (async () => {
      const request = {
        bucket_name: bucketName,
        object_name: objectName,
        method: 'PUT',
        expires_at: new Date(Date.now() + 900 * 1000).toISOString(),
      };
      const response = await fetch(
        'http://127.0.0.1:1106/object-storage/signed-object-url',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(request),
        }
      );
      if (!response.ok) {
        throw new Error(`Failed to get upload URL: ${response.status}`);
      }
      const { signed_url } = await response.json();
      return signed_url;
    })();
    
    // Upload video buffer to Object Storage
    const uploadResponse = await fetch(uploadURL, {
      method: 'PUT',
      body: videoBuffer,
      headers: { 'Content-Type': 'video/mp4' }
    });
    
    if (!uploadResponse.ok) {
      throw new Error(`Upload failed: ${uploadResponse.status}`);
    }
    
    console.log(`🎬 Video ${videoId} saved to Object Storage: ${objectPath}`);
    
    // Store mapping in memory cache
    videoStorageMap.set(videoId, objectPath);
    
    // Also persist to database for cross-restart persistence
    try {
      await saveVideoMapping(pool, videoId, objectPath, prompt, userId, videoBuffer.length, null);
      console.log(`🎬 Video ${videoId} mapping persisted to database`);
    } catch (dbErr) {
      console.error(`🎬 Failed to persist video mapping to database:`, dbErr.message);
    }
    
    return objectPath;
  } catch (error) {
    console.error(`🎬 Failed to save video to storage:`, error.message);
    return null;
  }
}

// Helper function to get video from Object Storage
async function getVideoFromStorage(videoId) {
  try {
    const privateObjectDir = process.env.PRIVATE_OBJECT_DIR;
    if (!privateObjectDir) return null;
    
    // Check memory cache first, then database
    let objectPath = videoStorageMap.get(videoId);
    
    if (!objectPath) {
      // Check database for persisted mapping
      const dbMapping = await getVideoMapping(pool, videoId);
      if (dbMapping) {
        objectPath = dbMapping.object_path;
        // Cache it in memory for faster future lookups
        videoStorageMap.set(videoId, objectPath);
        console.log(`🎬 Loaded video mapping from database: ${videoId} -> ${objectPath}`);
      }
    }
    
    if (!objectPath) {
      // Try constructing the path (in case neither cache nor DB has it)
      const tryPath = `/objects/videos/${videoId}.mp4`;
      const fullPath = `${privateObjectDir}/videos/${videoId}.mp4`;
      const pathParts = fullPath.split('/');
      const bucketName = pathParts[1];
      const objectName = pathParts.slice(2).join('/');
      
      // Get download URL
      const request = {
        bucket_name: bucketName,
        object_name: objectName,
        method: 'GET',
        expires_at: new Date(Date.now() + 3600 * 1000).toISOString(),
      };
      const response = await fetch(
        'http://127.0.0.1:1106/object-storage/signed-object-url',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(request),
        }
      );
      if (!response.ok) return null;
      
      const { signed_url } = await response.json();
      
      // Fetch video from storage
      const videoResponse = await fetch(signed_url);
      if (!videoResponse.ok) return null;
      
      const buffer = await videoResponse.arrayBuffer();
      return Buffer.from(buffer);
    }
    
    // Get download URL for known path
    const fullPath = `${privateObjectDir}${objectPath.slice('/objects'.length)}`;
    const pathParts = fullPath.split('/');
    const bucketName = pathParts[1];
    const objectName = pathParts.slice(2).join('/');
    
    const request = {
      bucket_name: bucketName,
      object_name: objectName,
      method: 'GET',
      expires_at: new Date(Date.now() + 3600 * 1000).toISOString(),
    };
    const response = await fetch(
      'http://127.0.0.1:1106/object-storage/signed-object-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      }
    );
    if (!response.ok) return null;
    
    const { signed_url } = await response.json();
    const videoResponse = await fetch(signed_url);
    if (!videoResponse.ok) return null;
    
    return Buffer.from(await videoResponse.arrayBuffer());
  } catch (error) {
    console.error(`🎬 Failed to get video from storage:`, error.message);
    return null;
  }
}

// Video streaming endpoint - serves from Object Storage first, OpenAI as fallback
// Videos are permanently stored, so shared links never expire!
app.get('/api/video/stream/:videoId', async (req, res) => {
  const { videoId } = req.params;
  
  if (!videoId) {
    return res.status(400).json({ error: 'Video ID required' });
  }
  
  try {
    console.log(`🎬 Streaming video: ${videoId}`);
    
    // Try Object Storage first (permanent storage)
    let buffer = await getVideoFromStorage(videoId);
    
    if (buffer) {
      console.log(`🎬 Serving ${videoId} from Object Storage (permanent)`);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Cache-Control', 'public, max-age=86400'); // 24 hour cache
      return res.send(buffer);
    }
    
    // Fallback: Try OpenAI (may fail if video expired after 1 hour)
    console.log(`🎬 Trying OpenAI for ${videoId} (fallback)`);
    const videoResponse = await openai.videos.downloadContent(videoId);
    const arrayBuffer = await videoResponse.arrayBuffer();
    buffer = Buffer.from(arrayBuffer);
    
    // Save to permanent storage for future requests
    saveVideoToStorage(videoId, buffer).catch(err => {
      console.error('🎬 Background save failed:', err.message);
    });
    
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buffer);
  } catch (error) {
    console.error('🎬 Video stream error:', error.message);
    res.status(404).json({ 
      error: 'Failed to stream video',
      message: '404 The video is no longer available. Downloads expire after 1 hours.'
    });
  }
});

// Ping test endpoint for individual providers
app.post('/api/diagnostics/ping', async (req, res) => {
  const { provider } = req.body;
  
  try {
    if (!provider) {
      return res.status(400).json({ error: 'provider is required' });
    }
    
    const startTime = Date.now();
    let success = false;
    let error = null;
    let model = null;
    
    // Simple ping test with minimal token usage
    const testMessage = "Respond with only the word 'pong'";
    
    try {
      const result = await routeAI({
        tier: 'pro', // Use premium routing for ping tests
        taskType: 'default',
        messages: [],
        userMessage: `[${provider === 'perplexity' ? 'Web Search' : provider === 'claude' ? 'Creative' : provider === 'deepseek' ? 'Analyze' : provider === 'llama' ? 'Fast' : 'Deep Research'}] ${testMessage}`,
        composerMode: 'default'
      });
      
      success = result && result.text;
      model = result.model;
    } catch (e) {
      error = e.message;
    }
    
    const responseTime = Date.now() - startTime;
    
    res.json({
      provider,
      success,
      responseTime,
      model,
      error,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Ping test error:', error);
    res.status(500).json({ error: 'Ping test failed', details: error.message });
  }
});

// Family Management Endpoints

// POST /api/family/details - Get family group details for logged-in user
app.post('/api/family/details', async (req, res) => {
  const { userId } = req.body;
  
  try {
    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }
    
    // Get user's family group ID
    const userResult = await dbPool.query(
      'SELECT family_group_id, is_family_admin FROM users WHERE id = $1',
      [parseInt(userId)]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const user = userResult.rows[0];
    
    if (!user.family_group_id) {
      return res.status(404).json({ error: 'Not part of a family group' });
    }
    
    // Get family group details
    const familyDetails = await getFamilyGroupDetails(dbPool, user.family_group_id);
    
    if (!familyDetails) {
      return res.status(404).json({ error: 'Family group not found' });
    }
    
    res.json({
      success: true,
      familyGroup: {
        id: familyDetails.id,
        inviteCode: familyDetails.invite_code,
        maxMembers: familyDetails.max_members,
        currentMembers: familyDetails.currentMembers,
        adminEmail: familyDetails.admin_email,
        isAdmin: user.is_family_admin,
        members: familyDetails.members.map(m => ({
          id: m.id,
          email: m.email,
          isAdmin: m.is_family_admin,
          joinedAt: m.created_at
        }))
      }
    });
  } catch (error) {
    console.error('Get family details error:', error);
    res.status(500).json({ error: 'Failed to get family details' });
  }
});

// POST /api/family/join - Join a family group using invite code
app.post('/api/family/join', async (req, res) => {
  const { userId, inviteCode } = req.body;
  
  try {
    if (!userId || !inviteCode) {
      return res.status(400).json({ error: 'userId and inviteCode are required' });
    }
    
    // Check if user already has a family group
    const userResult = await dbPool.query(
      'SELECT family_group_id FROM users WHERE id = $1',
      [parseInt(userId)]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    if (userResult.rows[0].family_group_id) {
      return res.status(400).json({ error: 'Already part of a family group' });
    }
    
    // Join the family group
    const result = await joinFamilyGroup(dbPool, parseInt(userId), inviteCode);
    
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }
    
    res.json({
      success: true,
      message: 'Successfully joined family group',
      familyGroupId: result.familyGroupId
    });
  } catch (error) {
    console.error('Join family error:', error);
    res.status(500).json({ error: 'Failed to join family group' });
  }
});

// POST /api/family/remove-member - Remove a member (admin only)
app.post('/api/family/remove-member', async (req, res) => {
  const { adminUserId, memberUserId } = req.body;
  
  try {
    if (!adminUserId || !memberUserId) {
      return res.status(400).json({ error: 'adminUserId and memberUserId are required' });
    }
    
    // Prevent admin from removing themselves
    if (parseInt(adminUserId) === parseInt(memberUserId)) {
      return res.status(400).json({ error: 'Cannot remove yourself as admin' });
    }
    
    // Remove the member
    const result = await removeFamilyMember(dbPool, parseInt(adminUserId), parseInt(memberUserId));
    
    if (!result.success) {
      return res.status(403).json({ error: result.error });
    }
    
    res.json({
      success: true,
      message: 'Member removed from family group'
    });
  } catch (error) {
    console.error('Remove family member error:', error);
    res.status(500).json({ error: 'Failed to remove family member' });
  }
});

// ==================== IMPORT CHAT HISTORY ENDPOINTS ====================

app.get('/api/import/stats', async (req, res) => {
  try {
    const sessionId = req.cookies?.yonoo_session;
    if (!sessionId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const session = await validateSession(sessionId);
    if (!session) {
      return res.status(401).json({ error: 'Invalid session' });
    }
    
    const stats = await getImportStats(session.id);
    res.json(stats);
  } catch (error) {
    console.error('Get import stats error:', error);
    res.status(500).json({ error: 'Failed to get import stats' });
  }
});

app.get('/api/import/conversations', async (req, res) => {
  try {
    // SECURITY: Require login to view chat history
    const authSessionId = req.cookies?.yonoo_session;
    if (!authSessionId) {
      return res.status(401).json({ error: 'Login required to view chat history' });
    }
    
    const session = await validateSession(authSessionId);
    if (!session) {
      return res.status(401).json({ error: 'Invalid session - please login again' });
    }
    
    const { limit = 50, offset = 0, provider } = req.query;
    
    // Pass import session ID to auto-claim session-based imports
    const importSessionId = req.cookies?.yonoo_import_session;
    
    const conversations = await getImportedConversations(session.id, {
      limit: parseInt(limit),
      offset: parseInt(offset),
      provider: provider || null,
      sessionId: importSessionId
    });
    
    res.json(conversations);
  } catch (error) {
    console.error('Get imported conversations error:', error);
    res.status(500).json({ error: 'Failed to get imported conversations' });
  }
});

app.get('/api/import/conversation/:id', async (req, res) => {
  try {
    // SECURITY: Require login to view chat history
    const authSessionId = req.cookies?.yonoo_session;
    if (!authSessionId) {
      return res.status(401).json({ error: 'Login required to view chat history' });
    }
    
    const session = await validateSession(authSessionId);
    if (!session) {
      return res.status(401).json({ error: 'Invalid session - please login again' });
    }
    
    const conversation = await getImportedConversation(session.id, parseInt(req.params.id));
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    
    res.json(conversation);
  } catch (error) {
    console.error('Get imported conversation error:', error);
    res.status(500).json({ error: 'Failed to get conversation' });
  }
});

// Helper to get or create import session ID
function getOrCreateImportSession(req, res) {
  let importSessionId = req.cookies?.yonoo_import_session;
  if (!importSessionId) {
    importSessionId = crypto.randomUUID();
    res.cookie('yonoo_import_session', importSessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 365 * 24 * 60 * 60 * 1000 // 1 year
    });
  }
  return importSessionId;
}

// Auto-detect provider and import
app.post('/api/import/auto', async (req, res) => {
  try {
    const { data, forceReimport } = req.body;
    if (!data) {
      return res.status(400).json({ error: 'No data provided' });
    }
    
    const detectedProvider = detectAIProvider(data);
    console.log(`🔍 Auto-detected provider: ${detectedProvider || 'unknown'}`);
    
    if (!detectedProvider) {
      return res.status(400).json({ 
        error: 'Could not detect AI provider. Please select manually.',
        detected: null
      });
    }
    
    // Parse with appropriate parser
    let conversations = [];
    switch (detectedProvider) {
      case 'chatgpt':
        conversations = parseChatGPTExport(data);
        break;
      case 'claude':
        conversations = parseClaudeExport(data);
        break;
      case 'gemini':
        conversations = parseGeminiExport(data);
        break;
      default:
        return res.status(400).json({ 
          error: `Detected ${detectedProvider} but no parser available yet`,
          detected: detectedProvider
        });
    }
    
    // Get import session for tracking
    const importSessionId = getOrCreateImportSession(req, res);
    
    // Get user ID if authenticated
    let userId = null;
    const authSessionId = req.cookies?.yonoo_session;
    if (authSessionId) {
      const session = await validateSession(authSessionId);
      if (session) userId = session.id;
    }
    
    // Save to database with user ID or session ID
    try {
      const jobId = await createImportJob(userId, detectedProvider);
      let imported = 0;
      let skipped = 0;
      
      for (const conv of conversations) {
        const result = await importConversation(userId, detectedProvider, conv, importSessionId, forceReimport);
        if (result.success) imported++;
        else if (result.reason === 'duplicate') skipped++;
      }
      
      await updateImportJob(jobId, {
        status: 'completed',
        totalConversations: conversations.length,
        importedConversations: imported,
        skippedDuplicates: skipped
      });
      
      console.log(`✅ Auto import (${detectedProvider}) saved: ${imported} imported, ${skipped} skipped`);
    } catch (dbError) {
      console.log('⚠️ Database save failed:', dbError.message);
    }
    
    res.json({
      success: true,
      detected: detectedProvider,
      conversations,
      total: conversations.length
    });
  } catch (error) {
    console.error('Auto import error:', error);
    res.status(500).json({ error: 'Import failed: ' + error.message });
  }
});

app.post('/api/import/chatgpt', async (req, res) => {
  try {
    const { data, forceReimport } = req.body;
    if (!data || !Array.isArray(data)) {
      return res.status(400).json({ error: 'Invalid data format. Expected an array of conversations.' });
    }
    
    console.log(`📥 ChatGPT import started - ${data.length} conversations${forceReimport ? ' (force reimport)' : ''}`);
    
    const conversations = parseChatGPTExport(data);
    
    // Get import session for tracking
    const importSessionId = getOrCreateImportSession(req, res);
    
    // Get user ID if authenticated
    let userId = null;
    const authSessionId = req.cookies?.yonoo_session;
    if (authSessionId) {
      const session = await validateSession(authSessionId);
      if (session) userId = session.id;
    }
    
    // Save to database with user ID or session ID
    try {
      const jobId = await createImportJob(userId, 'chatgpt');
      let imported = 0;
      let skipped = 0;
      
      for (const conv of conversations) {
        const result = await importConversation(userId, 'chatgpt', conv, importSessionId, forceReimport);
        if (result.success) {
          imported++;
        } else if (result.reason === 'duplicate') {
          skipped++;
        }
      }
      
      await updateImportJob(jobId, {
        status: 'completed',
        totalConversations: conversations.length,
        importedConversations: imported,
        skippedDuplicates: skipped
      });
      
      console.log(`✅ ChatGPT import saved: ${imported} imported, ${skipped} skipped`);
    } catch (dbError) {
      console.log('⚠️ Database save failed:', dbError.message);
    }
    
    console.log(`✅ ChatGPT import parsed: ${conversations.length} conversations`);
    
    res.json({
      success: true,
      conversations,
      total: conversations.length
    });
  } catch (error) {
    console.error('ChatGPT import error:', error);
    res.status(500).json({ error: 'Import failed: ' + error.message });
  }
});

app.post('/api/import/claude', async (req, res) => {
  try {
    const { data, forceReimport } = req.body;
    if (!data) {
      return res.status(400).json({ error: 'Invalid data format' });
    }
    
    console.log(`📥 Claude import started${forceReimport ? ' (force reimport)' : ''}`);
    
    const conversations = parseClaudeExport(data);
    
    // Get import session for tracking
    const importSessionId = getOrCreateImportSession(req, res);
    
    // Get user ID if authenticated
    let userId = null;
    const authSessionId = req.cookies?.yonoo_session;
    if (authSessionId) {
      const session = await validateSession(authSessionId);
      if (session) userId = session.id;
    }
    
    // Save to database with user ID or session ID
    try {
      const jobId = await createImportJob(userId, 'claude');
      let imported = 0;
      let skipped = 0;
      
      for (const conv of conversations) {
        const result = await importConversation(userId, 'claude', conv, importSessionId, forceReimport);
        if (result.success) {
          imported++;
        } else if (result.reason === 'duplicate') {
          skipped++;
        }
      }
      
      await updateImportJob(jobId, {
        status: 'completed',
        totalConversations: conversations.length,
        importedConversations: imported,
        skippedDuplicates: skipped
      });
      
      console.log(`✅ Claude import saved: ${imported} imported, ${skipped} skipped`);
    } catch (dbError) {
      console.log('⚠️ Database save failed:', dbError.message);
    }
    
    console.log(`✅ Claude import parsed: ${conversations.length} conversations`);
    
    res.json({
      success: true,
      conversations,
      total: conversations.length
    });
  } catch (error) {
    console.error('Claude import error:', error);
    res.status(500).json({ error: 'Import failed: ' + error.message });
  }
});

app.post('/api/import/gemini', async (req, res) => {
  try {
    const { data, forceReimport } = req.body;
    if (!data) {
      return res.status(400).json({ error: 'Invalid data format' });
    }
    
    console.log(`📥 Gemini import started${forceReimport ? ' (force reimport)' : ''}`);
    
    const conversations = parseGeminiExport(data);
    
    // Get import session for tracking
    const importSessionId = getOrCreateImportSession(req, res);
    
    // Get user ID if authenticated
    let userId = null;
    const authSessionId = req.cookies?.yonoo_session;
    if (authSessionId) {
      const session = await validateSession(authSessionId);
      if (session) userId = session.id;
    }
    
    // Save to database with user ID or session ID
    try {
      const jobId = await createImportJob(userId, 'gemini');
      let imported = 0;
      let skipped = 0;
      
      for (const conv of conversations) {
        const result = await importConversation(userId, 'gemini', conv, importSessionId, forceReimport);
        if (result.success) {
          imported++;
        } else if (result.reason === 'duplicate') {
          skipped++;
        }
      }
      
      await updateImportJob(jobId, {
        status: 'completed',
        totalConversations: conversations.length,
        importedConversations: imported,
        skippedDuplicates: skipped
      });
      
      console.log(`✅ Gemini import saved: ${imported} imported, ${skipped} skipped`);
    } catch (dbError) {
      console.log('⚠️ Database save failed:', dbError.message);
    }
    
    console.log(`✅ Gemini import parsed: ${conversations.length} conversations`);
    
    res.json({
      success: true,
      conversations,
      total: conversations.length
    });
  } catch (error) {
    console.error('Gemini import error:', error);
    res.status(500).json({ error: 'Import failed: ' + error.message });
  }
});

// ZIP import endpoints - handle file uploads and extract JSON
// Security: Max decompressed size to prevent zip bombs
const MAX_DECOMPRESSED_SIZE = 200 * 1024 * 1024; // 200MB max after decompression

function safeExtractJson(zip, fileNamePattern, maxSize = MAX_DECOMPRESSED_SIZE) {
  const entries = zip.getEntries();
  
  for (const entry of entries) {
    // Check if entry matches pattern
    const matches = typeof fileNamePattern === 'string' 
      ? entry.entryName.endsWith(fileNamePattern) || entry.entryName === fileNamePattern
      : fileNamePattern.test(entry.entryName);
    
    if (matches) {
      // Security: Check decompressed size before extracting
      if (entry.header.size > maxSize) {
        throw new Error(`File too large: ${entry.entryName} (${Math.round(entry.header.size / 1024 / 1024)}MB exceeds ${Math.round(maxSize / 1024 / 1024)}MB limit)`);
      }
      
      const data = entry.getData();
      if (data.length > maxSize) {
        throw new Error('Decompressed file exceeds size limit');
      }
      
      return JSON.parse(data.toString('utf8'));
    }
  }
  
  return null;
}

// Wrapper for multer to handle errors as JSON
const handleUpload = (req, res) => {
  return new Promise((resolve, reject) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });
};

app.post('/api/import/chatgpt/zip', async (req, res) => {
  try {
    await handleUpload(req, res);
  } catch (uploadErr) {
    console.error('Upload error:', uploadErr.message);
    return res.status(400).json({ error: 'File upload failed: ' + uploadErr.message });
  }
  
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    
    console.log(`📦 ChatGPT ZIP import started`);
    
    // Extract conversations.json from ZIP with size protection
    const zip = new AdmZip(req.file.buffer);
    const conversationsJson = safeExtractJson(zip, 'conversations.json');
    
    if (!conversationsJson) {
      return res.status(400).json({ error: 'Could not find conversations.json in the ZIP file' });
    }
    
    const conversations = parseChatGPTExport(conversationsJson);
    
    // If user is authenticated, also save to database
    const sessionId = req.cookies?.yonoo_session;
    if (sessionId) {
      try {
        const session = await validateSession(sessionId);
        if (session) {
          const jobId = await createImportJob(session.id, 'chatgpt');
          let imported = 0;
          let skipped = 0;
          
          for (const conv of conversations) {
            const result = await importConversation(session.id, 'chatgpt', conv);
            if (result.success) {
              imported++;
            } else if (result.reason === 'duplicate') {
              skipped++;
            }
          }
          
          await updateImportJob(jobId, {
            status: 'completed',
            totalConversations: conversations.length,
            importedConversations: imported,
            skippedDuplicates: skipped
          });
          
          console.log(`✅ ChatGPT ZIP saved to account: ${imported} imported, ${skipped} skipped`);
        }
      } catch (dbError) {
        console.log('⚠️ Not saving to database, returning for localStorage:', dbError.message);
      }
    }
    
    console.log(`✅ ChatGPT ZIP import parsed: ${conversations.length} conversations`);
    
    res.json({
      success: true,
      conversations,
      total: conversations.length
    });
  } catch (error) {
    console.error('ChatGPT ZIP import error:', error);
    res.status(500).json({ error: 'Import failed: ' + error.message });
  }
});

// ChatGPT JSON file upload (for conversations.json directly)
app.post('/api/import/chatgpt/file', async (req, res) => {
  console.log('📥 ChatGPT file upload request received');
  
  try {
    await handleUpload(req, res);
    console.log('📥 File upload complete, size:', req.file ? Math.round(req.file.size / 1024 / 1024) + 'MB' : 'no file');
  } catch (uploadErr) {
    console.error('❌ Upload error:', uploadErr.message);
    return res.status(400).json({ error: 'File upload failed: ' + uploadErr.message });
  }
  
  try {
    const sessionId = req.cookies?.yonoo_session;
    if (!sessionId) {
      console.log('❌ No session cookie');
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const session = await validateSession(sessionId);
    if (!session) {
      console.log('❌ Invalid session');
      return res.status(401).json({ error: 'Invalid session' });
    }
    
    if (!req.file) {
      console.log('❌ No file in request');
      return res.status(400).json({ error: 'No file uploaded' });
    }
    
    const sizeMB = Math.round(req.file.size / 1024 / 1024);
    console.log(`📄 ChatGPT JSON file import started for user ${session.id}, size: ${sizeMB}MB`);
    
    // Parse JSON directly from file buffer
    let conversationsJson;
    try {
      console.log('📄 Parsing JSON...');
      conversationsJson = JSON.parse(req.file.buffer.toString('utf8'));
      console.log(`📄 JSON parsed, found ${Array.isArray(conversationsJson) ? conversationsJson.length : 'N/A'} items`);
    } catch (parseErr) {
      console.error('❌ JSON parse error:', parseErr.message);
      return res.status(400).json({ error: 'Invalid JSON file. Make sure you uploaded conversations.json' });
    }
    
    const jobId = await createImportJob(session.id, 'chatgpt');
    console.log('📄 Created import job:', jobId);
    
    const conversations = parseChatGPTExport(conversationsJson);
    console.log(`📄 Parsed ${conversations.length} conversations from export`);
    
    let imported = 0;
    let skipped = 0;
    
    // Process in batches to avoid memory issues
    const batchSize = 50;
    for (let i = 0; i < conversations.length; i += batchSize) {
      const batch = conversations.slice(i, i + batchSize);
      for (const conv of batch) {
        const result = await importConversation(session.id, 'chatgpt', conv);
        if (result.success) {
          imported++;
        } else if (result.reason === 'duplicate') {
          skipped++;
        }
      }
      if (i % 200 === 0) {
        console.log(`📄 Progress: ${i}/${conversations.length} processed`);
      }
    }
    
    await updateImportJob(jobId, {
      status: 'completed',
      totalConversations: conversations.length,
      importedConversations: imported,
      skippedDuplicates: skipped
    });
    
    console.log(`✅ ChatGPT JSON import complete: ${imported} imported, ${skipped} skipped`);
    
    res.json({
      success: true,
      imported,
      skipped,
      total: conversations.length
    });
  } catch (error) {
    console.error('❌ ChatGPT JSON import error:', error);
    res.status(500).json({ error: 'Import failed: ' + error.message });
  }
});

app.post('/api/import/claude/zip', async (req, res) => {
  try {
    await handleUpload(req, res);
  } catch (uploadErr) {
    console.error('Upload error:', uploadErr.message);
    return res.status(400).json({ error: 'File upload failed: ' + uploadErr.message });
  }
  
  try {
    const sessionId = req.cookies?.yonoo_session;
    if (!sessionId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const session = await validateSession(sessionId);
    if (!session) {
      return res.status(401).json({ error: 'Invalid session' });
    }
    
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    
    console.log(`📦 Claude ZIP import started for user ${session.id}`);
    
    // Extract JSON from ZIP with size protection
    const zip = new AdmZip(req.file.buffer);
    const jsonData = safeExtractJson(zip, /\.json$/);
    
    if (!jsonData) {
      return res.status(400).json({ error: 'Could not find JSON file in the ZIP' });
    }
    
    const jobId = await createImportJob(session.id, 'claude');
    const conversations = parseClaudeExport(jsonData);
    
    let imported = 0;
    let skipped = 0;
    
    for (const conv of conversations) {
      const result = await importConversation(session.id, 'claude', conv);
      if (result.success) {
        imported++;
      } else if (result.reason === 'duplicate') {
        skipped++;
      }
    }
    
    await updateImportJob(jobId, {
      status: 'completed',
      totalConversations: conversations.length,
      importedConversations: imported,
      skippedDuplicates: skipped
    });
    
    console.log(`✅ Claude ZIP import complete: ${imported} imported, ${skipped} skipped`);
    
    res.json({
      success: true,
      imported,
      skipped,
      total: conversations.length
    });
  } catch (error) {
    console.error('Claude ZIP import error:', error);
    res.status(500).json({ error: 'Import failed: ' + error.message });
  }
});

app.post('/api/import/gemini/zip', async (req, res) => {
  try {
    await handleUpload(req, res);
  } catch (uploadErr) {
    console.error('Upload error:', uploadErr.message);
    return res.status(400).json({ error: 'File upload failed: ' + uploadErr.message });
  }
  
  try {
    const sessionId = req.cookies?.yonoo_session;
    if (!sessionId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const session = await validateSession(sessionId);
    if (!session) {
      return res.status(401).json({ error: 'Invalid session' });
    }
    
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    
    console.log(`📦 Gemini ZIP import started for user ${session.id}`);
    
    // Extract JSON from ZIP (Google Takeout format) with size protection
    const zip = new AdmZip(req.file.buffer);
    
    // Try Gemini-specific file first, then fall back to any JSON
    let jsonData = safeExtractJson(zip, /Gemini.*\.json$/);
    if (!jsonData) {
      jsonData = safeExtractJson(zip, /\.json$/);
    }
    
    if (!jsonData) {
      return res.status(400).json({ error: 'Could not find Gemini data in the ZIP' });
    }
    
    const jobId = await createImportJob(session.id, 'gemini');
    const conversations = parseGeminiExport(jsonData);
    
    let imported = 0;
    let skipped = 0;
    
    for (const conv of conversations) {
      const result = await importConversation(session.id, 'gemini', conv);
      if (result.success) {
        imported++;
      } else if (result.reason === 'duplicate') {
        skipped++;
      }
    }
    
    await updateImportJob(jobId, {
      status: 'completed',
      totalConversations: conversations.length,
      importedConversations: imported,
      skippedDuplicates: skipped
    });
    
    console.log(`✅ Gemini ZIP import complete: ${imported} imported, ${skipped} skipped`);
    
    res.json({
      success: true,
      imported,
      skipped,
      total: conversations.length
    });
  } catch (error) {
    console.error('Gemini ZIP import error:', error);
    res.status(500).json({ error: 'Import failed: ' + error.message });
  }
});

// ============================================
// CLOUD STORAGE API ENDPOINTS
// ============================================

app.get('/api/storage/usage', async (req, res) => {
  try {
    const sessionId = req.cookies?.yonoo_session;
    if (!sessionId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const session = await validateSession(sessionId);
    if (!session) {
      return res.status(401).json({ error: 'Invalid session' });
    }
    
    const user = await getUserById(session.id);
    const tier = user?.tier || 'free';
    const { totalBytes, fileCount } = await getUserStorageUsage(dbPool, session.id);
    const limit = TIER_STORAGE_LIMITS[tier] || TIER_STORAGE_LIMITS.free;
    const isUnlimited = !isFinite(limit);
    
    res.json({
      usage: {
        bytes: totalBytes,
        formatted: formatFileSize(totalBytes),
        fileCount
      },
      limit: {
        bytes: isUnlimited ? null : limit,
        formatted: isUnlimited ? 'Unlimited' : formatFileSize(limit)
      },
      percentUsed: isUnlimited ? 0 : Math.round((totalBytes / limit) * 100),
      remaining: {
        bytes: isUnlimited ? null : Math.max(0, limit - totalBytes),
        formatted: isUnlimited ? 'Unlimited' : formatFileSize(Math.max(0, limit - totalBytes))
      },
      tier,
      isUnlimited
    });
  } catch (error) {
    console.error('Storage usage error:', error);
    res.status(500).json({ error: 'Failed to get storage usage' });
  }
});

app.post('/api/storage/request-url', async (req, res) => {
  try {
    const sessionId = req.cookies?.yonoo_session;
    if (!sessionId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const session = await validateSession(sessionId);
    if (!session) {
      return res.status(401).json({ error: 'Invalid session' });
    }
    
    const { name, size, contentType } = req.body;
    
    if (!name || !size) {
      return res.status(400).json({ error: 'Missing required fields: name, size' });
    }
    
    const user = await getUserById(session.id);
    const tier = user?.tier || 'free';
    
    const quotaCheck = await checkStorageQuota(dbPool, session.id, tier, size);
    if (!quotaCheck.allowed) {
      return res.status(403).json({ 
        error: 'storage_limit_exceeded',
        message: `Storage limit exceeded. You have ${formatFileSize(quotaCheck.remaining)} remaining.`,
        usage: quotaCheck
      });
    }
    
    const { uploadURL, objectPath, objectId } = await getUploadURL(
      session.id, 
      name, 
      contentType || 'application/octet-stream', 
      size
    );
    
    res.json({
      uploadURL,
      objectPath,
      objectId,
      metadata: { name, size, contentType }
    });
  } catch (error) {
    console.error('Storage request-url error:', error);
    res.status(500).json({ error: 'Failed to generate upload URL' });
  }
});

app.post('/api/storage/complete', async (req, res) => {
  try {
    const sessionId = req.cookies?.yonoo_session;
    if (!sessionId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const session = await validateSession(sessionId);
    if (!session) {
      return res.status(401).json({ error: 'Invalid session' });
    }
    
    const { objectPath, filename, mimeType, sizeBytes, visibility } = req.body;
    
    if (!objectPath || !filename || !sizeBytes) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    let familyId = null;
    try {
      const familyResult = await dbPool.query(
        'SELECT family_id FROM family_members WHERE user_id = $1',
        [session.id]
      );
      if (familyResult.rows.length > 0) {
        familyId = familyResult.rows[0].family_id;
      }
    } catch (e) {}
    
    const fileRecord = await saveFileRecord(
      dbPool, 
      session.id, 
      familyId,
      objectPath, 
      filename, 
      mimeType || 'application/octet-stream', 
      sizeBytes,
      visibility || 'private'
    );
    
    console.log(`📁 File saved: ${filename} (${formatFileSize(sizeBytes)}) by user ${session.id}`);
    
    res.json({
      success: true,
      file: fileRecord
    });
  } catch (error) {
    console.error('Storage complete error:', error);
    res.status(500).json({ error: 'Failed to save file record' });
  }
});

app.get('/api/storage/files', async (req, res) => {
  try {
    const sessionId = req.cookies?.yonoo_session;
    if (!sessionId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const session = await validateSession(sessionId);
    if (!session) {
      return res.status(401).json({ error: 'Invalid session' });
    }
    
    let familyId = null;
    try {
      const familyResult = await dbPool.query(
        'SELECT family_id FROM family_members WHERE user_id = $1',
        [session.id]
      );
      if (familyResult.rows.length > 0) {
        familyId = familyResult.rows[0].family_id;
      }
    } catch (e) {}
    
    const files = await getUserFiles(dbPool, session.id, familyId);
    
    const filesWithUrls = files.map(f => ({
      ...f,
      sizeFormatted: formatFileSize(f.size_bytes)
    }));
    
    res.json({ files: filesWithUrls });
  } catch (error) {
    console.error('Storage files error:', error);
    res.status(500).json({ error: 'Failed to get files' });
  }
});

app.get('/api/storage/file/:fileId', async (req, res) => {
  try {
    const sessionId = req.cookies?.yonoo_session;
    if (!sessionId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const session = await validateSession(sessionId);
    if (!session) {
      return res.status(401).json({ error: 'Invalid session' });
    }
    
    const file = await getFileById(dbPool, parseInt(req.params.fileId), session.id);
    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }
    
    const downloadURL = await getDownloadURL(file.object_path);
    
    res.json({
      file: {
        ...file,
        sizeFormatted: formatFileSize(file.size_bytes)
      },
      downloadURL
    });
  } catch (error) {
    console.error('Storage file error:', error);
    res.status(500).json({ error: 'Failed to get file' });
  }
});

app.delete('/api/storage/file/:fileId', async (req, res) => {
  try {
    const sessionId = req.cookies?.yonoo_session;
    if (!sessionId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const session = await validateSession(sessionId);
    if (!session) {
      return res.status(401).json({ error: 'Invalid session' });
    }
    
    const success = await deleteFileRecord(dbPool, parseInt(req.params.fileId), session.id);
    if (!success) {
      return res.status(404).json({ error: 'File not found or not owned by you' });
    }
    
    console.log(`🗑️ File deleted: ${req.params.fileId} by user ${session.id}`);
    
    res.json({ success: true });
  } catch (error) {
    console.error('Storage delete error:', error);
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

app.get('/api/storage/limits', (req, res) => {
  const limits = Object.entries(TIER_STORAGE_LIMITS).map(([tier, bytes]) => ({
    tier,
    bytes,
    formatted: formatFileSize(bytes)
  }));
  res.json({ limits });
});

app.post("/yonoo/chat", chatRateLimit, upload.array('files', 10), async (req, res) => {
  // Handle both JSON and multipart form data
  let message, taskType, aiModel, conversationHistory, userEmail, userId, composerMode;
  
  if (req.is('multipart/form-data')) {
    // Multipart form data (with files)
    message = req.body.message;
    taskType = req.body.taskType;
    aiModel = req.body.aiModel;
    userEmail = req.body.userEmail;
    userId = req.body.userId;
    composerMode = req.body.composerMode || 'default';
    try {
      conversationHistory = req.body.conversationHistory ? JSON.parse(req.body.conversationHistory) : [];
    } catch (e) {
      conversationHistory = [];
    }
  } else {
    // JSON body (no files)
    ({ message, taskType, aiModel, conversationHistory = [], userEmail, userId, composerMode = 'default' } = req.body);
  }
  
  const headerUserId = req.headers['x-user-id'];
  const uploadedFiles = req.files || [];
  
  // Log file uploads
  if (uploadedFiles.length > 0) {
    console.log(`📎 Received ${uploadedFiles.length} file(s): ${uploadedFiles.map(f => f.originalname).join(', ')}`);
  }

  try {
    if (!message) {
      return res.status(400).json({ error: "message is required" });
    }

    // Log user ID from header for analytics
    if (headerUserId) {
      console.log(`📊 Chat request from User ${headerUserId} (${userEmail || 'unknown'})`);
    }

    // 1. Authenticate user by email lookup
    let user;
    let isAnonymous = false;
    
    if (userEmail) {
      // Get user from database by email
      const userResult = await dbPool.query('SELECT id, email, tier FROM users WHERE email = $1', [userEmail]);
      
      if (userResult.rows.length === 0) {
        return res.status(401).json({ 
          error: 'user_not_found',
          message: 'User not found. Please log in again.' 
        });
      }
      
      user = userResult.rows[0];
      
      // Verify userId header matches authenticated user
      if (headerUserId && parseInt(headerUserId) !== user.id) {
        console.warn(`⚠️  User ID mismatch! Header: ${headerUserId}, Auth: ${user.id}`);
      }
    } else {
      // Anonymous user - check IP-based rate limit
      isAnonymous = true;
      const clientIp = req.ip || req.connection.remoteAddress || 'unknown';
      const limitCheck = checkAnonymousMessageLimit(clientIp);
      
      if (!limitCheck.allowed) {
        console.log(`🚫 Anonymous user from ${clientIp} reached message limit`);
        return res.status(403).json({ 
          error: 'signup_required',
          message: 'You have used your 20 free chats. Sign up to get 20 chats/day with GPT-4o, Claude, and 5 more AIs - forever free!',
          messagesRemaining: 0
        });
      }
      
      console.log(`📨 Anonymous message from ${clientIp} - ${limitCheck.remaining} remaining`);
      user = { id: null, tier: 'free', email: 'anonymous' };
    }

    let tier = user.tier || 'free';
    
    // Test admin accounts always get Pro tier access
    const isTestAdmin = user.email && TEST_ADMIN_EMAILS.includes(user.email.toLowerCase());
    if (isTestAdmin) {
      tier = 'pro';
      console.log(`👑 Test admin ${user.email} - granted Pro tier access`);
    }
    
    // 2. For premium tiers, verify active subscription (security check)
    // Skip check for test admin accounts
    if (tier !== 'free' && user.id && !isTestAdmin) {
      const hasSubscription = await hasActiveSubscription(user.id);
      
      if (!hasSubscription) {
        // User has premium tier in DB but no active subscription!
        // Downgrade them to free tier for this request
        console.warn(`User ${user.id} has tier ${tier} but no active subscription - downgrading to free`);
        tier = 'free';
        
        // Optionally: Update database to reflect reality
        // await updateUserTier(user.id, 'free');
      }
    }
    
    // 3a. Handle explicit video mode OR auto-detected video intent (Sora)
    const isExplicitVideoMode = composerMode === 'video';
    
    // Guard: Skip video intent detection for obvious coding/HTML/code requests
    const codingKeywords = /\b(html|css|javascript|typescript|python|code|coding|function|script|div|class|component|api|json|xml|sql|database|backend|frontend|react|vue|angular|node|npm|debug|error|bug|fix|compile|syntax)\b/i;
    const isObviousCodingRequest = codingKeywords.test(message);
    
    // Only check video intent if it's NOT an obvious coding request
    const isAutoVideoIntent = composerMode === 'default' && !isObviousCodingRequest && await detectVideoIntent(message, conversationHistory);
    
    if (isExplicitVideoMode || isAutoVideoIntent) {
      console.log(isExplicitVideoMode ? '🎬 Explicit video mode selected' : '🎬 Video intent detected by LLM classifier');
      const limits = getLimitsForTier(tier);
      // Use image quota for videos too (or create separate video quota later)
      const usage = user.id ? await getOrCreateUsage(user.id) : { images_generated: 0 };
      
      // Videos use 3x image quota (they're more expensive)
      const videoCredits = 3;
      // Test admins and pro tier get unlimited - skip the check
      const hasUnlimitedCredits = isTestAdmin || tier === 'pro' || (limits.imagesPerWeek === -1);
      if (hasUnlimitedCredits || usage.images_generated + videoCredits <= (limits.imagesPerWeek || 3)) {
        try {
          // Create Sora video job
          console.log('🎬 Creating Sora video job...');
          const videoJob = await openai.videos.create({
            model: 'sora-2',
            prompt: message,
            seconds: '8',
            size: '720x1280'
          });
          
          console.log(`🎬 Sora job created: ${videoJob.id}, status: ${videoJob.status}`);
          
          // Poll for completion (max 3 minutes)
          let videoResult = videoJob;
          let attempts = 0;
          const maxAttempts = 36; // 36 * 5 seconds = 180 seconds = 3 minutes
          
          while (videoResult.status !== 'completed' && videoResult.status !== 'failed' && attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
            videoResult = await openai.videos.retrieve(videoJob.id);
            attempts++;
            console.log(`🎬 Sora job ${videoJob.id}: ${videoResult.status} (${videoResult.progress || 0}%) - attempt ${attempts}`);
          }
          
          if (videoResult.status === 'completed') {
            console.log('🎬 Sora job completed:', JSON.stringify(videoResult, null, 2));
            
            // IMMEDIATELY download and save video to permanent storage
            // This prevents the 1-hour expiration issue with OpenAI
            try {
              console.log(`🎬 Downloading video ${videoJob.id} for permanent storage...`);
              const videoContent = await openai.videos.downloadContent(videoJob.id);
              const videoBuffer = Buffer.from(await videoContent.arrayBuffer());
              console.log(`🎬 Downloaded ${videoBuffer.length} bytes, saving to Object Storage...`);
              
              // Save to Object Storage (non-blocking to speed up response)
              saveVideoToStorage(videoJob.id, videoBuffer, message, user.id || null).then(path => {
                if (path) {
                  console.log(`🎬 Video ${videoJob.id} permanently saved! Links will never expire.`);
                }
              }).catch(err => {
                console.error(`🎬 Failed to save video to permanent storage:`, err.message);
              });
            } catch (downloadErr) {
              console.error(`🎬 Failed to download video for storage:`, downloadErr.message);
            }
            
            // Create a proxy URL that serves the video through our server
            // Videos are now permanently stored - links never expire!
            const videoProxyUrl = `/api/video/stream/${videoJob.id}`;
            
            if (user.id) {
              await incrementUsage(user.id, { messages: 0, tokens: 0, images: videoCredits });
            }
            const updatedUsage = user.id ? await getOrCreateUsage(user.id) : { images_generated: videoCredits };
            const imagesRemaining = Math.max(0, (limits.imagesPerWeek || 3) - updatedUsage.images_generated);
            
            console.log(`✅ Video generated successfully for ${user.email || 'anonymous'}, proxy URL: ${videoProxyUrl} (permanent)`);
            
            return res.json({
              type: 'video',
              provider: 'openai',
              model: 'Sora',
              mode: isExplicitVideoMode ? 'video' : 'auto_detected',
              videoId: videoJob.id,
              videoUrl: videoProxyUrl,
              promptUsed: message,
              duration: videoResult.seconds,
              size: videoResult.size,
              tier: tier,
              imagesRemaining: imagesRemaining,
              messagesRemaining: user.id ? await getMessagesRemaining(user.id, tier) : null
            });
          } else {
            throw new Error(`Video generation failed: ${videoResult.error?.message || 'Unknown error'}`);
          }
        } catch (videoError) {
          console.error('Video generation failed:', videoError.message, videoError.stack);
          // Return proper error response for explicit video mode
          if (isExplicitVideoMode) {
            return res.status(500).json({
              type: 'error',
              error: 'video_generation_failed',
              message: `Video generation failed: ${videoError.message}. Please try again or use a different prompt.`,
              tier: tier
            });
          }
          // For auto-detected video, fall through to text response
        }
      } else {
        return res.status(403).json({
          type: 'error',
          error: 'video_limit_reached',
          message: `Videos use 3 image credits. You don't have enough remaining. Upgrade for more!`,
          tier: tier,
          imagesRemaining: Math.max(0, (limits.imagesPerWeek || 3) - usage.images_generated)
        });
      }
    }
    
    // 3b. Handle explicit image modes (DALL-E or Nano Banana) OR auto-detected image intent
    // Image requests bypass message quota and only use image quota
    const isExplicitDalleMode = composerMode === 'dalle';
    const isExplicitNanoBananaMode = composerMode === 'nanobanana';
    const isExplicitImageMode = composerMode === 'image'; // Legacy support
    // Auto-detect image intent for ALL users (logged in or anonymous) when no explicit mode is set
    const isAutoImageIntent = composerMode === 'default' && !isAutoVideoIntent && await detectImageIntent(message, conversationHistory);
    
    if (isExplicitDalleMode || isExplicitNanoBananaMode || isExplicitImageMode || isAutoImageIntent) {
      const imageProvider = isExplicitNanoBananaMode ? 'nanobanana' : 'dalle';
      console.log(isExplicitDalleMode || isExplicitNanoBananaMode ? `🎨 Explicit ${imageProvider} mode selected` : '🎨 Image intent detected by LLM classifier');
      
      const limits = getLimitsForTier(tier);
      const usage = user.id ? await getOrCreateUsage(user.id) : { images_generated: 0 };
      
      if (usage.images_generated < (limits.imagesPerWeek || 3)) {
        try {
          let imageUrl, revisedPrompt, provider, modelName;
          
          if (isExplicitNanoBananaMode) {
            // Use Nano Banana (Google Gemini Image)
            console.log('🍌 Using Nano Banana (Gemini) for photorealistic image');
            const nbResult = await generateNanoBananaImage(message);
            // Convert base64 to data URL
            imageUrl = `data:${nbResult.mimeType};base64,${nbResult.imageData}`;
            revisedPrompt = nbResult.promptUsed;
            provider = 'google';
            modelName = 'Nano Banana';
          } else {
            // Use DALL-E (OpenAI)
            console.log('🎨 Using DALL-E 3 for artistic image');
            const imageResponse = await openai.images.generate({
              model: "dall-e-3",
              prompt: message,
              n: 1,
              size: "1024x1024",
              quality: "standard"
            });
            imageUrl = imageResponse.data[0]?.url;
            revisedPrompt = imageResponse.data[0]?.revised_prompt;
            provider = 'openai';
            modelName = 'DALL-E 3';
          }
          
          if (imageUrl) {
            if (user.id) {
              await incrementUsage(user.id, { messages: 0, tokens: 0, images: 1 });
            }
            const updatedUsage = user.id ? await getOrCreateUsage(user.id) : { images_generated: 1 };
            const imagesRemaining = Math.max(0, (limits.imagesPerWeek || 3) - updatedUsage.images_generated);
            
            console.log(`✅ ${modelName} image generated successfully for ${user.email || 'anonymous'} - ${imagesRemaining} images remaining`);
            
            return res.json({
              type: 'image',
              provider: provider,
              model: modelName,
              mode: isExplicitDalleMode ? 'dalle' : (isExplicitNanoBananaMode ? 'nanobanana' : (isExplicitImageMode ? 'image' : 'auto_detected')),
              imageUrl: imageUrl,
              promptUsed: revisedPrompt || message,
              tier: tier,
              imagesRemaining: imagesRemaining,
              messagesRemaining: user.id ? await getMessagesRemaining(user.id, tier) : null
            });
          }
        } catch (imageError) {
          console.error(`Image generation failed (${isExplicitNanoBananaMode ? 'Nano Banana' : 'DALL-E'}):`, imageError.message);
          // For explicit mode, return error; for auto-detect, fall back to text
          if (isExplicitDalleMode || isExplicitNanoBananaMode) {
            // User-friendly error messages
            let userMessage = `Image generation failed. Please try again.`;
            if (imageError.message.includes('429') || imageError.message.includes('quota') || imageError.message.includes('Too Many Requests')) {
              if (isExplicitNanoBananaMode) {
                userMessage = `Nano Banana is temporarily busy (quota limit reached). Try again in a minute, or switch to DALL-E for artistic images!`;
              } else {
                userMessage = `DALL-E is temporarily busy. Please try again in a moment.`;
              }
            }
            return res.status(500).json({
              type: 'error',
              error: 'image_generation_failed',
              message: userMessage,
              tier: tier
            });
          }
        }
      } else {
        return res.status(403).json({
          type: 'error',
          error: 'image_limit_reached',
          message: `You've used all ${limits.imagesPerWeek || 3} images this week. Upgrade for more!`,
          tier: tier,
          imagesRemaining: 0
        });
      }
    }
    
    // 4. Check message limits BEFORE processing text request
    if (user.id) {
      const limits = getLimitsForTier(tier);
      const usage = await getOrCreateUsage(user.id);
      
      if (limits.messagesPerDay !== -1 && usage.messages_used >= limits.messagesPerDay) {
        return res.status(403).json({
          error: 'limit_reached',
          message: `You've used all ${limits.messagesPerDay} chats for today. Upgrade to get more chats with the same great AIs!`,
          tier: tier,
          used: usage.messages_used,
          limit: limits.messagesPerDay,
          resetsAt: 'midnight UTC',
          upgradeUrl: '/pricing'
        });
      }
    }

    // 5. Use tier-based AI routing for ALL users (including anonymous)
    let aiResponse;
    
    const MAX_HISTORY_MESSAGES = 20;
    let truncatedHistory = conversationHistory;
    if (conversationHistory.length > MAX_HISTORY_MESSAGES) {
      truncatedHistory = conversationHistory.slice(-MAX_HISTORY_MESSAGES);
    }
    
    // ALL users (anonymous + authenticated): use intelligent routing
    // This handles quick action prefixes, composer modes, and routes to optimal AI
    console.log(`🎨 Composer mode received: ${composerMode}`);
    aiResponse = await routeAI({
      tier: tier,  // 'free' for anonymous/free tier, actual tier for premium
      taskType: taskType || 'default',
      messages: truncatedHistory || [],
      userMessage: message,
      composerMode: composerMode,
      files: uploadedFiles  // Pass uploaded files to AI router
    });

    // 5. Increment usage AFTER successful request (only for authenticated users)
    if (user.id) {
      await incrementUsage(user.id, {
        messages: 1,
        tokens: aiResponse.tokens || 0,
        images: 0
      });
    }

    // 6. Sanitize response (strip any ## headings, fix bullets)
    const sanitizedText = sanitizeAIResponse(aiResponse.text);
    
    // 7. Return typed response with tier info, sources, and attribution
    res.json({
      type: 'text',
      response: sanitizedText,
      reply: sanitizedText,
      model: aiResponse.model || 'Yonoo AI',
      modelId: aiResponse.modelId || null,
      provider: aiResponse.provider || null,
      reasoning: aiResponse.reasoning || null,
      modeUsed: aiResponse.modeUsed || composerMode,
      sources: aiResponse.sources || null,
      tier: tier,
      messagesRemaining: user.id ? await getMessagesRemaining(user.id, tier) : null
    });

  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ error: 'Failed to process chat request', details: error.message });
  }
});

// Helper function to calculate remaining messages
async function getMessagesRemaining(userId, tier) {
  const limits = getLimitsForTier(tier);
  
  if (limits.messagesPerDay === -1) {
    return 'unlimited';
  }
  
  const usage = await getOrCreateUsage(userId);
  return Math.max(0, limits.messagesPerDay - usage.messages_used);
}

// Dedicated Image Generation Endpoint
app.post("/api/image", async (req, res) => {
  const { prompt, userEmail } = req.body;
  const headerUserId = req.headers['x-user-id'];

  try {
    if (!prompt) {
      return res.status(400).json({ type: 'error', error: "prompt is required" });
    }

    // Authenticate user - image generation requires authentication
    let user;
    let tier = 'free';
    
    if (userEmail) {
      const userResult = await dbPool.query('SELECT id, email, tier FROM users WHERE email = $1', [userEmail]);
      if (userResult.rows.length > 0) {
        user = userResult.rows[0];
        tier = user.tier || 'free';
      }
    }
    
    // Anonymous users must sign up first
    if (!user) {
      return res.status(403).json({
        type: 'error',
        error: 'signup_required',
        message: 'Sign up free to create images! You get 3 images per week.',
        tier: 'free',
        upgradeUrl: '/pricing'
      });
    }

    // Check image limits for tier (democratized: free tier gets 3/week)
    const limits = getLimitsForTier(tier);
    const weeklyLimit = limits.imagesPerWeek || 3;
    
    // Check remaining image allowance before proceeding
    if (user.id) {
      const usage = await getOrCreateUsage(user.id);
      if (usage.images_generated >= weeklyLimit) {
        return res.status(403).json({
          type: 'error',
          error: 'limit_reached',
          message: `You've used all ${weeklyLimit} images this week. Upgrade for more!`,
          tier: tier,
          imagesRemaining: 0,
          upgradeUrl: '/pricing'
        });
      }
    }

    console.log(`🎨 Image generation request: "${prompt.substring(0, 50)}..."`);

    // Call OpenAI DALL-E 3
    const imageResponse = await openai.images.generate({
      model: "dall-e-3",
      prompt: prompt,
      n: 1,
      size: "1024x1024",
      quality: "standard"
    });

    const imageUrl = imageResponse.data[0]?.url;
    const revisedPrompt = imageResponse.data[0]?.revised_prompt;

    if (!imageUrl) {
      throw new Error('No image URL returned from OpenAI');
    }

    // Increment image usage and calculate remaining
    let imagesRemaining = weeklyLimit - 1;
    if (user?.id) {
      await incrementUsage(user.id, {
        messages: 0,
        tokens: 0,
        images: 1
      });
      const updatedUsage = await getOrCreateUsage(user.id);
      imagesRemaining = Math.max(0, weeklyLimit - updatedUsage.images_generated);
    }

    console.log(`✅ Image generated successfully - ${imagesRemaining} images remaining this week`);

    // Return typed image response with remaining count
    res.json({
      type: 'image',
      provider: 'openai',
      model: 'DALL-E 3',
      mode: 'create_image',
      imageUrl: imageUrl,
      promptUsed: revisedPrompt || prompt,
      tier: tier,
      imagesRemaining: imagesRemaining,
      weeklyLimit: weeklyLimit
    });

  } catch (error) {
    console.error('Image generation error:', error);
    
    // Handle specific OpenAI errors
    if (error.code === 'content_policy_violation') {
      return res.status(400).json({
        type: 'error',
        error: 'content_policy',
        message: 'Your request was rejected due to content policy. Please try a different description.'
      });
    }
    
    res.status(500).json({ 
      type: 'error',
      error: 'Failed to generate image', 
      details: error.message 
    });
  }
});

app.post("/api/waitlist/signup", async (req, res) => {
  try {
    const { email, name } = req.body;
    const clientIp = req.ip || req.connection.remoteAddress;

    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: "Invalid email format" });
    }

    if (!checkRateLimit(clientIp)) {
      return res.status(429).json({ error: "Too many signup attempts. Please try again later." });
    }

    const query = `
      INSERT INTO waitlist_signups (email, name, status, created_at)
      VALUES ($1, $2, 'active', NOW())
      RETURNING id, email, created_at
    `;
    
    const result = await dbPool.query(query, [email.toLowerCase().trim(), name?.trim() || null]);
    
    res.json({ 
      success: true, 
      message: "You're in! Check your email for confirmation.",
      signup: result.rows[0]
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ error: "This email is already registered" });
    }
    console.error("Waitlist signup error:", err);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});

app.get("/api/waitlist/count", async (req, res) => {
  try {
    const result = await dbPool.query('SELECT COUNT(*) FROM waitlist_signups WHERE status = $1', ['active']);
    res.json({ count: parseInt(result.rows[0].count) });
  } catch (err) {
    console.error("Waitlist count error:", err);
    res.status(500).json({ error: "Failed to get signup count" });
  }
});

// Feedback API endpoint
app.post("/api/feedback", async (req, res) => {
  try {
    const { messageId, content, model, provider, feedbackType, userEmail, userId } = req.body;
    
    if (!feedbackType || !['positive', 'negative'].includes(feedbackType)) {
      return res.status(400).json({ error: "Invalid feedback type" });
    }
    
    const query = `
      INSERT INTO message_feedback (message_id, content, model, provider, feedback_type, user_email, user_id, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      RETURNING id
    `;
    
    await dbPool.query(query, [
      messageId || null,
      content || null,
      model || 'unknown',
      provider || 'unknown',
      feedbackType,
      userEmail || null,
      userId || null
    ]);
    
    res.json({ success: true });
  } catch (err) {
    console.error("Feedback error:", err);
    res.status(500).json({ error: "Failed to save feedback" });
  }
});

// Get feedback stats for admin dashboard
app.get("/api/feedback/stats", async (req, res) => {
  try {
    const totalResult = await dbPool.query('SELECT COUNT(*) FROM message_feedback');
    const positiveResult = await dbPool.query("SELECT COUNT(*) FROM message_feedback WHERE feedback_type = 'positive'");
    const negativeResult = await dbPool.query("SELECT COUNT(*) FROM message_feedback WHERE feedback_type = 'negative'");
    
    const byModelResult = await dbPool.query(`
      SELECT model, feedback_type, COUNT(*) as count 
      FROM message_feedback 
      GROUP BY model, feedback_type 
      ORDER BY count DESC
    `);
    
    const recentResult = await dbPool.query(`
      SELECT * FROM message_feedback 
      ORDER BY created_at DESC 
      LIMIT 50
    `);
    
    res.json({
      total: parseInt(totalResult.rows[0].count),
      positive: parseInt(positiveResult.rows[0].count),
      negative: parseInt(negativeResult.rows[0].count),
      byModel: byModelResult.rows,
      recent: recentResult.rows
    });
  } catch (err) {
    console.error("Feedback stats error:", err);
    res.status(500).json({ error: "Failed to get feedback stats" });
  }
});

app.get("/api/admin/emails", async (req, res) => {
  try {
    const waitlistResult = await dbPool.query(
      'SELECT email, name, status, created_at FROM waitlist_signups ORDER BY created_at DESC'
    );
    
    const usersResult = await dbPool.query(
      'SELECT email, tier, token, created_at FROM users ORDER BY created_at DESC'
    );
    
    const premiumCount = usersResult.rows.filter(u => u.tier !== 'free').length;
    
    res.json({
      waitlist: waitlistResult.rows,
      users: usersResult.rows,
      stats: {
        total: waitlistResult.rows.length + usersResult.rows.length,
        waitlist: waitlistResult.rows.length,
        appUsers: usersResult.rows.length,
        premium: premiumCount
      }
    });
  } catch (err) {
    console.error("Admin emails error:", err);
    res.status(500).json({ error: "Failed to fetch emails" });
  }
});

app.post('/api/create-checkout-session', async (req, res) => {
  console.log('🔔 CHECKOUT REQUEST RECEIVED:', JSON.stringify(req.body));
  const { priceId, email } = req.body;

  try {
    console.log('📧 Email:', email);
    console.log('💳 PriceId:', priceId);
    
    // 1. Validate inputs
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      console.log('❌ Invalid email');
      return res.status(400).json({ 
        error: 'Valid email required',
        code: 'INVALID_EMAIL'
      });
    }
    
    if (!priceId || !priceId.startsWith('price_')) {
      console.log('❌ Invalid priceId');
      return res.status(400).json({ 
        error: 'Valid Stripe Price ID required',
        code: 'INVALID_PRICE_ID'
      });
    }
    
    console.log('✅ Validation passed');

    // 2. Get or create user (no token validation needed)
    console.log('👤 Getting user from database...');
    const user = await getOrCreateUser(email);
    console.log(`✓ User found/created: ${user.id} (${email})`);

    // 3. Validate Price ID is one of our configured tiers
    const validPriceIds = [
      process.env.STRIPE_PRICE_ONE,
      process.env.STRIPE_PRICE_FAMILY,
      process.env.STRIPE_PRICE_STUDENT,
      process.env.STRIPE_PRICE_PRO,
      process.env.STRIPE_PRICE_BUSINESS
    ].filter(Boolean);
    
    console.log('💰 Valid price IDs:', validPriceIds);
    console.log('💰 Received price ID:', priceId);

    if (!validPriceIds.includes(priceId)) {
      console.log('❌ Price ID not in valid list');
      return res.status(400).json({ 
        error: 'Invalid pricing tier',
        code: 'INVALID_TIER'
      });
    }
    
    console.log('✅ Price ID validated');

    // 4. Check if user already has active subscription
    const existingSub = await dbPool.query(
      `SELECT id, stripe_price_id, status FROM subscriptions 
       WHERE user_id = $1 AND status = 'active'
       ORDER BY created_at DESC LIMIT 1`,
      [user.id]
    );

    if (existingSub.rows.length > 0) {
      const currentSub = existingSub.rows[0];
      
      if (currentSub.stripe_price_id === priceId) {
        return res.status(400).json({ 
          error: 'You already have an active subscription to this plan',
          code: 'ALREADY_SUBSCRIBED'
        });
      }
    }

    // 5. Get base URL
    const baseUrl = process.env.REPLIT_DOMAINS 
      ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}`
      : 'http://localhost:5000';

    // 6. Map tier name for better UX
    let tierName = 'Premium';
    if (priceId === process.env.STRIPE_PRICE_ONE) tierName = 'One';
    else if (priceId === process.env.STRIPE_PRICE_FAMILY) tierName = 'Family';
    else if (priceId === process.env.STRIPE_PRICE_STUDENT) tierName = 'Student';
    else if (priceId === process.env.STRIPE_PRICE_PRO) tierName = 'Pro';
    else if (priceId === process.env.STRIPE_PRICE_BUSINESS) tierName = 'Business';

    // 7. Create Stripe checkout session
    console.log('🎫 Creating Stripe checkout session...');
    console.log('🎫 Tier:', tierName);
    console.log('🎫 Base URL:', baseUrl);
    
    // For Family plan, redirect to family dashboard with session ID for auto-login
    const successUrl = tierName === 'Family' 
      ? `${baseUrl}/family-dashboard.html?session_id={CHECKOUT_SESSION_ID}&welcome=1`
      : `${baseUrl}/?checkout=success&session_id={CHECKOUT_SESSION_ID}&tier=${tierName}`;
    
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: successUrl,
      cancel_url: `${baseUrl}/?checkout=cancel&tier=${tierName}`,
      customer_email: email,
      metadata: { 
        userId: user.id.toString(),
        priceId: priceId,
        tierName: tierName,
        email: email
      },
      allow_promotion_codes: true,
      billing_address_collection: 'auto',
      subscription_data: {
        metadata: {
          userId: user.id.toString(),
          email: email
        }
      }
    });

    console.log(`✅ SUCCESS! Checkout created for ${email} - ${tierName} (${session.id})`);
    console.log(`✅ Checkout URL: ${session.url}`);

    res.json({ 
      url: session.url,
      sessionId: session.id,
      tier: tierName
    });

  } catch (err) {
    console.error('❌ CHECKOUT ERROR:', err.message);
    console.error('❌ Error type:', err.type);
    console.error('❌ Full error:', err);
    
    if (err.type === 'StripeCardError') {
      return res.status(400).json({ 
        error: 'Payment failed. Please check your card details.',
        code: 'PAYMENT_ERROR'
      });
    }
    
    if (err.type === 'StripeInvalidRequestError') {
      console.error('❌ Stripe says request is invalid:', err.message);
      return res.status(400).json({ 
        error: `Invalid payment request: ${err.message}`,
        code: 'STRIPE_ERROR'
      });
    }

    res.status(500).json({ 
      error: `Checkout failed: ${err.message}`,
      code: 'CHECKOUT_ERROR',
      details: err.message,
      stripeCode: err.code || null
    });
  }
});

app.get('/api/get-prices', (req, res) => {
  const prices = {
    student: process.env.STRIPE_PRICE_STUDENT,
    pro: process.env.STRIPE_PRICE_PRO,
    business: process.env.STRIPE_PRICE_BUSINESS,
    // Legacy tiers (for existing subscribers)
    one: process.env.STRIPE_PRICE_ONE,
    family: process.env.STRIPE_PRICE_FAMILY
  };
  
  // Only require active tiers
  const requiredTiers = ['student', 'pro', 'business'];
  const missing = requiredTiers.filter(tier => !prices[tier]);
  if (missing.length > 0) {
    return res.status(500).json({ 
      error: 'Price configuration incomplete', 
      missing: missing 
    });
  }
  
  // Return all prices (including legacy for existing subscribers)
  res.json(prices);
});

app.get('/api/test-stripe', async (req, res) => {
  try {
    const customers = await stripe.customers.list({ limit: 1 });
    res.json({ 
      success: true, 
      message: 'Stripe connected!',
      keyWorks: true 
    });
  } catch (error) {
    res.json({ 
      success: false, 
      error: error.message,
      keyWorks: false 
    });
  }
});

app.get('/api/validate-prices', async (req, res) => {
  const priceIds = {
    student: process.env.STRIPE_PRICE_STUDENT,
    one: process.env.STRIPE_PRICE_ONE,
    pro: process.env.STRIPE_PRICE_PRO,
    family: process.env.STRIPE_PRICE_FAMILY,
    business: process.env.STRIPE_PRICE_BUSINESS
  };
  
  const results = {};
  
  for (const [tier, priceId] of Object.entries(priceIds)) {
    if (!priceId) {
      results[tier] = { valid: false, error: 'Not configured' };
      continue;
    }
    
    try {
      const price = await stripe.prices.retrieve(priceId);
      results[tier] = { 
        valid: true, 
        priceId: priceId,
        amount: price.unit_amount / 100,
        currency: price.currency,
        active: price.active,
        productId: price.product
      };
    } catch (err) {
      results[tier] = { 
        valid: false, 
        priceId: priceId,
        error: err.message 
      };
    }
  }
  
  res.json(results);
});

app.get('/waitlist', (req, res) => {
  res.sendFile(path.join(__dirname, 'waitlist.html'));
});

app.get('/students', (req, res) => {
  res.sendFile(path.join(__dirname, 'students.html'));
});

app.get('/influencers', (req, res) => {
  res.sendFile(path.join(__dirname, 'influencers.html'));
});

app.get('/influencers/outreach', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'influencer-outreach.html'));
});

app.get('/influencers/video-scripts', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'influencer-video-script.html'));
});

app.get('/influencers/equity-terms', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'influencer-equity-terms.html'));
});

app.get('/api/influencer/slots', async (req, res) => {
  try {
    const result = await dbPool.query(`
      SELECT COUNT(*) as count 
      FROM waitlist_signups 
      WHERE referral_source = 'influencer' 
      AND status = 'accepted'
    `);
    const takenSlots = parseInt(result.rows[0].count) || 0;
    const totalSlots = 6;
    const remainingSlots = Math.max(0, totalSlots - takenSlots);
    
    res.json({ 
      total: totalSlots, 
      taken: takenSlots, 
      remaining: remainingSlots 
    });
  } catch (error) {
    console.error('Error fetching influencer slots:', error);
    res.json({ total: 6, taken: 0, remaining: 6 });
  }
});

app.post('/api/influencer/apply', async (req, res) => {
  try {
    const { name, email, instagram, followers, pitch, utm_source, utm_medium, utm_campaign } = req.body;
    
    const metadata = { 
      instagram, 
      followers, 
      pitch, 
      type: 'influencer_application',
      utm_source: utm_source || null,
      utm_medium: utm_medium || null,
      utm_campaign: utm_campaign || null,
      applied_at: new Date().toISOString()
    };
    
    await dbPool.query(`
      INSERT INTO waitlist_signups (email, name, source, metadata, created_at)
      VALUES ($1, $2, 'influencer', $3, NOW())
      ON CONFLICT (email) DO UPDATE SET metadata = $3
    `, [email, name, JSON.stringify(metadata)]);
    
    try {
      await sendInfluencerConfirmation(email, name, instagram);
      console.log(`📧 Influencer confirmation sent to ${email}`);
    } catch (emailError) {
      console.error('Failed to send influencer confirmation email:', emailError.message);
    }
    
    res.json({ success: true, message: 'Application received' });
  } catch (error) {
    console.error('Influencer application error:', error);
    res.json({ success: true, message: 'Application received' });
  }
});

app.post('/api/students/signup', async (req, res) => {
  try {
    const { name, email, university, referredBy } = req.body;
    
    if (!name || !email || !university) {
      return res.status(400).json({ success: false, error: 'Name, email, and university are required' });
    }
    
    const existingCheck = await dbPool.query(
      'SELECT id FROM waitlist_signups WHERE email = $1',
      [email]
    );
    
    if (existingCheck.rows.length > 0) {
      const existingId = existingCheck.rows[0].id;
      const existingCode = generateStudentReferralCode(name, existingId);
      return res.json({ success: true, message: 'Already signed up', referralCode: existingCode });
    }
    
    const insertResult = await dbPool.query(
      `INSERT INTO waitlist_signups (email, name, university, referred_by, referral_source, status, created_at) 
       VALUES ($1, $2, $3, $4, 'student_program', 'active', NOW()) RETURNING id`,
      [email, name, university, referredBy || null]
    );
    
    const newId = insertResult.rows[0].id;
    const generatedCode = generateStudentReferralCode(name, newId);
    
    if (referredBy) {
      await dbPool.query(
        `INSERT INTO referrals (referrer_email, referred_email, referral_code, university, status, created_at)
         VALUES (
           (SELECT email FROM waitlist_signups WHERE id = (
             SELECT MIN(id) FROM waitlist_signups 
             WHERE UPPER(name) LIKE UPPER($1) || '%' 
             OR UPPER(SUBSTRING(name, 1, 3)) = UPPER($2)
           )),
           $3, $4, $5, 'completed', NOW()
         )
         ON CONFLICT DO NOTHING`,
        [referredBy.split('-')[0], referredBy.split('-')[0], email, referredBy, university]
      ).catch(() => {});
    }
    
    // Broadcast realtime update to all connected clients
    broadcastStudentUpdate({
      type: 'new_signup',
      name: name.split(' ')[0],
      university: university
    });
    
    res.json({ success: true, referralCode: generatedCode });
  } catch (err) {
    console.error('Student signup error:', err);
    res.status(500).json({ success: false, error: 'Failed to sign up' });
  }
});

function generateStudentReferralCode(name, id) {
  const prefix = name.substring(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X');
  const idHash = (id * 7 + 42).toString(36).toUpperCase().substring(0, 4);
  return `${prefix}-${idHash}`;
}

app.get('/api/students/stats', async (req, res) => {
  try {
    const totalResult = await dbPool.query(
      `SELECT COUNT(*) as count FROM waitlist_signups WHERE referral_source = 'student_program' OR university IS NOT NULL`
    );
    
    const leaderboardResult = await dbPool.query(
      `SELECT university, COUNT(*) as count 
       FROM waitlist_signups 
       WHERE university IS NOT NULL AND university != '' 
       GROUP BY university 
       ORDER BY count DESC 
       LIMIT 10`
    );
    
    const recentResult = await dbPool.query(
      `SELECT name, university, created_at 
       FROM waitlist_signups 
       WHERE university IS NOT NULL 
       ORDER BY created_at DESC 
       LIMIT 5`
    );
    
    const recentActivity = recentResult.rows.map(r => 
      `${r.name.split(' ')[0]} from ${r.university} just joined!`
    );
    
    // REAL DATA ONLY - no fake numbers
    res.json({
      totalStudents: parseInt(totalResult.rows[0]?.count || 0),
      leaderboard: leaderboardResult.rows.map(r => ({
        university: r.university,
        count: parseInt(r.count)
      })),
      recentActivity
    });
  } catch (err) {
    console.error('Stats error:', err);
    // Return zeros on error - be honest
    res.json({
      totalStudents: 0,
      leaderboard: [],
      recentActivity: []
    });
  }
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});

app.get('/investor', (req, res) => {
  res.sendFile(path.join(__dirname, 'investor.html'));
});

app.get('/settings', (req, res) => {
  res.sendFile(path.join(__dirname, 'settings.html'));
});

app.get('/privacy', (req, res) => {
  res.sendFile(path.join(__dirname, 'static/privacy.html'));
});

app.get('/app', (req, res) => {
  res.sendFile(path.join(__dirname, 'app.html'));
});

app.get('/test-stripe.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'test-stripe.html'));
});

app.get('/family/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'family-dashboard.html'));
});

app.get('/family/join', (req, res) => {
  res.sendFile(path.join(__dirname, 'family-join.html'));
});

app.get('/robots.txt', (req, res) => {
  res.sendFile(path.join(__dirname, 'static', 'robots.txt'));
});

app.get('/sitemap.xml', (req, res) => {
  res.type('application/xml');
  res.sendFile(path.join(__dirname, 'static', 'sitemap.xml'));
});

app.get('/pricing', (req, res) => {
  res.sendFile(path.join(__dirname, 'pricing.html'));
});

app.get('/pitch', (req, res) => {
  res.sendFile(path.join(__dirname, 'pitch.html'));
});

app.get('/manifesto', (req, res) => {
  res.sendFile(path.join(__dirname, 'manifesto.html'));
});

app.get('/family-dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'family-dashboard.html'));
});

app.get('/family-join', (req, res) => {
  res.sendFile(path.join(__dirname, 'family-join.html'));
});

app.get('/sitemap', (req, res) => {
  res.sendFile(path.join(__dirname, 'static', 'sitemap.html'));
});

app.get('/email-overview', (req, res) => {
  res.sendFile(path.join(__dirname, 'static', 'email-overview.html'));
});

app.get('/auth', (req, res) => {
  res.sendFile(path.join(__dirname, 'auth.html'));
});

app.get('/cofounder', (req, res) => {
  res.sendFile(path.join(__dirname, 'cofounder.html'));
});

app.get('/YonooEngine', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'engine.html'));
});

app.post('/api/engine/verify', (req, res) => {
  const { code } = req.body;
  const validCode = process.env.ENGINE_ACCESS_CODE || 'YONOO2025';
  if (code && code.toUpperCase() === validCode.toUpperCase()) {
    res.json({ success: true });
  } else {
    res.status(401).json({ success: false, error: 'Invalid access code' });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

async function startServer() {
  try {
    await initializeDatabase();
    
    // Create HTTP server for WebSocket support
    const server = http.createServer(app);
    
    // Setup WebSocket server for realtime student counter
    const wss = new WebSocketServer({ server, path: '/ws/students' });
    
    wss.on('connection', (ws) => {
      studentWsClients.add(ws);
      console.log('Student WS client connected. Total:', studentWsClients.size);
      
      ws.on('close', () => {
        studentWsClients.delete(ws);
        console.log('Student WS client disconnected. Total:', studentWsClients.size);
      });
      
      ws.on('error', (err) => {
        console.error('WebSocket error:', err);
        studentWsClients.delete(ws);
      });
    });
    
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`Yonoo app running on http://0.0.0.0:${PORT}`);
      console.log(`Waitlist page available at http://0.0.0.0:${PORT}/waitlist`);
      console.log(`Admin dashboard available at http://0.0.0.0:${PORT}/admin`);
      console.log(`WebSocket available at ws://0.0.0.0:${PORT}/ws/students`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
