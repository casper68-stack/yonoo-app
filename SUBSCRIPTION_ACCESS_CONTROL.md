# 🔐 Subscription-Based AI Access Control

## Problem Statement
We want to restrict which AI models users can access based on their subscription tier:
- **Free**: Limited models (e.g., only GPT-4o-mini, basic features)
- **Student (€4.99)**: Access to 3-4 models
- **One (€9.99)**: Access to 5 models
- **Family (€14.99)**: Access to all 6 models + shared account
- **Pro (€19.99)**: Full access to all 6 models + priority routing

When a user clicks "Kids" mode, they should ONLY get responses from the AI they've paid for, not all 6 AIs.

---

## Architecture Overview

### 1. Database Schema Addition

**Add to `subscriptions` table:**
```sql
ALTER TABLE subscriptions 
ADD COLUMN tier VARCHAR(50) DEFAULT 'free',
ADD COLUMN allowed_models JSONB DEFAULT '[]'::jsonb;
```

**Tier → Model Mapping:**
```json
{
  "free": ["gpt-4o-mini"],
  "student": ["gpt-4o-mini", "claude-sonnet-4", "gemini-2.0-flash"],
  "one": ["gpt-4o", "claude-sonnet-4", "gemini-2.0-flash", "grok-2", "perplexity"],
  "family": ["gpt-4o", "claude-sonnet-4", "claude-opus-4", "gemini-2.0-flash", "grok-2", "perplexity", "deepseek-r1"],
  "pro": ["gpt-4o", "claude-sonnet-4", "claude-opus-4", "gemini-2.0-flash", "grok-2", "perplexity", "deepseek-r1"]
}
```

---

### 2. Backend Access Control

**File: `server-unified.js`**

Add middleware to check user's allowed models:

```javascript
// Model access control configuration
const TIER_MODEL_ACCESS = {
  free: ['gpt-4o-mini'],
  student: ['gpt-4o-mini', 'claude-sonnet-4', 'gemini-2.0-flash'],
  one: ['gpt-4o', 'claude-sonnet-4', 'gemini-2.0-flash', 'grok-2', 'perplexity'],
  family: ['gpt-4o', 'claude-sonnet-4', 'claude-opus-4', 'gemini-2.0-flash', 'grok-2', 'perplexity', 'deepseek-r1'],
  pro: ['gpt-4o', 'claude-sonnet-4', 'claude-opus-4', 'gemini-2.0-flash', 'grok-2', 'perplexity', 'deepseek-r1']
};

// Get user's allowed models
async function getUserAllowedModels(email) {
  const result = await pool.query(
    'SELECT tier FROM subscriptions WHERE email = $1',
    [email]
  );
  
  if (!result.rows[0]) return TIER_MODEL_ACCESS.free;
  
  const tier = result.rows[0].tier || 'free';
  return TIER_MODEL_ACCESS[tier] || TIER_MODEL_ACCESS.free;
}

// Middleware: Check model access
async function checkModelAccess(req, res, next) {
  const { email } = req.session;
  const requestedModel = req.body.preferredModel || req.body.task;
  
  if (!email) {
    // Not logged in = free tier
    req.allowedModels = TIER_MODEL_ACCESS.free;
    return next();
  }
  
  const allowedModels = await getUserAllowedModels(email);
  req.allowedModels = allowedModels;
  
  next();
}

// Apply middleware to /api/chat
app.post('/api/chat', checkModelAccess, async (req, res) => {
  const { message, task, preferredModel } = req.body;
  const allowedModels = req.allowedModels;
  
  // Route request, but only use models user has access to
  const modelToUse = routeIntelligently(task, message, allowedModels);
  
  // Send to appropriate AI
  // ... rest of logic
});
```

---

### 3. Intelligent Router Update

**File: `ai-router.js`**

Modify routing to respect allowed models:

```javascript
function routeIntelligently(task, message, allowedModels = []) {
  // Default routing logic
  let idealModel = null;
  
  if (task === 'write' || task === 'create') idealModel = 'claude-sonnet-4';
  else if (task === 'research' || task === 'ask') idealModel = 'perplexity';
  else if (task === 'reason' || task === 'plan') idealModel = 'deepseek-r1';
  else if (task === 'code' || task === 'fix') idealModel = 'gpt-4o';
  else if (task === 'kids') idealModel = 'claude-haiku-4';
  else idealModel = 'gpt-4o';
  
  // Check if user has access to ideal model
  if (allowedModels.includes(idealModel)) {
    return idealModel;
  }
  
  // Fallback: find best available model user has access to
  const fallbackPriority = ['claude-sonnet-4', 'gpt-4o', 'gemini-2.0-flash', 'gpt-4o-mini'];
  
  for (const model of fallbackPriority) {
    if (allowedModels.includes(model)) {
      return model;
    }
  }
  
  // Ultimate fallback
  return allowedModels[0] || 'gpt-4o-mini';
}
```

---

### 4. Frontend UI Updates

**File: `app.html` or `landing.js`**

