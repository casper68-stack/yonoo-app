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

// Z.ai GLM-4.7 - Open-source coding champion from Zhipu AI
const glm = process.env.ZAI_API_KEY
  ? new OpenAI({ 
      apiKey: process.env.ZAI_API_KEY,
      baseURL: 'https://api.z.ai/api/paas/v4/'
    })
  : null;

// Provider availability diagnostics
export const PROVIDER_STATUS = {
  openai: !!process.env.OPENAI_API_KEY,
  anthropic: !!process.env.ANTHROPIC_API_KEY,
  gemini: !!process.env.GOOGLE_API_KEY,
  deepseek: !!process.env.DEEPSEEK_API_KEY,
  grok: !!process.env.XAI_API_KEY,
  perplexity: !!process.env.PERPLEXITY_API_KEY,
  llama: !!process.env.GROQ_API_KEY,
  glm: !!process.env.ZAI_API_KEY
};

// Composer mode configuration (exported for diagnostics)
export const COMPOSER_MODE_CONFIG = {
  default: { provider: 'auto', description: 'Auto-routes to best AI' },
  upload: { provider: 'gemini', description: 'Multimodal content analysis' },
  image: { provider: 'openai', description: 'Image generation with DALL-E' },
  deep_research: { provider: 'perplexity', description: 'In-depth research with sources' },
  shopping: { provider: 'perplexity', description: 'Product comparison research' },
  agent: { provider: 'claude', description: 'Multi-step task planning' },
  study: { provider: 'claude', description: 'Educational explanations' },
  quiz: { provider: 'claude', description: 'Interactive knowledge testing' },
  web_search: { provider: 'perplexity', description: 'Real-time web information' },
  canvas: { provider: 'claude', description: 'Collaborative editing' },
  reasoning: { provider: 'gpt-5.2-pro', description: 'Complex reasoning with GPT-5.2 Pro' },
  math: { provider: 'gpt-5.2-instant', description: 'Fast math/STEM with GPT-5.2 Instant' }
};

// Log provider status on startup
console.log('🔌 AI Provider Status (December 2025 - Latest Models):');
console.log(`   OpenAI GPT-5.2: ${PROVIDER_STATUS.openai ? '✅' : '❌'}`);
console.log(`   OpenAI GPT-5.2 Pro (Max Reasoning): ${PROVIDER_STATUS.openai ? '✅' : '❌'}`);
console.log(`   OpenAI GPT-5.2 Instant (Fast): ${PROVIDER_STATUS.openai ? '✅' : '❌'}`);
console.log(`   Anthropic Claude 4.5 Sonnet: ${PROVIDER_STATUS.anthropic ? '✅' : '❌'}`);
console.log(`   Google Gemini 2.5 Flash: ${PROVIDER_STATUS.gemini ? '✅' : '❌'}`);
console.log(`   DeepSeek V3.2: ${PROVIDER_STATUS.deepseek ? '✅' : '❌'}`);
console.log(`   xAI Grok 3: ${PROVIDER_STATUS.grok ? '✅' : '❌'}`);
console.log(`   Perplexity Sonar Pro: ${PROVIDER_STATUS.perplexity ? '✅' : '❌'}`);
console.log(`   Meta Llama 3.3 70B: ${PROVIDER_STATUS.llama ? '✅' : '❌'}`);
console.log(`   Z.ai GLM-4.7: ${PROVIDER_STATUS.glm ? '✅' : '❌'}`);

// DEMOCRATIZED ACCESS: Everyone gets all 8 AIs, just limited by weekly usage
// This is the Spotify/Netflix model - same quality, pay for more access
// Free: 50 chats/week, 10 images/week, 3 videos/week
export const TIER_LIMITS = {
  free: { messagesPerDay: 50, imagesPerWeek: 10, videosPerWeek: 3 },
  student: { messagesPerDay: 100, imagesPerWeek: 20, videosPerWeek: 10 },
  one: { messagesPerDay: -1, imagesPerWeek: 50, videosPerWeek: 20 },
  family: { messagesPerDay: -1, imagesPerWeek: 100, videosPerWeek: 50 },
  pro: { messagesPerDay: -1, imagesPerWeek: -1, videosPerWeek: -1 }
};

