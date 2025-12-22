# Stripe Pricing Setup Guide

## Your New Pricing Tiers

| Tier | Price | Current Secret Key |
|------|-------|-------------------|
| **Student** | €5.99/month | `STRIPE_PRICE_STUDENT` |
| **Pro** | €19.99/month | `STRIPE_PRICE_PRO` (keep as is) |
| **Business** | €49/month | **NEW - needs to be created** |
| **Enterprise** | Custom | Contact sales (no Stripe needed) |

---

## Step-by-Step Instructions

### Step 1: Open Stripe Dashboard
1. Go to [dashboard.stripe.com](https://dashboard.stripe.com)
2. Make sure you're in **Live mode** (not Test mode) - check the toggle in the top right

### Step 2: Update Student Price (€4.99 → €5.99)

**Option A: Create new product (recommended for live)**
1. Go to **Products** → Click **+ Add product**
2. Fill in:
   - Name: `Yonoo Student`
   - Price: `5.99` EUR, Recurring, Monthly
3. Click **Save product**
4. Copy the **Price ID** (starts with `price_`)
5. In Replit, go to **Secrets** tab
6. Update `STRIPE_PRICE_STUDENT` with the new price ID

**Option B: Edit existing price (only if no active subscribers)**
1. Go to **Products** → Find your Student product
2. Click on it → Click on the price
3. Click **...** → **Edit price** → Change to €5.99
4. (Note: Stripe may create a new price ID - update your secret if it changes)

### Step 3: Keep Pro Price (€19.99)
- Your current `STRIPE_PRICE_PRO` is already set up at €19.99
- **No changes needed**

### Step 4: Create Business Product (€49)

1. Go to **Products** → Click **+ Add product**
2. Fill in:
   - Name: `Yonoo Business`
   - Description: `For teams and professionals`
   - Price: `49` EUR, Recurring, Monthly
3. Click **Save product**
4. Copy the **Price ID** (starts with `price_`)
5. In Replit, go to **Secrets** tab
6. Click **+ New Secret**
7. Key: `STRIPE_PRICE_BUSINESS`
8. Value: Paste the price ID
9. Click **Add Secret**

### Step 5: Update Your Code

After adding `STRIPE_PRICE_BUSINESS`, you need to update the server code to use it.

In `server-unified.js`, find the prices object and add the business tier:

```javascript
const prices = {
  student: process.env.STRIPE_PRICE_STUDENT,
  one: process.env.STRIPE_PRICE_ONE,      // You can remove this later
  pro: process.env.STRIPE_PRICE_PRO,
  family: process.env.STRIPE_PRICE_FAMILY, // You can remove this later
  business: process.env.STRIPE_PRICE_BUSINESS  // ADD THIS
};
```

### Step 6: Verify Everything Works

1. Restart your Replit app
2. Go to the pricing page
3. Click each upgrade button
4. Check that the Stripe checkout opens with the correct price

---

## Quick Reference: Your Stripe Secrets

| Secret Name | Purpose | Action |
|-------------|---------|--------|
| `STRIPE_PRICE_STUDENT` | Student €5.99 | Update with new price ID |
| `STRIPE_PRICE_PRO` | Pro €19.99 | Keep as is |
| `STRIPE_PRICE_BUSINESS` | Business €49 | Create new |
| `STRIPE_PRICE_ONE` | Old "One" tier | Can archive later |
| `STRIPE_PRICE_FAMILY` | Old "Family" tier | Can archive later |

---

## Handling Existing Subscribers

**Important:** If you have existing subscribers on the old tiers (One, Family):
- They will continue to be billed at their current rate
- You can "grandfather" them (let them keep the old price)
- Or reach out to migrate them to new tiers manually

To archive old products:
1. Go to **Products** in Stripe
2. Find the old product
3. Click **...** → **Archive product**
4. This hides it from new purchases but keeps existing subscriptions active

---

## Need Help?

If something goes wrong:
1. Check Stripe Dashboard → **Developers** → **Logs** for errors
2. The webhook at `/api/stripe-webhook` handles subscription events
3. Your webhook secret is in `STRIPE_WEBHOOK_SECRET`
