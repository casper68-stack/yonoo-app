#!/usr/bin/env node
/**
 * Yonoo Webhook Simulator
 * Simulates Stripe webhook event without real payment
 * Usage: node simulate-webhook.js <email> <tier>
 * Example: node simulate-webhook.js casper@vanhethof.com one
 */

import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const PRICE_IDS = {
  one: process.env.STRIPE_PRICE_ONE,
  family: process.env.STRIPE_PRICE_FAMILY,
  student: process.env.STRIPE_PRICE_STUDENT,
  pro: process.env.STRIPE_PRICE_PRO
};

// Get args
const email = process.argv[2] || 'test@yonoo.ai';
const tier = process.argv[3] || 'one';

if (!PRICE_IDS[tier]) {
  console.error(`❌ Invalid tier: ${tier}`);
  console.error('   Valid tiers: one, family, student, pro');
  process.exit(1);
}

console.log('🧪 Yonoo Webhook Simulator\n');
console.log('=' .repeat(50));
console.log(`📧 Email: ${email}`);
console.log(`💎 Tier: ${tier.toUpperCase()}`);
console.log(`💰 Price ID: ${PRICE_IDS[tier]}`);
console.log('=' .repeat(50));

async function simulateWebhook() {
  try {
    // Step 1: Create checkout session
    console.log('\n📝 Step 1: Creating checkout session...');
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{ price: PRICE_IDS[tier], quantity: 1 }],
      success_url: 'https://yonoo.ai/success',
      cancel_url: 'https://yonoo.ai/cancel',
      customer_email: email,
      metadata: { 
        userId: '999',  // Test user ID
        priceId: PRICE_IDS[tier],
        testSimulation: 'true'
      }
    });
    
    console.log(`✅ Session created: ${session.id}`);
    
    // Step 2: Simulate webhook payload
    console.log('\n🔔 Step 2: Simulating webhook payload...');
    
    const webhookPayload = {
      id: `evt_test_${Date.now()}`,
      object: 'event',
      api_version: '2023-10-16',
      created: Math.floor(Date.now() / 1000),
      type: 'checkout.session.completed',
      data: {
        object: {
          id: session.id,
          object: 'checkout.session',
          customer_email: email,
          subscription: `sub_test_${Date.now()}`,
          amount_total: session.amount_total,
          currency: 'eur',
          payment_status: 'paid',
          metadata: {
            userId: '999',
            priceId: PRICE_IDS[tier]
          }
        }
      }
    };
    
    console.log('✅ Webhook payload generated');
    console.log(`   Event Type: ${webhookPayload.type}`);
    console.log(`   Subscription ID: ${webhookPayload.data.object.subscription}`);
    
    // Step 3: Send to webhook endpoint
    console.log('\n🚀 Step 3: Sending to webhook endpoint...');
    
    const webhookUrl = process.env.REPLIT_DOMAINS 
      ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}/api/stripe-webhook`
      : 'http://localhost:5000/api/stripe-webhook';
    
    console.log(`   Target: ${webhookUrl}`);
    console.log('\n⚠️  Manual Test Required:');
    console.log('   The webhook endpoint requires Stripe signature verification.');
    console.log('   To test properly, use Stripe CLI or Dashboard:');
    console.log('\n   Option 1: Stripe CLI (Recommended)');
    console.log('   $ stripe trigger checkout.session.completed');
    console.log('\n   Option 2: Stripe Dashboard');
    console.log('   1. Go to: https://dashboard.stripe.com/test/webhooks');
    console.log(`   2. Add endpoint: ${webhookUrl}`);
    console.log('   3. Select event: checkout.session.completed');
    console.log('   4. Click "Send test webhook"');
    console.log('\n   Option 3: Real Test Payment');
    console.log(`   1. Visit checkout URL: ${session.url}`);
    console.log('   2. Use test card: 4242 4242 4242 4242');
    console.log('   3. Complete payment');
    console.log('   4. Webhook fires automatically');
    
    console.log('\n📋 Webhook Payload Preview:');
    console.log(JSON.stringify(webhookPayload, null, 2));
    
    return session;
    
  } catch (error) {
    console.error('\n❌ Simulation failed:', error.message);
    process.exit(1);
  }
}

simulateWebhook();
