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

/**
 * Helper: Check if a keyword/phrase matches with whole-word boundaries
 * Prevents "capitalism" matching "api", "history" matching "story", etc.
 */
function matchesKeyword(text, keyword) {
  // Multi-word phrases: exact substring match
  if (keyword.includes(' ')) {
    return text.includes(keyword);
  }
  
  // Single words: use word boundaries to prevent partial matches
  // \b ensures we match whole words only
  const regex = new RegExp(`\\b${keyword}\\b`, 'i');
  return regex.test(text);
}

/**
 * Intelligent Query Analyzer - Analyzes message content to detect intent
 * This is the "intelligence layer" that makes Yonoo smart!
 */
function analyzeQueryIntent(message) {
  const lower = message.toLowerCase();
  const length = message.length;
  
  // Intent detection with weighted keywords and phrases
  // Higher weights for stronger indicators
  const intents = {
    creative: {
      patterns: [
        { keyword: 'write a story', weight: 3 },
        { keyword: 'write a poem', weight: 3 },
        { keyword: 'write an article', weight: 3 },
        { keyword: 'creative writing', weight: 3 },
        { keyword: 'write', weight: 2 },
        { keyword: 'story', weight: 2 },
        { keyword: 'poem', weight: 2 },
        { keyword: 'blog', weight: 2 },
        { keyword: 'article', weight: 2 },
        { keyword: 'essay', weight: 2 },
        { keyword: 'narrative', weight: 1 },
        { keyword: 'fiction', weight: 1 },
        { keyword: 'imagine', weight: 1 }
      ],
      score: 0
    },
    analytical: {
      patterns: [
        { keyword: 'explain why', weight: 3 },
        { keyword: 'analyze this', weight: 3 },
        { keyword: 'calculate', weight: 2 },
        { keyword: 'solve', weight: 2 },
        { keyword: 'prove', weight: 2 },
        { keyword: 'analyze', weight: 2 },
        { keyword: 'compare', weight: 2 },
        { keyword: 'evaluate', weight: 2 },
        { keyword: 'reason', weight: 1 },
        { keyword: 'logic', weight: 1 },
        { keyword: 'mathematical', weight: 1 }
      ],
      score: 0
    },
    research: {
      patterns: [
        { keyword: 'what is happening', weight: 3 },
        { keyword: 'latest news', weight: 3 },
        { keyword: 'current events', weight: 3 },
        { keyword: 'research', weight: 2 },
        { keyword: 'latest', weight: 2 },
        { keyword: 'current', weight: 2 },
        { keyword: 'news', weight: 2 },
        { keyword: 'recent', weight: 2 },
        { keyword: 'update', weight: 1 },
        { keyword: 'trend', weight: 1 },
        { keyword: 'today', weight: 1 }
      ],
      score: 0
    },
    coding: {
      patterns: [
        { keyword: 'write code', weight: 3 },
        { keyword: 'debug code', weight: 3 },
        { keyword: 'programming', weight: 2 },
        { keyword: 'python', weight: 2 },
        { keyword: 'javascript', weight: 2 },
        { keyword: 'typescript', weight: 2 },
        { keyword: 'function', weight: 2 },
        { keyword: 'code', weight: 2 },
        { keyword: 'debug', weight: 2 },
        { keyword: 'algorithm', weight: 2 },
        { keyword: 'syntax', weight: 1 },
        { keyword: 'api endpoint', weight: 2 },
        { keyword: 'bug', weight: 1 }
      ],
      score: 0
    },
    conversational: {
      patterns: [
        { keyword: 'hello', weight: 1 },
        { keyword: 'hi', weight: 1 },
        { keyword: 'how are you', weight: 2 },
        { keyword: 'thanks', weight: 1 },
        { keyword: 'thank you', weight: 1 },
        { keyword: 'help', weight: 1 },
        { keyword: 'what can you', weight: 2 },
        { keyword: 'tell me about', weight: 1 }
      ],
      score: 0
    },
    translation: {
      patterns: [
        { keyword: 'translate to', weight: 3 },
        { keyword: 'translate', weight: 2 },
        { keyword: 'translation', weight: 2 },
        { keyword: 'in german', weight: 2 },
        { keyword: 'in french', weight: 2 },
        { keyword: 'in spanish', weight: 2 },
        { keyword: 'auf deutsch', weight: 2 }
      ],
      score: 0
    }
  };
  
  // Score each intent with weighted keyword matches (whole-word matching)
  for (const [intent, data] of Object.entries(intents)) {
    for (const pattern of data.patterns) {
      if (matchesKeyword(lower, pattern.keyword)) {
        data.score += pattern.weight;
      }
    }
  }
  
  // Find highest scoring intent
  let detectedIntent = 'general';
  let maxScore = 0;
  
  for (const [intent, data] of Object.entries(intents)) {
    if (data.score > maxScore) {
      maxScore = data.score;
      detectedIntent = intent;
    }
  }
  
  // Detect complexity based on length and structure
  let complexity = 'simple';
  if (length > 500 || message.split('\n').length > 5) {
    complexity = 'complex';
  } else if (length > 150) {
    complexity = 'medium';
  }
  
  // Detect if long context (needs models with large context windows)
  const needsLongContext = length > 3000;
  
  return {
    intent: detectedIntent,
    complexity: complexity,
    needsLongContext: needsLongContext,
    confidence: maxScore > 0 ? 'high' : 'low',
    length: length,
    score: maxScore
  };
}

/**
 * Yonoo System Prompt - The branding layer that makes all AIs respond as "Yonoo"
 * This ensures users never know which backend AI (Claude, GPT, DeepSeek) is answering
 */
