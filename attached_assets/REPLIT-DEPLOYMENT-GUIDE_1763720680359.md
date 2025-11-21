# YONOO REPLIT DEPLOYMENT GUIDE
## 72-Hour Launch Sprint - Complete Technical Roadmap

**Status:** Production-Ready Deployment  
**Timeline:** 3 Days  
**Stack:** Replit + Supabase + Stripe + Sandbox  
**Goal:** Launch yonoo.ai with working free tier + payment flow

---

## 🎯 CRITICAL: WHAT WE'RE PRESERVING

You already have these configured in Replit:
- ✅ Stripe integration (payment processing)
- ✅ Supabase (user database, auth, usage tracking)
- ✅ Sandbox environment (AI model routing)
- ✅ Secret keys for all services

**DO NOT DELETE ANY OF THESE. WE'RE BUILDING ON TOP.**

---

## 📁 CURRENT REPLIT PROJECT STRUCTURE

```
your-replit-project/
├── .env                    # SECRET KEYS - DO NOT TOUCH
├── index.js               # Backend API server
├── public/
│   ├── index.html         # Landing page
│   ├── manifest.html      # NEW - AI Team Manifesto
│   ├── app.html          # Main app interface
│   ├── styles.css        # Global styles
│   └── app.js            # Frontend JavaScript
├── routes/
│   ├── auth.js           # Supabase auth routes
│   ├── stripe.js         # Stripe webhook handler
│   └── ai.js             # AI routing logic
└── package.json          # Dependencies
```

---

## 🚀 DAY 1: LANDING PAGE + MANIFESTO (8 hours)

### TASK 1.1: Update Landing Page (index.html)
**File:** `public/index.html`

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Yonoo - You Only Need One AI</title>
    <meta name="description" content="One subscription. Every AI model. Intelligent routing. The simple front door to all AI.">
    <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: 'Inter', sans-serif;
            background: #050507;
            color: white;
            overflow-x: hidden;
        }

        /* HERO SECTION */
        .hero {
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            text-align: center;
            padding: 40px 20px;
        }

        .logo {
            font-family: 'Space Grotesk', sans-serif;
            font-size: 120px;
            font-weight: 700;
            margin-bottom: 40px;
            letter-spacing: -2px;
        }

        .logo .o-eye {
            position: relative;
            display: inline-block;
        }

        .logo .o-eye::after {
            content: '';
            position: absolute;
            width: 18px;
            height: 18px;
            background: #00FFB2;
            border-radius: 50%;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            animation: blink 4s infinite;
        }

        @keyframes blink {
            0%, 96% { opacity: 1; height: 18px; }
            97%, 98% { opacity: 0.3; height: 3px; }
            99%, 100% { opacity: 1; height: 18px; }
        }

        h1 {
            font-size: 56px;
            font-weight: 700;
            color: #00FFB2;
            margin-bottom: 20px;
        }

        .subtitle {
            font-size: 24px;
            color: #B8B8B8;
            margin-bottom: 40px;
            max-width: 600px;
        }

        .cta-buttons {
            display: flex;
            gap: 20px;
            margin-bottom: 60px;
        }

        .btn {
            padding: 18px 48px;
            font-size: 18px;
            font-weight: 700;
            border-radius: 12px;
            text-decoration: none;
            transition: all 0.3s ease;
            font-family: 'Space Grotesk', sans-serif;
        }

        .btn-primary {
            background: #00FFB2;
            color: #050507;
        }

        .btn-primary:hover {
            transform: scale(1.05);
            box-shadow: 0 8px 32px rgba(0, 255, 178, 0.3);
        }

        .btn-secondary {
            background: transparent;
            color: white;
            border: 2px solid white;
        }

        .btn-secondary:hover {
            background: white;
            color: #050507;
        }

        .value-prop {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 40px;
            max-width: 1200px;
            margin: 80px auto;
            padding: 0 20px;
        }

        .value-card {
            text-align: center;
            padding: 40px;
        }

        .value-card h3 {
            font-size: 24px;
            color: #00FFB2;
            margin-bottom: 15px;
        }

        .value-card p {
            color: #B8B8B8;
            font-size: 16px;
        }

        @media (max-width: 768px) {
            .logo { font-size: 72px; }
            h1 { font-size: 36px; }
            .cta-buttons { flex-direction: column; }
            .value-prop { grid-template-columns: 1fr; }
        }
    </style>
