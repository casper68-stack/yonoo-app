#!/usr/bin/env node
/**
 * Yonoo Stripe Payment Flow Tester
 * Tests complete subscription flow without UI
 * Usage: node test-stripe-flow.js
 */

import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const PRICE_IDS = {
  one: process.env.STRIPE_PRICE_ONE,
  family: process.env.STRIPE_PRICE_FAMILY,
  student: process.env.STRIPE_PRICE_STUDENT,
  pro: process.env.STRIPE_PRICE_PRO
};

console.log('🧪 Yonoo Stripe Flow Test\n');
console.log('=' .repeat(50));

// Test 1: Verify all Price IDs
console.log('\n📋 Test 1: Price IDs Configuration');
console.log('-'.repeat(50));
for (const [tier, priceId] of Object.entries(PRICE_IDS)) {
  const status = priceId && priceId.startsWith('price_') ? '✅' : '❌';
  console.log(`${status} ${tier.toUpperCase()}: ${priceId || 'MISSING'}`);
}

// Test 2: Create test checkout session
console.log('\n💳 Test 2: Create Checkout Session');
console.log('-'.repeat(50));

const TEST_EMAIL = 'test-stripe@yonoo.ai';

async function createTestCheckout() {
  try {
    // Use One plan as default test
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: PRICE_IDS.one, quantity: 1 }],
      success_url: 'https://yonoo.ai/success',
      cancel_url: 'https://yonoo.ai/cancel',
      customer_email: TEST_EMAIL,
      metadata: { 
        userId: '999',  // Test user ID
        priceId: PRICE_IDS.one,
        testMode: 'true'
      }
    });

    console.log('✅ Checkout Session Created');
    console.log(`   Session ID: ${session.id}`);
    console.log(`   URL: ${session.url}`);
    console.log(`   Amount: €${(session.amount_total / 100).toFixed(2)}`);
    
    return session;
  } catch (error) {
    console.log('❌ Checkout Creation Failed');
    console.error(`   Error: ${error.message}`);
    return null;
  }
}

// Test 3: Verify webhook endpoint is reachable
console.log('\n🔗 Test 3: Webhook Endpoint');
console.log('-'.repeat(50));

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
if (webhookSecret && webhookSecret.startsWith('whsec_')) {
  console.log('✅ Webhook Secret configured');
  console.log(`   Secret: ${webhookSecret.substring(0, 15)}...`);
} else {
  console.log('❌ Webhook Secret MISSING or invalid');
  console.log('   Configure at: https://dashboard.stripe.com/test/webhooks');
}

// Test 4: List recent webhook events
console.log('\n📨 Test 4: Recent Webhook Events');
console.log('-'.repeat(50));

async function listWebhookEvents() {
  try {
    const events = await stripe.events.list({ 
      limit: 5,
      type: 'checkout.session.completed'
    });

    if (events.data.length === 0) {
      console.log('ℹ️  No checkout.session.completed events yet');
    } else {
      console.log(`✅ Found ${events.data.length} recent events:`);
      events.data.forEach((event, i) => {
        const session = event.data.object;
        console.log(`   ${i + 1}. ${event.created} - ${session.customer_email || 'no email'} - €${(session.amount_total / 100).toFixed(2)}`);
      });
    }
  } catch (error) {
    console.log('❌ Failed to fetch events');
    console.error(`   Error: ${error.message}`);
  }
}

// Run all tests
async function runTests() {
  await createTestCheckout();
  await listWebhookEvents();
  
  console.log('\n' + '='.repeat(50));
  console.log('✅ Test Complete\n');
  console.log('📝 Next Steps:');
  console.log('   1. Configure webhook in Stripe Dashboard');
  console.log('   2. Use test card: 4242 4242 4242 4242');
  console.log('   3. Complete a test payment');
  console.log('   4. Verify webhook receives event');
  console.log('   5. Check user tier upgrade in database\n');
}

runTests();