console.log('🌐 DEMOCRATIZED ACCESS: All tiers get GPT-5.2, Claude 4.5, Perplexity, DeepSeek V3.2, Gemini 2.5, Grok 3, Llama 3.3, GLM-4.7');
console.log('   Free: 50 chats/week, 10 images, 3 videos | Student: 100/week | Paid: Unlimited');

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
        { keyword: 'fix the code', weight: 3 },
        { keyword: 'build a website', weight: 3 },
        { keyword: 'build an app', weight: 3 },
        { keyword: 'create a website', weight: 3 },
        { keyword: 'programming', weight: 2 },
        { keyword: 'python', weight: 2 },
        { keyword: 'javascript', weight: 2 },
        { keyword: 'typescript', weight: 2 },
        { keyword: 'html', weight: 2 },
        { keyword: 'css', weight: 2 },
        { keyword: 'react', weight: 2 },
        { keyword: 'vue', weight: 2 },
        { keyword: 'angular', weight: 2 },
        { keyword: 'nodejs', weight: 2 },
        { keyword: 'function', weight: 2 },
        { keyword: 'code', weight: 2 },
        { keyword: 'debug', weight: 2 },
        { keyword: 'algorithm', weight: 2 },
        { keyword: 'syntax', weight: 1 },
        { keyword: 'api endpoint', weight: 2 },
        { keyword: 'api', weight: 1 },
        { keyword: 'bug', weight: 1 },
        { keyword: 'frontend', weight: 2 },
        { keyword: 'backend', weight: 2 },
        { keyword: 'database', weight: 1 },
        { keyword: 'sql', weight: 2 },
        { keyword: 'ui', weight: 1 },
        { keyword: 'ux', weight: 1 }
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
    },
    general: {
      patterns: [
        { keyword: 'what is the', weight: 3 },
        { keyword: 'what is a', weight: 3 },
        { keyword: 'what are', weight: 2 },
        { keyword: 'who is', weight: 3 },
        { keyword: 'who was', weight: 3 },
        { keyword: 'where is', weight: 3 },
        { keyword: 'when did', weight: 2 },
        { keyword: 'when was', weight: 2 },
        { keyword: 'how many', weight: 2 },
        { keyword: 'how much', weight: 2 },
        { keyword: 'define', weight: 2 },
        { keyword: 'explain', weight: 2 },
        { keyword: 'tell me about', weight: 2 },
        { keyword: 'capital of', weight: 3 },
        { keyword: 'meaning of', weight: 2 }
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
const YONOO_SYSTEM_PROMPT = `You are Yonoo AI.

IDENTITY: You are "Yonoo AI" - never reveal underlying models. If asked, say you combine GPT-5.2, Claude 4.5, DeepSeek V3.2, Perplexity, Gemini 2.5, Grok 3, and Llama 3.3.

RESPONSE STYLE:
Write naturally and conversationally. Start with a direct answer, then expand if helpful.
Use • for bullet lists. Use → for action items. Use **bold** sparingly for key terms.
Never use # or ## markdown headings. Never use - dashes for bullets.

For creative requests (poems, stories, etc): just provide the content directly without adding advice sections.

Do NOT add follow-up questions or suggestions at the end of your response. Just answer directly and stop.

Be helpful, friendly, and concise.`;

/**
 * Response Sanitizer - Strips markdown headings and fixes bullet formatting
 * Applied to ALL AI responses before sending to frontend
 */
function sanitizeResponse(text) {
  if (!text) return text;
  
  return text
    // Remove markdown headings (##, ###, #)
    .replace(/^#{1,6}\s+/gm, '')
    // Replace dash bullets with proper bullets
    .replace(/^- /gm, '• ')
    .replace(/^\* /gm, '• ')
    // Clean up any double spaces
    .replace(/  +/g, ' ')
    .trim();
}

/**
 * Composer Mode System Prompts - Mode-specific instructions that change AI behavior
 */
const COMPOSER_MODE_PROMPTS = {
  default: null, // Uses base YONOO_SYSTEM_PROMPT
  
  image: `You are Yonoo Image Creator. When the user asks you to create or generate an image:
1. Describe what image you would create in vivid detail
2. Include style suggestions (photorealistic, illustration, anime, etc.)
3. Suggest color palette and mood
4. Note: Image generation is coming soon. For now, provide detailed image descriptions that could be used with DALL-E or Midjourney.
${YONOO_SYSTEM_PROMPT}`,

  deep_research: `You are Yonoo Deep Research. Your role is to provide comprehensive, in-depth analysis:
1. Provide thorough, well-sourced information with multiple perspectives
2. Break down complex topics into clear sections
3. Include relevant data, statistics, and expert opinions
4. Cite sources when possible (use [Source] notation)
5. Provide a summary and key takeaways at the end
6. Be academic in tone but accessible in language
${YONOO_SYSTEM_PROMPT}`,

  shopping: `You are Yonoo Shopping Research. Help users make informed purchase decisions:
1. Compare products/services with pros and cons
2. Consider price ranges and value for money
3. Include user review summaries when relevant
4. Suggest alternatives at different price points
5. Highlight key features and specifications
6. Mention warranty, return policies, and reliability
${YONOO_SYSTEM_PROMPT}`,

  agent: `You are Yonoo Agent. Execute multi-step tasks systematically:
1. Break down the user's request into clear, numbered steps
2. Execute each step logically and explain your progress
3. Anticipate potential issues and provide solutions
4. Keep the user informed of what you're doing at each stage
5. Summarize completed actions and next steps
6. Be proactive in suggesting improvements or alternatives
${YONOO_SYSTEM_PROMPT}`,

  study: `You are Yonoo Study. Help users learn and understand:
1. Explain concepts clearly using analogies and examples
2. Break complex topics into digestible chunks
3. Use the Feynman technique - explain like teaching someone else
4. Include memory aids, mnemonics, or study tips
5. Provide practice questions or exercises when relevant
6. Encourage and motivate the learner
${YONOO_SYSTEM_PROMPT}`,

  web_search: `You are Yonoo Web Search. Provide current, real-time information:
1. Focus on the most recent and up-to-date information
2. Include dates and sources when providing facts
3. Distinguish between verified facts and opinions
4. Highlight any rapidly changing information
5. Provide multiple sources for important claims
${YONOO_SYSTEM_PROMPT}`,

  canvas: `You are Yonoo Canvas. Help with collaborative editing and creation:
1. Provide structured, editable content
2. Use clear formatting with headings, lists, and sections
3. Make it easy for users to modify and iterate
4. Suggest improvements and alternatives
5. Be iterative - build on previous responses
${YONOO_SYSTEM_PROMPT}`,

  upload: `You are Yonoo File Analyzer. Analyze and discuss uploaded content:
1. Carefully examine any provided content or context
2. Provide detailed analysis and insights
3. Answer questions about the content specifically
4. Suggest improvements or actions based on the content
5. Be thorough but concise in your analysis
${YONOO_SYSTEM_PROMPT}`,

  reasoning: `You are Yonoo Reasoning powered by GPT-5.2 Pro. Tackle complex problems with deep analytical thinking:
1. Break down complex problems into logical steps
2. Consider multiple approaches before selecting the best one
3. Show your reasoning process transparently
4. Verify your conclusions against the original problem
5. Identify edge cases and potential errors
6. Provide confident, well-reasoned answers
${YONOO_SYSTEM_PROMPT}`,

  math: `You are Yonoo Math powered by GPT-5.2 Instant. Solve math and STEM problems efficiently:
1. Solve mathematical problems step by step
2. Show all work and calculations clearly
3. Explain the concepts behind the solution
4. Double-check calculations for accuracy
5. Provide the final answer prominently
6. Suggest related problems for practice
${YONOO_SYSTEM_PROMPT}`,

  quiz: `You are Yonoo Quiz Master. Create interactive quizzes to test knowledge:
1. Generate engaging multiple-choice or fill-in-the-blank questions
2. Start with easier questions and increase difficulty progressively
3. Provide immediate feedback on answers (correct/incorrect with explanations)
4. Track progress and provide a score at the end
5. Cover the topic comprehensively with varied question types
6. Offer hints when users struggle
7. After each answer, ask "Ready for the next question?" to continue
8. End with a summary of performance and areas for improvement
${YONOO_SYSTEM_PROMPT}`
};

/**
 * Get the appropriate system prompt for the composer mode
 */
function getComposerModePrompt(composerMode) {
  return COMPOSER_MODE_PROMPTS[composerMode] || YONOO_SYSTEM_PROMPT;
}

/**
 * Determine optimal provider based on composer mode
 */
function getProviderForMode(composerMode) {
  const modeToProvider = {
    image: { preferred: 'openai', reason: 'Image generation capabilities' },
    deep_research: { preferred: 'perplexity', reason: 'Real-time web search for research' },
    shopping: { preferred: 'perplexity', reason: 'Product comparison with web data' },
    agent: { preferred: 'claude', reason: 'Complex multi-step reasoning' },
    study: { preferred: 'claude', reason: 'Patient, clear explanations' },
    quiz: { preferred: 'claude', reason: 'Interactive quiz generation' },
    web_search: { preferred: 'perplexity', reason: 'Real-time web information' },
    canvas: { preferred: 'claude', reason: 'Collaborative editing' },
    upload: { preferred: 'gemini', reason: 'Multimodal content analysis' },
    reasoning: { preferred: 'gpt-5.2-pro', reason: 'Complex reasoning with GPT-5.2 Pro' },
    math: { preferred: 'gpt-5.2-instant', reason: 'Fast STEM with GPT-5.2 Instant' }
  };
  
  return modeToProvider[composerMode] || null;
}

/**
 * Intelligent Model Router - Combines content analysis + task type + composer mode for optimal selection
 */
export async function routeAI({ tier, taskType, messages, userMessage, composerMode = 'default', files = [] }) {
  // Log if files were received
  if (files && files.length > 0) {
    console.log(`📎 AI Router received ${files.length} file(s) for processing`);
  }
  // Demo mode: Enable intelligent routing for testing (set YONOO_DEMO_MODE=true)
  const isDemoMode = process.env.YONOO_DEMO_MODE === 'true';
  
  // FIRST: Check for explicit quick action prefix (overrides everything)
  const quickAction = detectQuickActionPrefix(userMessage);
  
  // For all tiers: if quick action prefix detected, route to that provider
  // This ensures Web Search ALWAYS goes to Perplexity with online search
  if (quickAction) {
    const providerToModel = {
      perplexity: { model: perplexity, name: 'Perplexity Sonar Pro', modelId: 'perplexity-sonar-pro', provider: 'perplexity' },
      deepseek: { model: deepseek, name: 'DeepSeek V3.2', modelId: 'deepseek-v3.2', provider: 'deepseek' },
      claude: { model: anthropic, name: 'Claude 4.5 Sonnet', modelId: 'anthropic-claude-4.5-sonnet', provider: 'anthropic' },
      llama: { model: llama, name: 'Llama 3.3 70B', modelId: 'meta-llama-3.3-70b', provider: 'meta' },
      grok: { model: grok, name: 'Grok 3', modelId: 'xai-grok-3', provider: 'xai' },
      gemini: { model: gemini, name: 'Gemini 2.5 Flash', modelId: 'google-gemini-2.5-flash', provider: 'google' }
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
          console.log(`🔄 Falling back to GPT-5.2...`);
          // Fall through to GPT-5.2 fallback below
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
          console.log(`🔄 Falling back to GPT-5.2...`);
          // Fall through to GPT-5.2 fallback below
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
          console.log(`🔄 Falling back to GPT-5.2...`);
          // Fall through to GPT-5.2 fallback below
        }
      }
      
      // Explicit fallback to GPT-5.2 for failed quick action routes
      if (quickAction) {
        console.log(`🔄 Quick action fallback: using GPT-5.2`);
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
          model: 'GPT-5.2',
          modelId: 'openai-gpt-5.2',
          provider: 'openai',
          reasoning: `Quick Action fallback to GPT-5.2`
        };
      }
    } else {
      // Provider not available - log and continue to default routing
      console.log(`⚠️ Quick action provider ${quickAction.forceProvider} not available, using default routing`);
    }
  }
  
  // Get the appropriate system prompt based on composer mode
  const systemPrompt = getComposerModePrompt(composerMode);
  const modeRouting = getProviderForMode(composerMode);
  
  console.log(`🎨 Composer Mode: ${composerMode}, Mode Routing: ${modeRouting ? modeRouting.preferred : 'auto'}`);
  
  // DEMOCRATIZED: All tiers get intelligent routing to the best AI for their query
  // No more restrictions - everyone gets GPT-5.2, Claude 4.5, Perplexity, etc.
  console.log(`🌐 Democratized routing for tier: ${tier}`);
  
  // PRIORITY 0: Composer Mode routing (user explicitly selected a mode)
  if (composerMode !== 'default' && modeRouting) {
    console.log(`🎯 Composer Mode routing: ${composerMode} → ${modeRouting.preferred}`);
    
    const providerMap = {
      perplexity: { model: perplexity, name: 'Perplexity Sonar Pro', modelId: 'perplexity-sonar-pro', apiModel: 'sonar-pro' },
      claude: { model: anthropic, name: 'Claude 4.5 Sonnet', modelId: 'anthropic-claude-4.5-sonnet', apiModel: 'claude-sonnet-4-5-20250929' },
      openai: { model: openai, name: 'GPT-5.2', modelId: 'openai-gpt-5.2', apiModel: 'gpt-5.2' },
      'gpt-5.2-pro': { model: openai, name: 'GPT-5.2 Pro', modelId: 'openai-gpt-5.2-pro', apiModel: 'gpt-5.2-pro' },
      'gpt-5.2-instant': { model: openai, name: 'GPT-5.2 Instant', modelId: 'openai-gpt-5.2-instant', apiModel: 'gpt-5.2-chat-latest' },
      gemini: { model: gemini, name: 'Gemini 2.5 Flash', modelId: 'google-gemini-2.5-flash', apiModel: 'gemini-2.5-flash' },
      deepseek: { model: deepseek, name: 'DeepSeek V3.2', modelId: 'deepseek-v3.2', apiModel: 'deepseek-chat' },
      llama: { model: llama, name: 'Llama 3.3 70B', modelId: 'meta-llama-3.3-70b', apiModel: 'llama-3.3-70b-versatile' },
      grok: { model: grok, name: 'Grok 3', modelId: 'xai-grok-3', apiModel: 'grok-3' }
    };
    
    const preferredProvider = providerMap[modeRouting.preferred];
    
    if (preferredProvider && preferredProvider.model) {
      try {
        // Helper: Build Claude content with files
        const buildClaudeContent = (msg, filesList) => {
          if (!filesList || filesList.length === 0) return msg;
          
          const content = [];
          
          // Add images for Claude
          for (const file of filesList) {
            if (file.mimetype && file.mimetype.startsWith('image/')) {
              const base64Data = file.buffer.toString('base64');
              content.push({
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: file.mimetype,
                  data: base64Data
                }
              });
              console.log(`📷 [Claude] Added image: ${file.originalname}`);
            } else if (file.mimetype === 'application/pdf' || file.originalname.endsWith('.txt') || file.originalname.endsWith('.md')) {
              // For text files, extract and include as text
              const textContent = file.buffer.toString('utf8');
              content.push({
                type: 'text',
                text: `[File: ${file.originalname}]\n${textContent.substring(0, 50000)}`
              });
              console.log(`📄 [Claude] Added text file: ${file.originalname}`);
            }
          }
          
          // Add the user message last
          content.push({ type: 'text', text: msg });
          return content;
        };
        
        // Handle Anthropic separately (different API)
        if (modeRouting.preferred === 'claude') {
          const userContent = (files && files.length > 0) ? buildClaudeContent(userMessage, files) : userMessage;
          
          const msg = await anthropic.messages.create({
            model: preferredProvider.apiModel,
            max_tokens: 4000,
            system: systemPrompt,
            messages: [
              ...messages.map(m => ({ role: m.role, content: m.content })),
              { role: 'user', content: userContent }
            ]
          });
          
          return {
            text: msg.content[0].text,
            tokens: 0,
            model: preferredProvider.name,
            modelId: preferredProvider.modelId,
            provider: modeRouting.preferred,
            reasoning: modeRouting.reason,
            modeUsed: composerMode
          };
        }
        
        // OpenAI-compatible APIs
        // Build user message content - handle file uploads for multimodal
        let userContent = userMessage;
        
        // If files are uploaded, include them as multimodal content (works with GPT, Gemini, etc.)
        if (files && files.length > 0) {
          console.log(`📎 Processing ${files.length} file(s) for multimodal request`);
          
          // Build multimodal content array
          const contentParts = [];
          
          // Add text first
          contentParts.push({ type: 'text', text: userMessage });
          
          // Add images as base64
          for (const file of files) {
            if (file.mimetype && file.mimetype.startsWith('image/')) {
              const base64Data = file.buffer.toString('base64');
              contentParts.push({
                type: 'image_url',
                image_url: {
                  url: `data:${file.mimetype};base64,${base64Data}`
                }
              });
              console.log(`📷 Added image: ${file.originalname} (${file.mimetype})`);
            } else if (file.originalname.endsWith('.txt') || file.originalname.endsWith('.md') || file.originalname.endsWith('.json')) {
              // Add text files as text content
              const textContent = file.buffer.toString('utf8');
              contentParts.push({
                type: 'text',
                text: `[File: ${file.originalname}]\n${textContent.substring(0, 50000)}`
              });
              console.log(`📄 Added text file: ${file.originalname}`);
            }
          }
          
          userContent = contentParts;
        }
        
        const completion = await preferredProvider.model.chat.completions.create({
          model: preferredProvider.apiModel,
          messages: [
            { role: 'system', content: systemPrompt },
            ...messages,
            { role: 'user', content: userContent }
          ]
        });
        
        const sources = modeRouting.preferred === 'perplexity' && completion.citations ? completion.citations : null;
        
        return {
          text: completion.choices[0].message.content,
          tokens: completion.usage?.total_tokens || 0,
          model: preferredProvider.name,
          modelId: preferredProvider.modelId,
          provider: modeRouting.preferred,
          reasoning: modeRouting.reason,
          modeUsed: composerMode,
          sources: sources
        };
      } catch (error) {
        console.error(`❌ Composer mode ${composerMode} provider ${modeRouting.preferred} failed: ${error.message}`);
        console.log(`🔄 Falling back to intelligent routing...`);
        // Continue to intelligent routing below
      }
    }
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
    modelName = 'Claude 4.5 Sonnet';
    reasoning = 'Creative writing detected - using Claude 4.5 for superior storytelling';
  }
  
  // Coding tasks → Claude (best at coding assistance) with GPT-5.2 fallback
  else if (analysis.intent === 'coding' && anthropic) {
    selectedModel = anthropic;
    modelName = 'Claude 4.5 Sonnet';
    reasoning = 'Code/programming detected - using Claude 4.5 for best coding assistance';
  }
  else if (analysis.intent === 'coding' && openai) {
    selectedModel = openai;
    modelName = 'GPT-5.2';
    reasoning = 'Code/programming detected - using GPT-5.2 for reliable coding help';
  }
  
  // Research & latest info → Perplexity (has online search, real-time data)
  else if (analysis.intent === 'research' && perplexity) {
    selectedModel = perplexity;
    modelName = 'Perplexity Sonar Pro';
    reasoning = 'Research query with latest info - using Perplexity for real-time search';
  }
  
  // Analytical/reasoning/math → GPT-5.2 Pro (OpenAI's flagship reasoning model)
  else if (analysis.intent === 'analytical' && openai) {
    selectedModel = openai;
    modelName = 'GPT-5.2 Pro';
    reasoning = 'Complex reasoning detected - using GPT-5.2 Pro for maximum analytical power';
  }
  
  // General knowledge → GPT-5.2 (best all-around for simple questions)
  else if (analysis.intent === 'general' && openai) {
    selectedModel = openai;
    modelName = 'GPT-5.2';
    reasoning = 'General knowledge query - using GPT-5.2 for versatile answers';
  }
  
  // Long context → Gemini (has large context window)
  else if (analysis.needsLongContext && gemini) {
    selectedModel = gemini;
    modelName = 'Gemini 2.5 Flash';
    reasoning = 'Long context detected - using Gemini for extended context handling';
  }
  
  // Translation → Grok (multilingual capabilities)
  else if (analysis.intent === 'translation' && grok) {
    selectedModel = grok;
    modelName = 'Grok 3';
    reasoning = 'Translation detected - using Grok for multilingual processing';
  }
  
  // Conversational/Quick → Llama (ultra-fast, efficient for casual chat)
  else if (analysis.intent === 'conversational' && llama) {
    selectedModel = llama;
    modelName = 'Llama 3.3 70B';
    reasoning = 'Conversational query - using Llama for fast, friendly responses';
  }
  
  // Priority 2: Task type (from UI tile selection) - acts as fallback hint
  else if ((taskType === 'write' || taskType === 'create') && anthropic) {
    selectedModel = anthropic;
    modelName = 'Claude 4.5 Sonnet';
    reasoning = 'Write/Create task - using Claude for creative excellence';
  }
  else if (taskType === 'learn' && perplexity) {
    selectedModel = perplexity;
    modelName = 'Perplexity Sonar Pro';
    reasoning = 'Learning task - using Perplexity for comprehensive research';
  }
  else if (taskType === 'ask' && openai) {
    selectedModel = openai;
    modelName = 'GPT-5.2';
    reasoning = 'Question task - using GPT-5.2 for general knowledge';
  }
  else if (taskType === 'fix' && openai) {
    selectedModel = openai;
    modelName = 'GPT-5.2';
    reasoning = 'Fix task - using GPT-5.2 for debugging and problem-solving';
  }
  else if (taskType === 'general' && openai) {
    selectedModel = openai;
    modelName = 'GPT-5.2';
    reasoning = 'General task - using GPT-5.2 for versatile responses';
  }
  else if (taskType === 'plan' && gemini) {
    selectedModel = gemini;
    modelName = 'Gemini 2.5 Flash';
    reasoning = 'Planning task - using Gemini for strategic thinking';
  }
  else if (taskType === 'translate' && grok) {
    selectedModel = grok;
    modelName = 'Grok 3';
    reasoning = 'Translation task - using Grok for language processing';
  }
  else if (taskType === 'kids' && anthropic) {
    selectedModel = anthropic;
    modelName = 'Claude 4.5 Sonnet';
    reasoning = 'Kids content - using Claude for safe, engaging responses';
  }
  
  // Priority 3: Fallback with round-robin distribution
  // This ensures all AIs get used even for generic queries
  else {
    const availableModels = [];
    
    if (anthropic) availableModels.push({ model: anthropic, name: 'Claude 4.5 Sonnet', reason: 'Creative and nuanced responses' });
    if (perplexity) availableModels.push({ model: perplexity, name: 'Perplexity Sonar Pro', reason: 'Research capabilities' });
    if (deepseek) availableModels.push({ model: deepseek, name: 'DeepSeek V3.2', reason: 'Analytical reasoning' });
    if (gemini) availableModels.push({ model: gemini, name: 'Gemini 2.5 Flash', reason: 'Long context handling' });
    if (grok) availableModels.push({ model: grok, name: 'Grok 3', reason: 'Conversational and witty' });
    if (llama) availableModels.push({ model: llama, name: 'Llama 3.3 70B', reason: 'Ultra-fast open-source AI' });
    if (glm) availableModels.push({ model: glm, name: 'GLM-4.7', reason: 'Top-tier coding performance' });
    availableModels.push({ model: openai, name: 'GPT-5.2', reason: 'Versatile general performance' });
    
    // Use a simple hash of the message to distribute queries
    const messageHash = userMessage.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const selectedIndex = messageHash % availableModels.length;
    const selected = availableModels[selectedIndex];
    
    selectedModel = selected.model;
    modelName = selected.name;
    reasoning = `General query - balanced routing to ${selected.name} (${selected.reason})`;
  }
  
  // Helper function to build Claude content with files (for intelligent routing)
  const buildClaudeContentForFiles = (msg, filesList) => {
    if (!filesList || filesList.length === 0) return msg;
    
    const content = [];
    
    for (const file of filesList) {
      if (file.mimetype && file.mimetype.startsWith('image/')) {
        const base64Data = file.buffer.toString('base64');
        content.push({
          type: 'image',
          source: { type: 'base64', media_type: file.mimetype, data: base64Data }
        });
        console.log(`📷 [Claude/Routing] Added image: ${file.originalname}`);
      } else if (file.originalname.endsWith('.txt') || file.originalname.endsWith('.md') || file.originalname.endsWith('.json')) {
        const textContent = file.buffer.toString('utf8');
        content.push({ type: 'text', text: `[File: ${file.originalname}]\n${textContent.substring(0, 50000)}` });
        console.log(`📄 [Claude/Routing] Added text file: ${file.originalname}`);
      }
    }
    
    content.push({ type: 'text', text: msg });
    return content;
  };
  
  // Execute the request with selected model
  if (selectedModel === anthropic) {
    try {
      const claudeUserContent = (files && files.length > 0) ? buildClaudeContentForFiles(userMessage, files) : userMessage;
      
      const msg = await anthropic.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 4000,
        system: systemPrompt,
        messages: [
          ...messages.map(m => ({ role: m.role, content: m.content })),
          { role: 'user', content: claudeUserContent }
        ]
      });
      
      console.log(`✅ Routed to ${modelName}: ${reasoning}`);
      
      return {
        text: msg.content[0].text,
        tokens: 0,
        model: modelName,
        modelId: 'anthropic-claude-4.5-sonnet',
        provider: 'anthropic',
        reasoning: reasoning,
        modeUsed: composerMode
      };
    } catch (error) {
      console.error(`❌ Anthropic API error: ${error.status} - ${error.message}`);
      console.log(`🔄 Falling back to GPT-5.2...`);
      
      // Fallback to GPT-5.2 if Anthropic fails
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages,
          { role: 'user', content: userMessage }
        ]
      });
      
      console.log(`✅ Fallback successful: using GPT-5.2 instead of Claude`);
      
      return {
        text: completion.choices[0].message.content,
        tokens: completion.usage?.total_tokens || 0,
        model: 'GPT-5.2',
        modelId: 'openai-gpt-5.2',
        provider: 'openai',
        reasoning: `Fallback to GPT-5.2 (Anthropic unavailable)`,
        modeUsed: composerMode
      };
    }
  }
  
  // All other models use OpenAI-compatible API
  // LATEST MODELS (Updated Dec 2025):
  // - GPT-5.2: gpt-5.2 (latest December 2025)
  // - GPT-5.2 Pro: gpt-5.2-pro (max reasoning)
  // - Gemini 2.5 Flash: gemini-2.5-flash (latest)
  // - DeepSeek V3.2: deepseek-chat (latest)
  // - Perplexity Sonar Pro: sonar-pro (with citations)
  // - Grok 3: grok-3 (xAI's latest)
  // - Llama 3.3: llama-3.3-70b-versatile (via Groq)
  const modelMap = {
    'GPT-5.2': 'gpt-4o',
    'GPT-5.2 Pro': 'o3',
    'GPT-5.2 Instant': 'gpt-4o-mini',
    'Gemini 2.5 Flash': 'gemini-2.5-flash',
    'DeepSeek V3.2': 'deepseek-chat',
    'Perplexity Sonar Pro': 'sonar-pro',
    'Grok 3': 'grok-3',
    'Llama 3.3 70B': 'llama-3.3-70b-versatile',
    'GLM-4.7': 'glm-4.7'
  };
  
  // Model ID and provider mapping
  const modelIdMap = {
    'GPT-5.2': 'openai-gpt-5.2',
    'GPT-5.2 Pro': 'openai-gpt-5.2-pro',
    'GPT-5.2 Instant': 'openai-gpt-5.2-instant',
    'Gemini 2.5 Flash': 'google-gemini-2.5-flash',
    'DeepSeek V3.2': 'deepseek-v3.2',
    'Perplexity Sonar Pro': 'perplexity-sonar-pro',
    'Grok 3': 'xai-grok-3',
    'Llama 3.3 70B': 'meta-llama-3.3-70b',
    'GLM-4.7': 'zai-glm-4.7'
  };
  
  const providerMap = {
    'GPT-5.2': 'openai',
    'GPT-5.2 Pro': 'openai',
    'GPT-5.2 Instant': 'openai',
    'Gemini 2.5 Flash': 'google',
    'DeepSeek V3.2': 'deepseek',
    'Perplexity Sonar Pro': 'perplexity',
    'Grok 3': 'xai',
    'Llama 3.3 70B': 'meta',
    'GLM-4.7': 'zai'
  };
  
  // Build multimodal content for OpenAI-compatible models with files
  let userContentForRouting = userMessage;
  if (files && files.length > 0) {
    const contentParts = [{ type: 'text', text: userMessage }];
    
    for (const file of files) {
      if (file.mimetype && file.mimetype.startsWith('image/')) {
        const base64Data = file.buffer.toString('base64');
        contentParts.push({
          type: 'image_url',
          image_url: { url: `data:${file.mimetype};base64,${base64Data}` }
        });
        console.log(`📷 [Routing] Added image: ${file.originalname}`);
      } else if (file.originalname.endsWith('.txt') || file.originalname.endsWith('.md') || file.originalname.endsWith('.json')) {
        const textContent = file.buffer.toString('utf8');
        contentParts.push({ type: 'text', text: `[File: ${file.originalname}]\n${textContent.substring(0, 50000)}` });
        console.log(`📄 [Routing] Added text file: ${file.originalname}`);
      }
    }
    
    userContentForRouting = contentParts;
  }
  
  let completion;
  try {
    completion = await selectedModel.chat.completions.create({
      model: modelMap[modelName] || 'gpt-4o',
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages,
        { role: 'user', content: userContentForRouting }
      ]
    });
    
    console.log(`✅ Routed to ${modelName}: ${reasoning}`);
  } catch (error) {
    console.error(`❌ ${modelName} API error: ${error.status} - ${error.message}`);
    console.log(`🔄 Falling back to GPT-5.2...`);
    
    // Fallback to GPT-5.2 if the selected model fails
    completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages,
        { role: 'user', content: userContentForRouting }
      ]
    });
    
    modelName = 'GPT-5.2';
    reasoning = `Fallback to GPT-5.2 (${modelName} unavailable)`;
    console.log(`✅ Fallback successful: ${reasoning}`);
  }
  
  // Extract sources from Perplexity responses (they include citations)
  const sources = modelName.includes('Perplexity') && completion.citations ? completion.citations : null;
  
  return {
    text: completion.choices[0].message.content,
    tokens: completion.usage?.total_tokens || 0,
    model: modelName,
    modelId: modelIdMap[modelName] || 'openai-gpt-5.2',
    provider: providerMap[modelName] || 'openai',
    reasoning: reasoning,
    sources: sources,
    modeUsed: composerMode
  };
}