</head>
<body>
    <section class="hero">
        <div class="logo">
            Yon<span class="o-eye">o</span><span class="o-eye">o</span>
        </div>
        
        <h1>You Only Need One</h1>
        
        <div class="subtitle">
            One subscription. Every AI model. Intelligent routing.<br>
            The simple front door to all AI.
        </div>

        <div class="cta-buttons">
            <a href="/app.html" class="btn btn-primary">Start Free Trial</a>
            <a href="/manifest.html" class="btn btn-secondary">Read the Manifesto</a>
        </div>

        <div class="value-prop">
            <div class="value-card">
                <h3>€9.99/month</h3>
                <p>Instead of €60-100/month for multiple AI subscriptions</p>
            </div>
            <div class="value-card">
                <h3>All Models</h3>
                <p>ChatGPT, Claude, Gemini, Grok, Perplexity — in one place</p>
            </div>
            <div class="value-card">
                <h3>Smart Routing</h3>
                <p>Automatically sends each task to the best AI for the job</p>
            </div>
        </div>
    </section>
</body>
</html>
```

### TASK 1.2: Add AI Team Manifesto Page
**File:** `public/manifest.html`

Copy the content from `/mnt/user-data/outputs/ai-team-manifesto.html` directly into this file.

---

## 🛠️ DAY 2: BACKEND + FREE TIER LOGIC (10 hours)

### TASK 2.1: Update Backend (index.js)

**File:** `index.js`

```javascript
const express = require('express');
const { createClient } = require('@supabase/supabase-js');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

const app = express();
app.use(express.json());
app.use(express.static('public'));

// Supabase client (using your existing credentials)
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

// ==========================================
// USER TIER MANAGEMENT
// ==========================================

async function getUserTier(userId) {
  const { data, error } = await supabase
    .from('users')
    .select('tier, messages_today, last_message_date')
    .eq('id', userId)
    .single();
  
  if (error) return { tier: 'free', messages_today: 0 };
  
  // Reset daily counter if new day
  const today = new Date().toDateString();
  if (data.last_message_date !== today) {
    await supabase
      .from('users')
      .update({ messages_today: 0, last_message_date: today })
      .eq('id', userId);
    return { ...data, messages_today: 0 };
  }
  
  return data;
}

async function canUserSendMessage(userId) {
  const user = await getUserTier(userId);
  
  // Premium+ users have unlimited messages
  if (['premium', 'family', 'pro'].includes(user.tier)) {
    return { allowed: true, tier: user.tier };
  }
  
  // Free users: 20 messages per day
  if (user.tier === 'free' && user.messages_today >= 20) {
    return { 
      allowed: false, 
      reason: 'Daily limit reached. Upgrade to Premium for unlimited messages.',
      messages_left: 0
    };
  }
  
  return { 
    allowed: true, 
    tier: user.tier,
    messages_left: 20 - (user.messages_today || 0)
  };
}

async function incrementMessageCount(userId) {
  await supabase.rpc('increment_messages', { user_id: userId });
}

// ==========================================
// AI ROUTING LOGIC
// ==========================================

function selectBestModel(taskType, userTier) {
  // Free tier: only low-cost models
  if (userTier === 'free') {
    return {
      provider: 'openai',
      model: 'gpt-4o-mini',
      cost_tier: 'low'
    };
  }
  
  // Premium+: intelligent routing
  const routingMap = {
    'write': { provider: 'anthropic', model: 'claude-sonnet-4', cost_tier: 'medium' },
    'create': { provider: 'anthropic', model: 'claude-opus-4', cost_tier: 'high' },
    'learn': { provider: 'openai', model: 'gpt-5.1', cost_tier: 'high' },
    'search': { provider: 'perplexity', model: 'sonar-pro', cost_tier: 'medium' },
    'code': { provider: 'anthropic', model: 'claude-sonnet-4.5', cost_tier: 'high' },
    'translate': { provider: 'openai', model: 'gpt-4o-mini', cost_tier: 'low' },
    'kids': { provider: 'anthropic', model: 'claude-haiku-4', cost_tier: 'low' },
    'plan': { provider: 'openai', model: 'gpt-5.1', cost_tier: 'high' },
    'fix': { provider: 'anthropic', model: 'claude-sonnet-4.5', cost_tier: 'medium' }
  };
  
  return routingMap[taskType] || routingMap['write'];
}

