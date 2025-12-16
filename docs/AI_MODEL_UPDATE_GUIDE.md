# Yonoo AI Model Update Guide

## Quick Reference: Where to Update Models

When a new AI model version is released, update these files:

### Main File: `ai-router.js`

| Line Location | What to Update |
|---------------|----------------|
| Lines 613-626 | `providerMap` - model names for composer modes |
| Lines 867-876 | `modelMap` - API model IDs |
| Lines 879-888 | `modelIdMap` - internal model identifiers |
| Line 807 | Claude model: `claude-sonnet-4-20250514` |

### Fallback File: `server-unified.js`

| Line Location | What to Update |
|---------------|----------------|
| Lines 367-416 | `getAIConfig()` function - fallback model names |

---

## Current Models (Last Updated: Dec 16, 2025)

| Provider | Display Name | API Model ID | Check for Updates |
|----------|--------------|--------------|-------------------|
| **OpenAI** | o3 | `o3` | [platform.openai.com/docs/models](https://platform.openai.com/docs/models) |
| **OpenAI** | o3-mini | `o3-mini` | Same as above |
| **OpenAI** | GPT-4o | `gpt-4o` | Same as above |
| **Anthropic** | Claude 4 Sonnet | `claude-sonnet-4-20250514` | [docs.anthropic.com](https://docs.anthropic.com/claude/docs/models-overview) |
| **Google** | Gemini 2.0 Flash | `gemini-2.0-flash` | [ai.google.dev/models](https://ai.google.dev/models) |
| **Perplexity** | Sonar Pro | `sonar-pro` | [docs.perplexity.ai](https://docs.perplexity.ai) |
| **xAI** | Grok 3 | `grok-3` | [x.ai/api](https://x.ai/api) |
| **DeepSeek** | DeepSeek V3 | `deepseek-chat` | [platform.deepseek.com](https://platform.deepseek.com) |
| **Groq** | Llama 3.3 70B | `llama-3.3-70b-versatile` | [console.groq.com/docs/models](https://console.groq.com/docs/models) |

---

## How to Update a Model

### Step 1: Check Provider Documentation
Visit the provider's docs (links above) to find the new model ID.

### Step 2: Search and Replace in Code
```bash
# Example: Update GPT-4o to GPT-5 (when released)
# Search for: gpt-4o
# Replace with: gpt-5
```

### Step 3: Update in `ai-router.js`
Find the model in the maps and update the API ID string.

### Step 4: Restart the Server
The new model will be active after restart.

---

## API Keys (No Change Needed for New Models)

Each provider uses ONE API key for ALL their models:

| Provider | Secret Name | Models Covered |
|----------|-------------|----------------|
| OpenAI | `OPENAI_API_KEY` | o3, o3-mini, GPT-4o, DALL-E, etc. |
| Anthropic | `ANTHROPIC_API_KEY` | Claude Sonnet, Opus, Haiku |
| Google | `GOOGLE_API_KEY` | All Gemini models |
| xAI | `XAI_API_KEY` | All Grok models |
| Perplexity | `PERPLEXITY_API_KEY` | All Sonar models |
| DeepSeek | `DEEPSEEK_API_KEY` | All DeepSeek models |
| Groq | `GROQ_API_KEY` | Llama, Mixtral, etc. |

---

## Newsletter/Announcement Sources

Subscribe to stay updated:

- **OpenAI**: [openai.com/blog](https://openai.com/blog) + Twitter @OpenAI
- **Anthropic**: [anthropic.com/news](https://anthropic.com/news)
- **Google AI**: [blog.google/technology/ai](https://blog.google/technology/ai)
- **xAI**: Twitter @xAI
- **Perplexity**: Twitter @perplexity_ai

---

*Last updated: December 16, 2025*
