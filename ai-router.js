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

// Llama via Groq - Meta's official API partner with ultra-fast inference
const llama = process.env.GROQ_API_KEY
  ? new OpenAI({ 
      apiKey: process.env.GROQ_API_KEY,
      baseURL: 'https://api.groq.com/openai/v1'
    })
  : null;

// Provider availability diagnostics
const PROVIDER_STATUS = {
  openai: !!process.env.OPENAI_API_KEY,
  anthropic: !!process.env.ANTHROPIC_API_KEY,
  gemini: !!process.env.GOOGLE_API_KEY,
  deepseek: !!process.env.DEEPSEEK_API_KEY,
  grok: !!process.env.XAI_API_KEY,
  perplexity: !!process.env.PERPLEXITY_API_KEY,
  llama: !!process.env.GROQ_API_KEY
};

// Log provider status on startup
console.log('🔌 AI Provider Status:');
console.log(`   OpenAI (GPT-4o): ${PROVIDER_STATUS.openai ? '✅' : '❌'}`);
console.log(`   Anthropic (Claude): ${PROVIDER_STATUS.anthropic ? '✅' : '❌'}`);
console.log(`   Google (Gemini): ${PROVIDER_STATUS.gemini ? '✅' : '❌'}`);
console.log(`   DeepSeek: ${PROVIDER_STATUS.deepseek ? '✅' : '❌'}`);
console.log(`   xAI (Grok): ${PROVIDER_STATUS.grok ? '✅' : '❌'}`);
console.log(`   Perplexity: ${PROVIDER_STATUS.perplexity ? '✅' : '❌'}`);
console.log(`   Meta (Llama): ${PROVIDER_STATUS.llama ? '✅' : '❌'}`);

// Security warning for demo mode in production
if (process.env.YONOO_DEMO_MODE === 'true') {
  console.warn('⚠️  WARNING: DEMO MODE ENABLED - Free tier has access to all premium models!');
  console.warn('⚠️  This should ONLY be enabled in development/testing. Disable for production.');
}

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
 * Detect explicit quick action prefix from UI
 * Returns forced routing if prefix detected, null otherwise
 */