// ==========================================
// API ENDPOINTS
// ==========================================

// Main AI endpoint
app.post('/api/chat', async (req, res) => {
  try {
    const { userId, message, taskType } = req.body;
    
    // Check if user can send message
    const permission = await canUserSendMessage(userId);
    if (!permission.allowed) {
      return res.status(429).json({ 
        error: permission.reason,
        upgrade_url: '/pricing'
      });
    }
    
    // Select best model
    const modelConfig = selectBestModel(taskType, permission.tier);
    
    // Call AI (using your existing Sandbox integration)
    // THIS IS WHERE YOUR EXISTING CODE CONNECTS
    const aiResponse = await callAIModel(modelConfig, message);
    
    // Increment message count
    await incrementMessageCount(userId);
    
    // Log usage
    await supabase.from('usage_logs').insert({
      user_id: userId,
      model: modelConfig.model,
      tokens: aiResponse.tokens,
      cost: aiResponse.cost,
      tier: permission.tier
    });
    
    res.json({
      response: aiResponse.text,
      model: modelConfig.model,
      messages_left: permission.messages_left - 1
    });
    
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Stripe checkout session
app.post('/api/create-checkout', async (req, res) => {
  try {
    const { userId, tier } = req.body;
    
    const prices = {
      premium: 'price_XXXXX', // Your Stripe price IDs
      family: 'price_XXXXX',
      pro: 'price_XXXXX'
    };
    
    const session = await stripe.checkout.sessions.create({
      customer_email: req.body.email,
      line_items: [{
        price: prices[tier],
        quantity: 1,
      }],
      mode: 'subscription',
      success_url: `${process.env.DOMAIN}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.DOMAIN}/pricing`,
      metadata: {
        userId: userId,
        tier: tier
      }
    });
    
    res.json({ url: session.url });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Stripe webhook (updates user tier after payment)
app.post('/webhook', express.raw({type: 'application/json'}), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;
  
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }
  
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    
    // Update user tier in Supabase
    await supabase
      .from('users')
      .update({ tier: session.metadata.tier })
      .eq('id', session.metadata.userId);
  }
  
  res.json({received: true});
});

app.listen(3000, () => {
  console.log('🚀 Yonoo backend running on port 3000');
});
```

### TASK 2.2: Create Supabase Tables

Run this SQL in your Supabase dashboard:

```sql
-- Users table
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  tier TEXT DEFAULT 'free' CHECK (tier IN ('free', 'premium', 'family', 'pro')),
  messages_today INTEGER DEFAULT 0,
  last_message_date TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Usage logs table
CREATE TABLE usage_logs (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  model TEXT NOT NULL,
  tokens INTEGER,
  cost DECIMAL(10, 6),
  tier TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Function to increment message count
CREATE OR REPLACE FUNCTION increment_messages(user_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE users 
  SET messages_today = messages_today + 1 
  WHERE id = user_id;
END;
$$ LANGUAGE plpgsql;
```

---

## 🎨 DAY 3: FRONTEND + TESTING (6 hours)

### TASK 3.1: App Interface (app.html)

**File:** `public/app.html`

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Yonoo App</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: 'Inter', sans-serif;
            background: #050507;
            color: white;
        }

        .app-container {
            display: flex;
            height: 100vh;
        }

        .sidebar {
            width: 280px;
            background: #0A0A0C;
            border-right: 1px solid #1A1A1C;
            padding: 20px;
        }

        .tiles-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 10px;
            margin-top: 20px;
        }

        .tile {
            background: #1A1A1C;
            border: 2px solid transparent;
            border-radius: 12px;
            padding: 20px;
            text-align: center;
            cursor: pointer;
            transition: all 0.3s ease;
        }

        .tile:hover {
            border-color: #00FFB2;
            transform: scale(1.05);
        }

        .tile.active {
            background: #00FFB2;
            color: #050507;
        }

        .main-chat {
            flex: 1;
            display: flex;
            flex-direction: column;
        }

        .chat-header {
            padding: 20px;
            border-bottom: 1px solid #1A1A1C;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }

        .messages-left {
            color: #00FFB2;
            font-size: 14px;
        }

        .chat-messages {
            flex: 1;
            overflow-y: auto;
            padding: 20px;
        }

        .message {
            margin-bottom: 20px;
            padding: 15px;
            border-radius: 12px;
        }

        .message.user {
            background: #1A1A1C;
            margin-left: 60px;
        }

        .message.ai {
            background: #0A0A0C;
            margin-right: 60px;
        }

        .chat-input {
            padding: 20px;
            border-top: 1px solid #1A1A1C;
        }

        .input-container {
            display: flex;
            gap: 10px;
        }

        input {
            flex: 1;
            padding: 15px;
            background: #1A1A1C;
            border: none;
            border-radius: 12px;
            color: white;
            font-size: 16px;
        }

        button {
            padding: 15px 30px;
            background: #00FFB2;
            color: #050507;
            border: none;
            border-radius: 12px;
            font-weight: 700;
            cursor: pointer;
        }

        button:hover {
            opacity: 0.9;
        }

        .upgrade-banner {
            background: linear-gradient(135deg, #00FFB2 0%, #00CC8F 100%);
            color: #050507;
            padding: 15px;
            text-align: center;
            font-weight: 700;
            cursor: pointer;
        }
    </style>
</head>
<body>
    <div class="app-container">
        <div class="sidebar">
            <h2>Yonoo</h2>
            <div class="tiles-grid">
                <div class="tile active" data-task="write">Write</div>
                <div class="tile" data-task="learn">Learn</div>
                <div class="tile" data-task="search">Search</div>
                <div class="tile" data-task="create">Create</div>
                <div class="tile" data-task="translate">Translate</div>
                <div class="tile" data-task="plan">Plan</div>
                <div class="tile" data-task="fix">Fix</div>
                <div class="tile" data-task="kids">Kids</div>
                <div class="tile" data-task="explore">Explore</div>
            </div>
        </div>

        <div class="main-chat">
            <div id="upgrade-banner" class="upgrade-banner" style="display: none;">
                Upgrade to Premium for unlimited messages • €9.99/month
            </div>

            <div class="chat-header">
                <h3 id="current-task">Write Mode</h3>
                <div class="messages-left" id="messages-counter">
                    20 messages left today
                </div>
            </div>

            <div class="chat-messages" id="chat-messages">
                <div class="message ai">
                    Hi! I'm Yonoo. I intelligently route your questions to the best AI for each task. What can I help you with?
                </div>
            </div>

            <div class="chat-input">
                <div class="input-container">
                    <input type="text" id="user-input" placeholder="Ask anything..." />
                    <button onclick="sendMessage()">Send</button>
                </div>
            </div>
        </div>
    </div>

    <script>
        let currentTask = 'write';
        let userId = localStorage.getItem('userId') || generateUserId();
        
        function generateUserId() {
            const id = 'user_' + Math.random().toString(36).substr(2, 9);
            localStorage.setItem('userId', id);
            return id;
        }

        // Tile selection
        document.querySelectorAll('.tile').forEach(tile => {
            tile.addEventListener('click', () => {
                document.querySelectorAll('.tile').forEach(t => t.classList.remove('active'));
                tile.classList.add('active');
                currentTask = tile.dataset.task;
                document.getElementById('current-task').textContent = 
                    tile.textContent + ' Mode';
            });
        });

        // Send message
        async function sendMessage() {
            const input = document.getElementById('user-input');
            const message = input.value.trim();
            if (!message) return;

            // Add user message to UI
            addMessage(message, 'user');
            input.value = '';

            try {
                const response = await fetch('/api/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        userId: userId,
                        message: message,
                        taskType: currentTask
                    })
                });

                const data = await response.json();

                if (response.status === 429) {
                    // Show upgrade banner
                    document.getElementById('upgrade-banner').style.display = 'block';
                    addMessage(data.error, 'ai');
                } else {
                    addMessage(data.response, 'ai');
                    updateMessagesCounter(data.messages_left);
                }
            } catch (error) {
                addMessage('Sorry, something went wrong. Please try again.', 'ai');
            }
        }

        function addMessage(text, sender) {
            const messagesDiv = document.getElementById('chat-messages');
            const messageDiv = document.createElement('div');
            messageDiv.className = `message ${sender}`;
            messageDiv.textContent = text;
            messagesDiv.appendChild(messageDiv);
            messagesDiv.scrollTop = messagesDiv.scrollHeight;
        }

        function updateMessagesCounter(left) {
            const counter = document.getElementById('messages-counter');
            counter.textContent = `${left} messages left today`;
            if (left <= 3) {
                counter.style.color = '#FF6B6B';
            }
        }

        // Enter key to send
        document.getElementById('user-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') sendMessage();
        });
    </script>
</body>
</html>
```

---

## 🔐 ENVIRONMENT VARIABLES (.env)

**CRITICAL: These should already exist in your Replit. DO NOT DELETE.**

```bash
# Supabase
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_anon_key

# Stripe
STRIPE_SECRET_KEY=sk_live_xxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxx

# Sandbox (AI routing)
SANDBOX_API_KEY=your_sandbox_key

# Domain
DOMAIN=https://yonoo.replit.app
```

---

## ✅ PRE-LAUNCH CHECKLIST

**Before you go live, verify:**

### Technical
- [ ] Landing page loads at `/`
- [ ] Manifesto page loads at `/manifest.html`
- [ ] App loads at `/app.html`
- [ ] Free tier: 20 messages work
- [ ] Message counter decrements correctly
- [ ] Upgrade banner shows at limit
- [ ] Stripe checkout creates session
- [ ] Webhook updates user tier
- [ ] AI routing works for each tile

### Content
- [ ] Logo has blinking eyes
- [ ] All links work
- [ ] Mobile responsive
- [ ] Fast load time (<2s)

### Monitoring
- [ ] Supabase tables created
- [ ] Stripe webhooks configured
- [ ] Error logging enabled

---

## 🚀 LAUNCH SEQUENCE

### 1. Deploy to Replit Production
```bash
# In Replit, click "Deploy" button
# Set custom domain: yonoo.ai
```

### 2. Configure DNS
Point yonoo.ai to your Replit deployment

### 3. Test Everything
- Create test account
- Send 20 free messages
- Try to send 21st (should block)
- Complete Stripe checkout
- Verify unlimited access

### 4. Soft Launch
- Share with close network first
- Monitor errors
- Fix critical bugs

### 5. Public Launch (Week 2)
- Post manifesto on X/LinkedIn
- Email list
- Product Hunt
- Reddit (r/artificial, r/ChatGPT)

---

## 📊 POST-LAUNCH MONITORING

**Track these metrics daily:**
- New signups
- Free → Premium conversion rate
- Messages per user
- API costs
- Error rate
- Pageload speed

---

## 🆘 TROUBLESHOOTING

**Problem:** "Daily limit reached" showing incorrectly  
**Fix:** Check `last_message_date` reset logic

**Problem:** Stripe webhook not working  
**Fix:** Verify webhook secret in .env, check Stripe dashboard logs

**Problem:** AI routing failing  
**Fix:** Check Sandbox API key, verify model names

**Problem:** Slow response times  
**Fix:** Add caching layer, optimize database queries

---

## 📞 SUPPORT

**Your AI Team is here:**
- Claude: Architecture & backend
- ChatGPT: Frontend & UX
- Replit: Hosting & deployment
- Stripe: Payments
- Supabase: Database

**You got this, Casper. Just Yonoo it.** 🚀

---

*Last updated: January 2026*
*Created by: The AI Team + Casper*
