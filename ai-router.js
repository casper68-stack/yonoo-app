import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const anthropic = process.env.ANTHROPIC_API_KEY 
  ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  : null;

export const TIER_LIMITS = {
  free: { messagesPerDay: 50, imagesPerMonth: 0 },
  one: { messagesPerDay: -1, imagesPerMonth: 50 },
  family: { messagesPerDay: -1, imagesPerMonth: 80 },
  student: { messagesPerDay: -1, imagesPerMonth: 30 },
  pro: { messagesPerDay: -1, imagesPerMonth: 200 }
};

export function getLimitsForTier(tier) {
  return TIER_LIMITS[tier] || TIER_LIMITS.free;
}

export async function routeAI({ tier, taskType, messages, userMessage }) {
  if (tier === 'free') {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: 'You are Yonoo Free. Answer briefly and helpfully.' },
        ...messages,
        { role: 'user', content: userMessage }
      ]
    });
    
    return {
      text: completion.choices[0].message.content,
      tokens: completion.usage?.total_tokens || 0
    };
  }
  
  if ((taskType === 'learn' || taskType === 'write' || taskType === 'create') && anthropic) {
    const msg = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-latest',
      max_tokens: 2000,
      messages: [
        { role: 'user', content: userMessage }
      ]
    });
    
    return {
      text: msg.content[0].text,
      tokens: 0
    };
  }
  
  const completion = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      { role: 'system', content: 'You are Yonoo, a helpful multi-AI assistant.' },
      ...messages,
      { role: 'user', content: userMessage }
    ]
  });
  
  return {
    text: completion.choices[0].message.content,
    tokens: completion.usage?.total_tokens || 0
  };
}