function detectQuickActionPrefix(message) {
  const prefixMap = {
    '[Deep Research]': { intent: 'research', forceProvider: 'perplexity' },
    '[Web Search]': { intent: 'research', forceProvider: 'perplexity' },
    '[Analyze]': { intent: 'analytical', forceProvider: 'deepseek' },
    '[Code]': { intent: 'coding', forceProvider: 'claude' },
    '[Creative]': { intent: 'creative', forceProvider: 'claude' },
    '[Fast]': { intent: 'conversational', forceProvider: 'llama' }
  };
  
  for (const [prefix, routing] of Object.entries(prefixMap)) {
    if (message.startsWith(prefix)) {
      console.log(`🎯 Quick Action prefix detected: ${prefix} → forcing ${routing.forceProvider}`);
      return routing;
    }
  }
  return null;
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
- If asked which AI models you use, respond: "Yonoo uses a combination of frontier AI models including GPT-4o, Claude, DeepSeek, Perplexity, Gemini, Grok, and Llama. I intelligently route your questions to the best model for each task."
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

FOLLOW-UP QUESTIONS:
At the end of EVERY response, include exactly 3 follow-up questions the user might want to ask next.
Format them on separate lines at the very end, each starting with "→ " (arrow and space).
Make them specific to your answer and genuinely useful for deeper exploration.
Example format:
→ How does this compare to alternatives?
→ Can you explain this part in more detail?
→ What are the practical applications?

Be helpful, friendly, and concise. Always respond as Yonoo AI.`;

/**
 * Intelligent Model Router - Combines content analysis + task type for optimal selection
 */
export async function routeAI({ tier, taskType, messages, userMessage }) {
  // Demo mode: Enable intelligent routing for testing (set YONOO_DEMO_MODE=true)
  const isDemoMode = process.env.YONOO_DEMO_MODE === 'true';
  
  // FIRST: Check for explicit quick action prefix (overrides everything)
  const quickAction = detectQuickActionPrefix(userMessage);
  
  // For all tiers: if quick action prefix detected, route to that provider
  // This ensures Web Search ALWAYS goes to Perplexity with online search
  if (quickAction) {
    const providerToModel = {
      perplexity: { model: perplexity, name: 'Perplexity', modelId: 'perplexity-sonar-large', provider: 'perplexity' },
      deepseek: { model: deepseek, name: 'DeepSeek', modelId: 'deepseek-chat', provider: 'deepseek' },
      claude: { model: anthropic, name: 'Claude Sonnet 4', modelId: 'anthropic-claude-sonnet-4', provider: 'anthropic' },
      llama: { model: llama, name: 'Llama 3.3', modelId: 'meta-llama-3.3-70b', provider: 'meta' },
      grok: { model: grok, name: 'Grok', modelId: 'xai-grok-3', provider: 'xai' },
      gemini: { model: gemini, name: 'Gemini 2.0', modelId: 'google-gemini-2.0-flash', provider: 'google' }
    };
    
    const target = providerToModel[quickAction.forceProvider];
    
    // Check if target provider is available - if not, fall through to default routing
    if (target && target.model) {
      console.log(`🎯 Quick Action forced route to ${target.name}`);
      
      // Handle Anthropic separately (different API format)
      if (quickAction.forceProvider === 'claude' && anthropic) {
        try {
          const msg = await anthropic.messages.create({
            model: 'claude-sonnet-4-5-20250929',
            max_tokens: 4000,
            system: YONOO_SYSTEM_PROMPT,
            messages: [
              ...messages.map(m => ({ role: m.role, content: m.content })),
              { role: 'user', content: userMessage }
            ]
          });
          return {
            text: msg.content[0].text,
            tokens: 0,
            model: target.name,
            modelId: target.modelId,
            provider: target.provider,
            reasoning: `Quick Action: ${quickAction.intent}`
          };
        } catch (error) {
          console.error(`❌ Claude API error: ${error.message}`);
          console.log(`🔄 Falling back to GPT-4o...`);
          // Fall through to GPT-4o fallback below
        }
      } else if (quickAction.forceProvider === 'grok' && grok) {
        // Grok uses OpenAI-compatible API with chat.completions
        try {
          const completion = await grok.chat.completions.create({
            model: 'grok-3',
            messages: [
              { role: 'system', content: YONOO_SYSTEM_PROMPT },
              ...messages,
              { role: 'user', content: userMessage }
            ]
          });
          return {
            text: completion.choices[0].message.content,
            tokens: completion.usage?.total_tokens || 0,
            model: target.name,
            modelId: target.modelId,
            provider: target.provider,
            reasoning: `Quick Action: ${quickAction.intent}`
          };
        } catch (error) {
          console.error(`❌ Grok API error: ${error.message}`);
          console.log(`🔄 Falling back to GPT-4o...`);
          // Fall through to GPT-4o fallback below
        }
      } else if (quickAction.forceProvider !== 'claude' && quickAction.forceProvider !== 'grok') {
        // OpenAI-compatible API for Perplexity, DeepSeek, Llama, Gemini
        const modelApiMap = {
          perplexity: 'sonar-pro',
          deepseek: 'deepseek-chat',
          llama: 'llama-3.3-70b-versatile',
          gemini: 'gemini-2.0-flash-exp'
        };
        
        try {
          const completion = await target.model.chat.completions.create({
            model: modelApiMap[quickAction.forceProvider],
            messages: [
              { role: 'system', content: YONOO_SYSTEM_PROMPT },
              ...messages,
              { role: 'user', content: userMessage }
            ]
          });
          
          const sources = quickAction.forceProvider === 'perplexity' && completion.citations ? completion.citations : null;
          
          return {
            text: completion.choices[0].message.content,
            tokens: completion.usage?.total_tokens || 0,
            model: target.name,
            modelId: target.modelId,
            provider: target.provider,
            reasoning: `Quick Action: ${quickAction.intent}`,
            sources: sources
          };
        } catch (error) {
          console.error(`❌ ${target.name} API error: ${error.message}`);
          console.log(`🔄 Falling back to GPT-4o...`);
          // Fall through to GPT-4o fallback below
        }
      }
      
      // Explicit fallback to GPT-4o for failed quick action routes
      if (quickAction) {
        console.log(`🔄 Quick action fallback: using GPT-4o`);
        const completion = await openai.chat.completions.create({
          model: 'gpt-4o',
          messages: [
            { role: 'system', content: YONOO_SYSTEM_PROMPT },
            ...messages,
            { role: 'user', content: userMessage }
          ]
        });
        return {
          text: completion.choices[0].message.content,
          tokens: completion.usage?.total_tokens || 0,
          model: 'GPT-4o',
          modelId: 'openai-gpt-4o',
          provider: 'openai',
          reasoning: `Quick Action fallback to GPT-4o`
        };
      }
    } else {
      // Provider not available - log and continue to default routing
      console.log(`⚠️ Quick action provider ${quickAction.forceProvider} not available, using default routing`);
    }
  }
  
  // Free tier uses GPT-4o-mini UNLESS demo mode is enabled
  if (tier === 'free' && !isDemoMode) {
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
      modelId: 'openai-gpt-4o-mini',
      provider: 'openai',
      reasoning: 'Free tier - optimized for speed and cost'
    };
  }
  
  if (isDemoMode && tier === 'free') {
    console.log('🎭 DEMO MODE: Enabling intelligent routing for free tier');
  }
  
  // INTELLIGENT ROUTING for paid tiers - analyze the actual message content!
  const analysis = analyzeQueryIntent(userMessage);
  
  let selectedModel = null;
  let modelName = '';
  let reasoning = '';
  
  console.log(`🧠 Intelligent routing: Intent=${analysis.intent}, Complexity=${analysis.complexity}, Task=${taskType}, Tier=${tier}`);
  console.log(`📊 Content analysis: Score=${analysis.score}, Confidence=${analysis.confidence}, Length=${analysis.length}`);
  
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
  
  // Translation → Grok (multilingual capabilities)
  else if (analysis.intent === 'translation' && grok) {
    selectedModel = grok;
    modelName = 'Grok';
    reasoning = 'Translation detected - using Grok for multilingual processing';
  }
  
  // Conversational/Quick → Llama (ultra-fast, efficient for casual chat)
  else if (analysis.intent === 'conversational' && llama) {
    selectedModel = llama;
    modelName = 'Llama 3.3';
    reasoning = 'Conversational query - using Llama for fast, friendly responses';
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
  else if (taskType === 'fix' && openai) {
    selectedModel = openai;
    modelName = 'GPT-4o';
    reasoning = 'Fix task - using GPT-4o for debugging and problem-solving';
  }
  else if (taskType === 'plan' && gemini) {
    selectedModel = gemini;
    modelName = 'Gemini 2.0';
    reasoning = 'Planning task - using Gemini for strategic thinking';
  }
  else if (taskType === 'translate' && grok) {
    selectedModel = grok;
    modelName = 'Grok';
    reasoning = 'Translation task - using Grok for language processing';
  }
  else if (taskType === 'kids' && anthropic) {
    selectedModel = anthropic;
    modelName = 'Claude Sonnet 4';
    reasoning = 'Kids content - using Claude for safe, engaging responses';
  }
  
  // Priority 3: Fallback with round-robin distribution
  // This ensures all AIs get used even for generic queries
  else {
    const availableModels = [];
    
    if (anthropic) availableModels.push({ model: anthropic, name: 'Claude Sonnet 4', reason: 'Creative and nuanced responses' });
    if (perplexity) availableModels.push({ model: perplexity, name: 'Perplexity', reason: 'Research capabilities' });
    if (deepseek) availableModels.push({ model: deepseek, name: 'DeepSeek', reason: 'Analytical reasoning' });
    if (gemini) availableModels.push({ model: gemini, name: 'Gemini 2.0', reason: 'Long context handling' });
    if (grok) availableModels.push({ model: grok, name: 'Grok', reason: 'Conversational and witty' });
    if (llama) availableModels.push({ model: llama, name: 'Llama 3.3', reason: 'Ultra-fast open-source AI' });
    availableModels.push({ model: openai, name: 'GPT-4o', reason: 'Versatile general performance' });
    
    // Use a simple hash of the message to distribute queries
    const messageHash = userMessage.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const selectedIndex = messageHash % availableModels.length;
    const selected = availableModels[selectedIndex];
    
    selectedModel = selected.model;
    modelName = selected.name;
    reasoning = `General query - balanced routing to ${selected.name} (${selected.reason})`;
  }
  
  // Execute the request with selected model
  if (selectedModel === anthropic) {
    try {
      const msg = await anthropic.messages.create({
        model: 'claude-sonnet-4-5-20250929',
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
        modelId: 'anthropic-claude-sonnet-4',
        provider: 'anthropic',
        reasoning: reasoning
      };
    } catch (error) {
      console.error(`❌ Anthropic API error: ${error.status} - ${error.message}`);
      console.log(`🔄 Falling back to GPT-4o...`);
      
      // Fallback to GPT-4o if Anthropic fails
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: YONOO_SYSTEM_PROMPT },
          ...messages,
          { role: 'user', content: userMessage }
        ]
      });
      
      console.log(`✅ Fallback successful: using GPT-4o instead of Claude`);
      
      return {
        text: completion.choices[0].message.content,
        tokens: completion.usage?.total_tokens || 0,
        model: 'GPT-4o',
        modelId: 'openai-gpt-4o',
        provider: 'openai',
        reasoning: `Fallback to GPT-4o (Anthropic unavailable)`
      };
    }
  }
  
  // All other models use OpenAI-compatible API
  const modelMap = {
    'GPT-4o': 'gpt-4o',
    'Gemini 2.0': 'gemini-2.0-flash-exp',
    'DeepSeek': 'deepseek-chat',
    'Perplexity': 'sonar-pro',  // Updated: new Perplexity Sonar Pro model
    'Grok': 'grok-3',
    'Llama 3.3': 'llama-3.3-70b-versatile'
  };
  
  // Model ID and provider mapping
  const modelIdMap = {
    'GPT-4o': 'openai-gpt-4o',
    'Gemini 2.0': 'google-gemini-2.0-flash',
    'DeepSeek': 'deepseek-chat',
    'Perplexity': 'perplexity-sonar-large',
    'Grok': 'xai-grok-3',
    'Llama 3.3': 'meta-llama-3.3-70b'
  };
  
  const providerMap = {
    'GPT-4o': 'openai',
    'Gemini 2.0': 'google',
    'DeepSeek': 'deepseek',
    'Perplexity': 'perplexity',
    'Grok': 'xai',
    'Llama 3.3': 'meta'
  };
  
  let completion;
  try {
    completion = await selectedModel.chat.completions.create({
      model: modelMap[modelName] || 'gpt-4o',
      messages: [
        { role: 'system', content: YONOO_SYSTEM_PROMPT },
        ...messages,
        { role: 'user', content: userMessage }
      ]
    });
    
    console.log(`✅ Routed to ${modelName}: ${reasoning}`);
  } catch (error) {
    console.error(`❌ ${modelName} API error: ${error.status} - ${error.message}`);
    console.log(`🔄 Falling back to GPT-4o...`);
    
    // Fallback to GPT-4o if the selected model fails
    completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        { role: 'system', content: YONOO_SYSTEM_PROMPT },
        ...messages,
        { role: 'user', content: userMessage }
      ]
    });
    
    modelName = 'GPT-4o';
    reasoning = `Fallback to GPT-4o (${modelName} unavailable)`;
    console.log(`✅ Fallback successful: ${reasoning}`);
  }
  
  // Extract sources from Perplexity responses (they include citations)
  const sources = modelName === 'Perplexity' && completion.citations ? completion.citations : null;
  
  return {
    text: completion.choices[0].message.content,
    tokens: completion.usage?.total_tokens || 0,
    model: modelName,
    modelId: modelIdMap[modelName] || 'openai-gpt-4o',
    provider: providerMap[modelName] || 'openai',
    reasoning: reasoning,
    sources: sources
  };
}
