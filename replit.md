# Yonoo AI Assistant

## Overview
Yonoo is a web-based AI chat assistant designed to provide specialized help across various task types (General, Write, Learn, Ask, Create, Translate, Plan, Fix, Kids). It features a clean chat interface where users can select a task category and interact with a tailored AI. Built as a single-page application with a Node.js/Express backend, Yonoo integrates with OpenAI's and Anthropic's APIs to deliver intelligent, context-aware responses. The project's vision is to offer a comprehensive AI solution, aiming for a significant market presence by providing a versatile and user-friendly experience. A token-based authentication system has been implemented to secure the subscription model, preventing unauthorized premium access. The project also features a Spotify-style family invite system for shared subscriptions.

## User Preferences

## Recent Changes

**November 25, 2025 - Added Llama (Meta AI) as 7th Frontier Model**
- **Llama 3.3 70B Integration** - Added Meta's Llama via Groq (official Meta partner) with ultra-fast inference (300+ tokens/sec)
- **Intelligent Routing** - Conversational queries route to Llama for fast, friendly responses; included in round-robin for general queries
- **Website-Wide Updates** - Updated all "6 AIs" references to "7 AIs" across:
  - Meta tags (Open Graph, Twitter Cards) on all pages
  - Homepage header badge, footer, and built-with section
  - Pricing page features, FAQ, and model lists (EN/DE/IT translations)
  - Family dashboard welcome message
  - Manifesto page with full Llama statement
- **Manifesto Addition** - Added Llama's manifesto: "Aggregation is not a compromise; it is a catalyst"
- **MODEL_LABELS** - Added "Llama 3.3 · Meta" for attribution badges
- **Provider Status** - Startup now shows all 7 providers with status indicators
- **Free Tier** - Llama excluded from free tier (uses GPT-4o Mini only)

**November 25, 2025 - PRODUCTION-READY: Fixed Critical Chat Failures & Conversation Memory (ARCHITECT-APPROVED)**
- **CRITICAL BUG #1: Anthropic API Error Handling** - Anthropic API calls were NOT wrapped in try-catch, causing complete chat failures when API key was invalid (401 errors). Now properly wrapped with GPT-4o fallback, matching behavior of other AI providers.
- **CRITICAL BUG #2: Landing Page Memory Loss** - Landing page (index.html) was NOT sending conversationHistory to backend, causing AI to lose context between messages. Fixed by adding conversationHistory parameter to chat API calls.
- **Error Recovery** - When Anthropic/Claude is unavailable, system now gracefully falls back to GPT-4o while logging the issue for monitoring
- **Conversation Context** - All chat interfaces (landing page, app page) now properly maintain conversation history across multi-turn conversations
- **Beta Testing Complete** - Tested subscription verification (Free/Student/One/Pro/Family tiers), intelligent routing, conversation memory, error handling, and fallback mechanisms
- **Known Issue** - Anthropic API key currently invalid (401 errors), but system gracefully handles this with automatic GPT-4o fallback. User needs to refresh Anthropic API key for Claude access.
- **Production Status** - All critical bugs fixed. System is stable and ready for beta testing with real users. Subscription system functional, intelligent routing working, error handling robust.

**November 25, 2025 - Fixed Family Plan Invite Link Display (CRITICAL BUG FIX)**
- **Root Cause** - Frontend was accessing flat data structure but API returned nested `familyGroup` object
- **Invite Link Fix** - Updated family-dashboard.html to properly parse `data.familyGroup.inviteCode` instead of `data.invite_code`
- **URL Format Fix** - Changed invite URL to use correct filename: `/family-join.html?code=...` 
- **Stripe Redirect Fix** - Updated checkout success URL from `/family/dashboard?welcome=true` to `/family-dashboard.html?welcome=1`
- **Welcome Banner** - Added URL parameter detection to show welcome message after first purchase
- **API Structure** - Confirmed backend returns: `{success: true, familyGroup: {inviteCode, members, maxMembers, isAdmin}}`
- **Testing Required** - Complete end-to-end flow: Purchase Family plan → See welcome banner → Copy invite link → Share with family member → Member joins successfully

**November 24, 2025 - Enhanced Model Attribution with Provider Labels**
- **MODEL_LABELS Mapping** - Added display labels showing "Model Name · Provider" format (e.g., "GPT-4o · OpenAI", "Claude Sonnet 4 · Anthropic")
- **modelId & provider Fields** - Backend now returns modelId and provider for all AI responses for better tracking
- **Enhanced Attribution Badges** - "Powered by" badges now show provider name alongside model (e.g., "Powered by GPT-4o · OpenAI")
- **Analytics Ready** - Full modelId/provider tracking enables better usage analytics and cost attribution

