# Yonoo AI Assistant

## Overview
Yonoo is a web-based AI chat assistant offering specialized help across various task types (General, Write, Learn, Ask, Create, Translate, Plan, Fix, Kids). It provides a clean chat interface, allowing users to select a task category and interact with a tailored AI. Built as a single-page application with a Node.js/Express backend, Yonoo integrates with multiple frontier AI models (OpenAI, Anthropic, Perplexity, DeepSeek, Gemini, Groq, Llama) to deliver intelligent, context-aware responses. The project's vision is to provide a comprehensive, versatile, and user-friendly AI solution, aiming for significant market presence, and includes a token-based authentication system, a subscription model with a family invite system, and a marketing approach offering free chats before signup. Key features include SORA video generation, automatic image/video detection, a universal file library for all AIs, QR code sharing, and a comprehensive settings page.

## User Preferences
- Preferred communication style: Simple, everyday language
- Preferred language: English (user is Dutch but prefers English)
- Agent confirmation style: Use ✅ checkmarks in messages when tasks are completed

## System Architecture

### UI/UX Decisions
Yonoo employs a **bold dark neon theme** inspired by TikTok + Spotify + command center aesthetics, using deep indigo backgrounds, neon lime as the primary accent, and cyan, violet, and pink as secondary accents. Typography uses Space Grotesk for headings and Inter for body. The interface includes an animated "Yonoo Eyes" component with various states. The layout features a compact horizontal dashboard with 8 task tiles and a chat interface with a collapsible sidebar. The UI is responsive across devices, and Pitch & Manifesto pages use horizontal swipe navigation.

### Technical Implementations
The frontend is a Single-Page Application using vanilla JavaScript and direct DOM manipulation with an event-driven architecture. The backend uses Express.js for HTTP services, static file serving, and a single `POST /yonoo/chat` endpoint. AI integration uses a multi-provider architecture with an intelligent routing system (`routeAI()`) that maps task types and query intent to the optimal AI model among 8 frontier models (OpenAI ecosystem [ChatGPT+DALL-E+Sora], Claude, Perplexity, Gemini, DeepSeek, Grok, Llama, GLM-4.7). All tiers have access to all 8 AI models, with restrictions on daily chat count. Token-based authentication secures access, integrated with Stripe for a 5-tier subscription management system, including webhooks and a family invite system. Chat history is persisted in LocalStorage. A waitlist system with PostgreSQL integration is in place, and optional two-factor authentication (2FA) using TOTP is implemented.

### Feature Specifications
- **ChatGPT-Style Composer:** A "+" button opens a composer menu with 11 specialized modes (e.g., `upload`, `image`, `deep_research`, `agent`, `reasoning`), each modifying routing priority, system prompts, and response attribution.
- **Attribution System:** Every AI response displays the model/provider badge, active composer mode, and one-line routing reasoning.
- **Diagnostics System:** Admin endpoints (`GET /api/diagnostics`, `POST /api/diagnostics/ping`) are available for monitoring and testing.
- **Image Generation:** Two options are available via the composer menu: DALL-E 3 for artistic images and Nano Banana (Google Gemini) for photorealistic images.
- **Intelligent Routing System:** Yonoo uses intelligent auto-routing based on Composer Mode (highest priority), Quick Action Prefixes (e.g., `[Claude]`), Keyword Detection (e.g., for coding, creative, research), and Task Type Context. It includes a fallback chain to Claude 4.5 then GPT-5.2.
- **Composer Menu Modes:** 12 modes are available, including Default (auto-routing), Add files (Gemini), DALL-E (OpenAI), Nano Banana (Gemini), Create video (Sora), Deep research (Perplexity), Shopping (Perplexity), Agent mode (Claude), Study & learn (Claude), Quizzes (Claude), Web search (Perplexity), and Canvas (Claude).

### System Design Choices
The project utilizes ES Modules and employs a single-endpoint API design for all chat interactions. Client-side state is managed via global variables and CSS classes, with the server-side remaining stateless. Robust error handling, loading states, and button state management are implemented.

## External Dependencies

### Third-Party Services
- **OpenAI API:** For GPT-5.2, GPT-5.2 Pro, GPT-5.2 Instant models, DALL-E 3 image generation, and Sora video generation.
- **Anthropic API:** For Claude 4.5 Sonnet model.
- **Perplexity AI:** For Sonar Pro with real-time web search and citations.
- **DeepSeek AI:** For DeepSeek V3.2.
- **Google Gemini AI:** For Gemini 2.5 Flash text and Nano Banana (Gemini 2.0 Flash Image).
- **xAI:** For Grok 3 integration.
- **Groq:** For Llama 3.3 70B integration.
- **Z.ai/Zhipu:** For GLM-4.7 for coding and programming.
- **Stripe:** For payment processing, subscription management, and webhooks.
- **PostgreSQL:** Used for the waitlist system and family group management.
- **Replit Object Storage:** For the Universal File Library.

## Marketing & Growth

### Influencer Equity Program
6 slots × 2.5% equity each (15% total) for founding influencers. IM8/Beckham model.

**Pages:**
- `/influencers` - Main influencer program landing page
- `/influencers/outreach` - Copy-paste DM/email templates for 12 target influencers
- `/influencers/video-scripts` - Ready-to-shoot scripts for TikTok, Instagram Reels, YouTube Shorts
- `/influencers/equity-terms` - Transparent equity term sheet with vesting schedule, deliverables, FAQs

**Target Influencers (by tier):**
- Tier 1: Matt Wolfe, Rowan Cheung, Matt Vidpro, Kieran Gilmurray (AI educators)
- Tier 2: Santiago, Dan Koe, Tiago Forte (tech philosophy)
- Tier 3: Aman Manazir, Shubham Sharma, Buildspace (student/Gen Z)
- Tier 4: Pieter Levels, Ryan Hoover (design/product)

### Student Ambassador Program
European university focus with referral tracking and real-time WebSocket leaderboards.