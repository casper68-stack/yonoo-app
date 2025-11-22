import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const anthropic = process.env.ANTHROPIC_API_KEY 
  ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  : null;

const gemini = process.env.GOOGLE_API_KEY
  ? new OpenAI({ 
      apiKey: process.env.GOOGLE_API_KEY,
      baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/'
    })
  : null;

const deepseek = process.env.DEEPSEEK_API_KEY
  ? new OpenAI({ 
      apiKey: process.env.DEEPSEEK_API_KEY,
      baseURL: 'https://api.deepseek.com'
    })
  : null;

const grok = process.env.XAI_API_KEY
  ? new OpenAI({ 
      apiKey: process.env.XAI_API_KEY,
      baseURL: 'https://api.x.ai/v1'
    })
  : null;

const perplexity = process.env.PERPLEXITY_API_KEY
  ? new OpenAI({ 
      apiKey: process.env.PERPLEXITY_API_KEY,
      baseURL: 'https://api.perplexity.ai'
    })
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
      tokens: completion.usage?.total_tokens || 0,
      model: 'GPT-4o Mini'
    };
  }
  
  // Task-based intelligent routing for paid tiers
  let selectedModel = null;
  let modelName = '';
  
  // Creative writing & content creation → Claude (best for creative work)
  if ((taskType === 'write' || taskType === 'create') && anthropic) {
    selectedModel = anthropic;
    modelName = 'Claude Sonnet 4';
  }
  // Learning & research → Perplexity (best for factual research)
  else if (taskType === 'learn' && perplexity) {
    selectedModel = perplexity;
    modelName = 'Perplexity';
  }
  // Complex reasoning & coding → DeepSeek (best for reasoning)
  else if (taskType === 'ask' && deepseek) {
    selectedModel = deepseek;
    modelName = 'DeepSeek';
  }
  // Image generation & multimodal → Gemini
  else if (taskType === 'create' && gemini) {
    selectedModel = gemini;
    modelName = 'Gemini 2.0';
  }
  // General & translation → GPT-4o (most versatile)
  else {
    selectedModel = openai;
    modelName = 'GPT-4o';
  }
  
  // Route to the selected model
  if (selectedModel === anthropic) {
    const msg = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-latest',
      max_tokens: 2000,
      messages: [
        { role: 'user', content: userMessage }
      ]
    });
    
    return {
      text: msg.content[0].text,
      tokens: 0,
      model: modelName
    };
  }
  
  // All other models use OpenAI-compatible API
  const modelMap = {
    'GPT-4o': 'gpt-4o',
    'Gemini 2.0': 'gemini-2.0-flash-exp',
    'DeepSeek': 'deepseek-chat',
    'Perplexity': 'llama-3.1-sonar-large-128k-online',
    'Grok': 'grok-beta'
  };
  
  const completion = await selectedModel.chat.completions.create({
    model: modelMap[modelName] || 'gpt-4o',
    messages: [
      { role: 'system', content: `You are ${modelName}, part of the Yonoo AI team.` },
      ...messages,
      { role: 'user', content: userMessage }
    ]
  });
  
  return {
    text: completion.choices[0].message.content,
    tokens: completion.usage?.total_tokens || 0,
    model: modelName
  };
}