**November 24, 2025 - Social Media Meta Tags for Link Previews**
- **Open Graph Tags** - Added Facebook/LinkedIn social preview tags to all main pages (index.html, app.html, pricing.html)
- **Twitter Cards** - Added Twitter-specific meta tags for rich link previews with @yonoo_ai handle
- **Social Preview Image** - Using yonoo-social-preview.png (circular badge with logo + .ai + tagline)
- **SEO Enhancement** - All shared links now display branded title, description ("6 AIs. 1 Human. Zero bullshit."), and image

**November 24, 2025 - UX Improvements: Branded Placeholder & "thinking..." Indicator**
- **Landing Page Placeholder** - Changed from "Ask Yonoo anything..." to "Ask, and Yonoo it..." to create brand verb and encourage engagement
- **Chat Loading Indicator** - Replaced animated dots with simple "thinking..." text for cleaner, more transparent AI processing state
- **Pricing Page Language** - Restored auto-detect language feature (German/English/Italian based on browser settings)

**November 24, 2025 - Intelligent AI Routing System Across All 6 Frontier Models (ARCHITECT-APPROVED)**
- **Balanced AI Distribution** - Fixed routing to distribute queries across all 6 AI models instead of only GPT-4o Mini
- **Content-Based Intelligent Routing** - Analyzes query intent and routes to best AI:
  - Creative writing → Claude Sonnet 4 (superior storytelling)
  - Research/latest info → Perplexity (real-time search capabilities)
  - Analytical/reasoning → DeepSeek (complex reasoning power)
  - Coding tasks → GPT-4o (code expertise)
  - Long context → Gemini 2.0 (extended context window)
  - Translation → Grok (multilingual processing)
- **Task-Type Routing** - All 9 UI tiles influence AI selection (Write→Claude, Learn→Perplexity, Ask→DeepSeek, Fix→GPT-4o, Plan→Gemini, Translate→Grok, Kids→Claude, Create→Claude, General→Round-robin)
- **Round-Robin Fallback** - General queries distributed evenly across all available AIs using message hash
- **Demo Mode** - YONOO_DEMO_MODE environment variable enables intelligent routing for testing (includes production safety warnings)
- **Provider Diagnostics** - Startup logging shows availability of all 6 AI providers with status indicators
- **Enhanced Logging** - Routing decisions now log intent, complexity, score, confidence, tier, and selected model for debugging
- **Graceful Degradation** - System handles missing API keys and falls back to available providers

**November 24, 2025 - Complete Trust, Attribution & Source Citation System (ARCHITECT-APPROVED)**
- **AI Attribution Badges** - Every response displays "⚡ Powered by [Model Name]" showing which AI answered (GPT-4o, Claude Sonnet 4, DeepSeek, Perplexity, Gemini 2.0, Grok)
- **Source Citations** - Perplexity research responses now display clickable source links in a dedicated "Sources" section
- **Message Action Buttons** - All assistant messages now have Copy, Thumbs Up/Down, Regenerate, and Share buttons
- **Trust & Safety Page** - Comprehensive compliance page at `/static/trust.html` with:
  - Clear disclaimers that "Yonoo AI can make mistakes"
  - No liability for errors or consequences
  - Prohibited uses and responsible AI practices
  - Understanding AI limitations (hallucinations, bias, reasoning errors)
  - Data privacy and security information
  - Based on best practices from OpenAI, Anthropic, and Google
- **Bug Fixes** - Fixed chat system to work without GPT/Claude selector buttons (removed unused code)
- **Navigation Updates** - Added "Trust & Safety" link to all pages (index.html, app.html)

**November 24, 2025 - AI Attribution System with "Powered by" Badges (COMPLETE)**
- **Removed non-functional GPT/Claude selector buttons** - They were visual-only elements with no functionality
- **Added "Powered by [AI Name]" badges** - Each AI response now shows which model answered
- **Transparent AI routing** - Users can see which AI (GPT-4o, Claude Sonnet 4, DeepSeek, Perplexity, Gemini, Grok) provided their answer
- **Backend enhancement** - server-unified.js now passes model name from ai-router.js to frontend
- **Frontend display** - Lightning bolt icon with neon mint badge appears below each assistant message
- **Trust building** - Shows users that intelligent routing is real and working
- **All 6 AIs get credit** - Each frontier model gets attribution when they provide the best answer
- **Chat history support** - Model names are saved with messages and displayed when loading past conversations
Preferred communication style: Simple, everyday language.