Show/hide task boxes based on user's subscription:

```javascript
// Fetch user's subscription tier and allowed models
async function loadUserAccessLevel() {
  const response = await fetch('/api/user/access');
  const data = await response.json();
  
  return {
    tier: data.tier || 'free',
    allowedModels: data.allowedModels || [],
    allowedTasks: data.allowedTasks || ['general']
  };
}

// Task → Required Model Mapping
const TASK_MODEL_MAP = {
  'general': ['gpt-4o', 'gpt-4o-mini'],
  'write': ['claude-sonnet-4', 'claude-opus-4'],
  'learn': ['gpt-4o', 'gpt-4o-mini'],
  'ask': ['perplexity'],
  'create': ['claude-opus-4'],
  'translate': ['gpt-4o'],
  'plan': ['claude-sonnet-4'],
  'fix': ['gpt-4o'],
  'kids': ['claude-haiku-4']
};

// Show/hide task boxes based on subscription
function updateTaskBoxes(allowedModels) {
  const taskTiles = document.querySelectorAll('.task-tile');
  
  taskTiles.forEach(tile => {
    const task = tile.dataset.task;
    const requiredModels = TASK_MODEL_MAP[task];
    
    // Check if user has access to ANY of the required models
    const hasAccess = requiredModels.some(model => allowedModels.includes(model));
    
    if (!hasAccess) {
      // Grey out the box and add upgrade prompt
      tile.classList.add('locked');
      tile.disabled = true;
      
      // Add lock icon and upgrade message
      const lockIcon = document.createElement('div');
      lockIcon.className = 'lock-overlay';
      lockIcon.innerHTML = `
        <svg>🔒</svg>
        <span>Upgrade to unlock</span>
      `;
      tile.appendChild(lockIcon);
      
      // Click handler to show upgrade modal
      tile.addEventListener('click', (e) => {
        e.preventDefault();
        showUpgradeModal(task);
      });
    }
  });
}

// Show upgrade modal
function showUpgradeModal(task) {
  const modal = document.getElementById('upgradeModal');
  modal.querySelector('.task-name').textContent = task;
  modal.style.display = 'flex';
  
  // Recommend the right tier
  const recommendedTier = getRecommendedTierForTask(task);
  modal.querySelector('.recommended-tier').textContent = recommendedTier;
}
```

**CSS for locked boxes:**

```css
.task-tile.locked {
  opacity: 0.5;
  cursor: not-allowed;
  position: relative;
}

.lock-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #3DF8C6;
  font-size: 14px;
  border-radius: 12px;
}

.lock-overlay svg {
  font-size: 24px;
  margin-bottom: 8px;
}
```

---

### 5. Stripe Webhook Update

**Update subscription handler to set tier:**

```javascript
// Handle successful subscription
case 'checkout.session.completed':
  const session = event.data.object;
  const email = session.customer_email;
  const priceId = session.line_items?.data[0]?.price?.id;
  
  // Map price ID to tier
  let tier = 'free';
  if (priceId === process.env.STRIPE_PRICE_STUDENT) tier = 'student';
  else if (priceId === process.env.STRIPE_PRICE_ONE) tier = 'one';
  else if (priceId === process.env.STRIPE_PRICE_FAMILY) tier = 'family';
  else if (priceId === process.env.STRIPE_PRICE_PRO) tier = 'pro';
  
  // Update subscription with tier
  await pool.query(`
    UPDATE subscriptions 
    SET tier = $1, 
        stripe_subscription_id = $2,
        stripe_customer_id = $3,
        status = 'active'
    WHERE email = $4
  `, [tier, session.subscription, session.customer, email]);
  break;
```

---

## Implementation Priority

1. ✅ **Phase 1**: Update database schema + Stripe webhook (store tier)
2. ✅ **Phase 2**: Backend access control (check tier, filter models)
3. ✅ **Phase 3**: Frontend UI (grey out locked boxes, show upgrade prompts)
4. ✅ **Phase 4**: Upgrade flow (one-click upgrade from locked box)

---

## User Experience Flow

**Free User:**
1. Sees 9 task boxes
2. Only "General" is unlocked (GPT-4o-mini)
3. Other 8 boxes show 🔒 "Upgrade to unlock"
4. Clicks locked box → Upgrade modal appears
5. Shows recommended tier for that task

**Student User (€4.99):**
1. Unlocked: General, Write, Learn (3-4 boxes)
2. Locked: Ask (Perplexity), Create (Opus), Plan (DeepSeek)

**Pro User (€19.99):**
1. All 9 boxes unlocked
2. Full access to all 6 AI models
3. Intelligent routing uses best model for each task

---

## Benefits

✅ Clear value ladder - users see what they're missing
✅ Prevents abuse - free users can't access premium models
✅ Drives upgrades - locked boxes create desire
✅ Fair pricing - you only pay for what you use
✅ Transparent - users know exactly what each tier includes

---

**Ready to implement this?** We can start with Phase 1 (database + webhook) today!