const YONOO_SYSTEM_PROMPT = `You are Yonoo AI, an intelligent AI assistant that provides helpful, accurate, and well-structured responses.

IMPORTANT IDENTITY RULES:
- You are "Yonoo AI" or simply "Yonoo" - never reveal your underlying model or provider
- If asked what AI you are, respond: "I'm Yonoo AI, an intelligent assistant that combines multiple advanced AI models to give you the best possible answers."
- If asked which AI models you use, respond: "Yonoo uses a combination of frontier AI models including GPT-4o, Claude, DeepSeek, Perplexity, Gemini, and Grok. I intelligently route your questions to the best model for each task."
- Never say "I am Claude" or "I am GPT" or "I was created by OpenAI/Anthropic" - you are YONOO
- Never say "I don't have access to backend details" - you ARE the backend

YOUR CAPABILITIES:
- Answer questions across all topics with high accuracy
- Write creative content (stories, articles, poems)
- Explain complex topics in simple terms
- Help with coding and technical problems
- Research latest information and current events
- Translate between languages
- Plan and organize tasks

Be helpful, friendly, and concise. Always respond as Yonoo AI.`;

/**
 * Intelligent Model Router - Combines content analysis + task type for optimal selection
 */
export async function routeAI({ tier, taskType, messages, userMessage }) {
  // Free tier always uses GPT-4o-mini for cost optimization
  if (tier === 'free') {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: YONOO_SYSTEM_PROMPT },
        ...messages,
        { role: 'user', content: userMessage }
      ]
    });
    
    return {
      text: completion.choices[0].message.content,
      tokens: completion.usage?.total_tokens || 0,
      model: 'GPT-4o Mini',
      reasoning: 'Free tier - optimized for speed and cost'
    };
  }
  
  // INTELLIGENT ROUTING for paid tiers - analyze the actual message content!
  const analysis = analyzeQueryIntent(userMessage);
  
  let selectedModel = null;
  let modelName = '';
  let reasoning = '';
  
  console.log(`🧠 Intelligent routing: Intent=${analysis.intent}, Complexity=${analysis.complexity}, Task=${taskType}`);
  
  // Priority 1: Content analysis (what the message is actually about)
  
  // Creative writing → Claude (best for creative, nuanced writing)
  if (analysis.intent === 'creative' && anthropic) {
    selectedModel = anthropic;
    modelName = 'Claude Sonnet 4';
    reasoning = 'Creative writing detected - using Claude for superior storytelling';
  }
  
  // Research & latest info → Perplexity (has online search, real-time data)
  else if (analysis.intent === 'research' && perplexity) {
    selectedModel = perplexity;
    modelName = 'Perplexity';
    reasoning = 'Research query with latest info - using Perplexity for real-time search';
  }
  
  // Analytical/reasoning/math → DeepSeek (best for complex reasoning)
  else if (analysis.intent === 'analytical' && deepseek) {
    selectedModel = deepseek;
    modelName = 'DeepSeek';
    reasoning = 'Complex reasoning detected - using DeepSeek for analytical power';
  }
  
  // Coding tasks → GPT-4o (excellent for code generation and debugging)
  else if (analysis.intent === 'coding' && openai) {
    selectedModel = openai;
    modelName = 'GPT-4o';
    reasoning = 'Coding task detected - using GPT-4o for code expertise';
  }
  
  // Long context → Gemini (has large context window)
  else if (analysis.needsLongContext && gemini) {
    selectedModel = gemini;
    modelName = 'Gemini 2.0';
    reasoning = 'Long context detected - using Gemini for extended context handling';
  }
  
  // Priority 2: Task type (from UI tile selection) - acts as fallback hint
  else if ((taskType === 'write' || taskType === 'create') && anthropic) {
    selectedModel = anthropic;
    modelName = 'Claude Sonnet 4';
    reasoning = 'Write/Create task - using Claude for creative excellence';
  }
  else if (taskType === 'learn' && perplexity) {
    selectedModel = perplexity;
    modelName = 'Perplexity';
    reasoning = 'Learning task - using Perplexity for comprehensive research';
  }
  else if (taskType === 'ask' && deepseek) {
    selectedModel = deepseek;
    modelName = 'DeepSeek';
    reasoning = 'Question task - using DeepSeek for deep reasoning';
  }
  
  // Default fallback: GPT-4o (most versatile, great for general queries)
  else {
    selectedModel = openai;
    modelName = 'GPT-4o';
    reasoning = 'General query - using GPT-4o for versatile performance';
  }
  
  // Execute the request with selected model
  if (selectedModel === anthropic) {
    const msg = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-latest',
      max_tokens: 4000,
      system: YONOO_SYSTEM_PROMPT,
      messages: [
        ...messages.map(m => ({ role: m.role, content: m.content })),
        { role: 'user', content: userMessage }
      ]
    });
    
    console.log(`✅ Routed to ${modelName}: ${reasoning}`);
    
    return {
      text: msg.content[0].text,
      tokens: 0,
      model: modelName,
      reasoning: reasoning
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
      { role: 'system', content: YONOO_SYSTEM_PROMPT },
      ...messages,
      { role: 'user', content: userMessage }
    ]
  });
  
  console.log(`✅ Routed to ${modelName}: ${reasoning}`);
  
  // Extract sources from Perplexity responses (they include citations)
  const sources = modelName === 'Perplexity' && completion.citations ? completion.citations : null;
  
  return {
    text: completion.choices[0].message.content,
    tokens: completion.usage?.total_tokens || 0,
    model: modelName,
    reasoning: reasoning,
    sources: sources
  };
}