## System Architecture

### UI/UX Decisions
Yonoo features a modern and professional design with a clean chat interface, inspired by Google Material Design aesthetics. Key elements include:
- **Branding:** Official Yonoo Corporate Identity guidelines with a specific brand palette (yonoo-black, yonoo-midnight, yonoo-mint, yonoo-violet, yonoo-mist, yonoo-dark-grey). The logo displays "Yonoo" with glowing "OO" eyes.
- **Typography:** Uses a system font stack (-apple-system, BlinkMacSystemFont, Segoe UI, Roboto) for performance.
- **Layout:** Compact horizontal dashboard with 9 task tiles, each having a unique active color and a neon mint hover glow. Icons are prominent with circular backgrounds.
- **Responsiveness:** Optimized for mobile, tablet, and desktop.
- **Chat Interface:** Collapsible sidebar for chat history, "New Chat" button, search functionality, and message action buttons (Copy, Regenerate, Thumbs Up/Down, Share). Chat messages use an outline style (Neon Mint for user, Soft Violet for assistant).
- **Animations & Effects:** Glassmorphism effects, shimmer effects, hover transitions, and cubic-bezier transitions.

### Technical Implementations
- **Frontend:** Single-Page Application (SPA) built with pure vanilla JavaScript, focusing on direct DOM manipulation and an event-driven architecture.
- **Backend:** Express.js server providing a lightweight HTTP server, static file serving, and a single chat endpoint (`POST /yonoo/chat`). Token-based authentication is implemented for user verification.
- **AI Integration:** Multi-provider architecture integrating both OpenAI and Anthropic AI services. An intelligent routing system (`getAIConfig()`) maps task types and query intent to optimal AI models (e.g., Claude Sonnet 4 for creative writing, Perplexity for research, DeepSeek for analytical tasks, GPT-4o for coding/general, Gemini 2.0 for long context). An intelligent fallback system uses OpenAI if Anthropic keys are unavailable. Free tier users are routed to GPT-4o-mini for cost efficiency.
- **Authentication:** Token-based authentication using UUID tokens per user for securing premium access. Includes email-based login flow with automatic user registration.
- **Subscription Management:** Full 4-tier pricing system (Free, Student, One, Family) integrated with Stripe for payment processing, checkout sessions, webhook handling, and subscription management. Features include a Spotify-style family invite system, usage limit enforcement, and automated tier upgrades/downgrades.
- **Chat History:** LocalStorage persistence for chat history, organized by task type, with auto-generated titles.
- **Analytics:** Frontend email capture modal stores userId in localStorage, and an `x-user-id` header is sent with all chat requests for backend analytics tracking. A live analytics dashboard is available for real-time monitoring.
- **Waitlist System:** A complete waitlist system at `/waitlist` with PostgreSQL integration for email capture, duplicate checking, and real-time signup counters.

### System Design Choices
- **Module System:** ES Modules (`type: "module"`) for modern JavaScript syntax.
- **API Design:** Single endpoint architecture (`POST /yonoo/chat`) for all chat interactions, simplifying routing.
- **State Management:** Client-side state managed via global variables and CSS classes; server-side is stateless.
- **Error Handling:** Robust error handling with try-catch blocks, loading states, and button state management.

## External Dependencies

### Third-Party Services
- **OpenAI API:** For GPT-4o, GPT-4o-mini models.
- **Anthropic API:** For Claude 4 models (Opus, Sonnet, Haiku).
- **Stripe:** For payment processing, subscription management, and webhooks.
- **Perplexity AI:** For research/latest information queries.
- **DeepSeek AI:** For analytical/reasoning tasks.
- **Gemini AI:** For long context window handling.
- **PostgreSQL:** Used for the waitlist signup system and family group management.

### NPM Packages
- `express`: Web server framework.
- `body-parser`: Request body parsing middleware.
- `openai`: OpenAI API client.
- `@anthropic-ai/sdk`: Anthropic Claude API client.
- `cors`: Cross-origin resource sharing.

### Environment Configuration
- `OPENAI_API_KEY`: Required for OpenAI API authentication.
- `ANTHROPIC_API_KEY`: Optional, enables Anthropic Claude models.
- `STRIPE_SECRET_KEY`: Stripe API secret key.
- `STRIPE_WEBHOOK_SECRET`: Stripe webhook signing secret.
- `DATABASE_URL`: Connection string for PostgreSQL.