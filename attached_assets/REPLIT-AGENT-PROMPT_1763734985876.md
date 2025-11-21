# 🚀 REPLIT AGENT: YONOO IMPLEMENTATION PROMPT

**Copy and paste this ENTIRE message into Replit Agent to build the complete system:**

---

Build a subscription-based AI aggregator platform with the following architecture:

## CORE FUNCTIONALITY

### 1. AUTHENTICATION & USER MANAGEMENT
- Email-only signup (no password required)
- Auto-create FREE account on first signup
- JWT token authentication with 30-day expiry
- Store users in Replit DB with this schema:
```javascript
{
  id: UUID,
  email: string (unique),
  subscriptionTier: 'free' | 'student' | 'pro' | 'family',
  subscriptionStatus: 'active' | 'cancelled' | 'past_due',
  stripeCustomerId: string,
  stripeSubscriptionId: string,
  messageCount: number,
  messageLimit: number,
  lastResetDate: date,
  createdAt: date
}
```

### 2. MESSAGE USAGE TRACKING
- Free tier: 50 messages/month, GPT-4o Mini only
- Paid tiers: Unlimited messages, all premium models
- Track usage per request
- Reset monthly automatically
- Block chat when limit reached
- Show upgrade prompt at 80% usage

### 3. STRIPE PAYMENT INTEGRATION

**Environment variables (already configured):**
- STRIPE_SECRET_KEY (live mode)
- STRIPE_PUBLISHABLE_KEY (live mode)  
- STRIPE_WEBHOOK_SECRET

**Required Stripe Products (create in dashboard first):**
- Student Plan: €9.99/month → price_xxxxx
- Pro Plan: €19.99/month → price_xxxxx
- Family Plan: €14.99/month → price_xxxxx

**Implement these endpoints:**

```javascript
// POST /api/stripe/create-checkout-session
// - Create Stripe customer if doesn't exist
// - Create checkout session with price ID
// - Return session URL
// - Include user metadata

// POST /api/stripe/webhook (raw body parser)
// - Verify webhook signature
// - Handle events:
//   * checkout.session.completed → upgrade user tier
//   * customer.subscription.updated → update status
//   * customer.subscription.deleted → downgrade to free
//   * invoice.payment_failed → mark as past_due
```

### 4. CHAT API

```javascript
// POST /api/chat
// Middleware: authenticateToken, checkMessageLimit
// - Increment user messageCount
// - Route to AI model based on tier:
//   * free → OpenAI GPT-4o Mini only
//   * paid → route to optimal model (GPT-4o, Claude Sonnet 4, etc)
// - Return response + usage stats
```

### 5. REQUIRED ROUTES

**Auth:**
- POST /api/auth/signup → create user, return JWT
- GET /api/auth/me → return current user info

**Chat:**
- POST /api/chat → send message, return AI response + usage

**Stripe:**
- POST /api/stripe/create-checkout-session → create Stripe checkout
- POST /api/stripe/webhook → handle subscription events

### 6. FRONTEND INTEGRATION

**Landing page (index.html):**
```javascript
// Email signup form
// On submit → POST /api/auth/signup
// Save JWT to localStorage
// Redirect to /chat.html
```

**Chat interface (chat.html):**
```javascript
// Load JWT from localStorage
// Display usage: X/50 messages (or "Unlimited")
// On send message → POST /api/chat with Bearer token
// Update usage display after each message
// Show upgrade modal when limit reached
```

**Pricing page (pricing.html):**
```javascript
// Upgrade buttons with data attributes:
// data-price-id="price_xxxxx"
// data-plan-name="student"
// 
// On click → POST /api/stripe/create-checkout-session
// Redirect to Stripe checkout URL
```

### 7. ERROR HANDLING

- 401 → Invalid/expired token → redirect to login
- 403 → Message limit reached → show upgrade modal
- 500 → Log error, show user-friendly message
- Failed payment → notify user, keep on free tier

### 8. CRITICAL REQUIREMENTS

✅ Use Replit DB for user storage
✅ JWT secret from environment variables
✅ All Stripe keys in LIVE mode
✅ Webhook endpoint must be publicly accessible
✅ Raw body parser for webhook route only
✅ Proper error handling on all endpoints
✅ CORS enabled for frontend requests
✅ Express.json() for JSON body parsing

### 9. DEPENDENCIES TO INSTALL
```bash
npm install express stripe jsonwebtoken @sendgrid/mail cors dotenv
```

### 10. MONTHLY RESET LOGIC
```javascript
// Check lastResetDate on each chat request
// If current month > lastResetDate month:
//   - Reset messageCount to 0
//   - Update lastResetDate to now
```

---

## IMPLEMENTATION ORDER

1. Set up Express server with routes
2. Implement user authentication (signup, JWT)
3. Create chat endpoint with usage tracking
4. Integrate Stripe checkout
5. Add webhook handler
6. Connect frontend to backend APIs
7. Test complete user journey:
   - Signup → Chat (free) → Hit limit → Upgrade → Unlimited

---

## TESTING CHECKLIST

- [ ] New user can sign up with email
- [ ] JWT token persists in localStorage
- [ ] Free user limited to 50 messages
- [ ] Usage counter updates in real-time
- [ ] Upgrade button redirects to Stripe
- [ ] Payment success upgrades account
- [ ] Webhook updates subscription status
- [ ] Paid user has unlimited messages

---

**BUILD THIS NOW. ALL ENVIRONMENT VARIABLES ARE CONFIGURED. STRIPE IS LIVE. JUST IMPLEMENT THE CODE.**

Make it production-ready. Make it flawless. Make it scale.

🚀 Just Yonoo it!
