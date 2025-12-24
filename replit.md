# Yonoo AI Assistant

## Overview
Yonoo is a web-based AI chat assistant offering specialized help across various task types (General, Write, Learn, Ask, Create, Translate, Plan, Fix, Kids). It features a clean chat interface allowing users to select a task category and interact with a tailored AI. Built as a single-page application with a Node.js/Express backend, Yonoo integrates with multiple frontier AI models (OpenAI, Anthropic, Perplexity, DeepSeek, Gemini, Groq, Llama) to deliver intelligent, context-aware responses. The project's vision is to provide a comprehensive, versatile, and user-friendly AI solution, aiming for significant market presence. It includes a token-based authentication system, a subscription model with a Spotify-style family invite system, and a marketing approach offering 20 free chats/day before requiring signup.

## Recent Changes (December 2025)
- **ONBOARDING TUTORIAL (Dec 24)**: New first-time user tutorial with 5 slides explaining: (1) Welcome, (2) + button for special modes (images, research, upload, web search), (3) Chat history sidebar, (4) Task buttons at top, (5) Ready to go! Shows only on first visit (stored in localStorage: yonoo_onboarding_seen).
- **TEXT SELECTION FEATURE (Dec 24)**: Highlight any text in an AI answer to see "Ask AI" popup. Click to add quoted text to input box (appends to existing text, doesn't overwrite). User can then add their own context before sending.
- **LIGHT THEME GREEN CONSISTENCY (Dec 24)**: All light mode greens now use #16A34A to match the logo eye color. Updated --neon-mint and --neon-lime variables in app.html and index.html.
- **LIGHT THEME DEFAULT (Dec 24)**: Light mode is now the default across ALL pages (app, pricing, pitch, investor, cofounder, manifesto, sitemap, waitlist, auth). Dark mode remains available via toggle. Fixed white-on-white text issues in pricing cards by using proper dark text colors (#111827 primary, #4B5563 secondary). Theme uses professional palette: --bg: #F5F7FA, --bg-card: #FFFFFF, --text: #111827, --neon-lime: #16A34A, --neon-cyan: #0EA5E9.
- **CLOUD STORAGE / MY FILES (Dec 23)**: Universal File Library - upload files once, use with ALL 7 AIs across every conversation. No re-uploading! Features: drag-drop upload, file management modal, storage usage tracking, tier-based limits (Free: 100MB, Student: 1GB, Pro: 10GB, Business: 50GB, Enterprise: Unlimited). Uses Replit Object Storage with presigned URLs. Database tables: stored_files, conversation_files. New pitch slide (09/18) highlights this as killer feature no single AI offers.
- **QR CODE SHARING (Dec 23)**: Added share button (cyan QR icon) in header. Click to show scannable QR code for yonoo.ai - perfect for presentations, WhatsApp sharing, or showing on screen. Includes "Copy Link" and native Share buttons.
- **SETTINGS PAGE FULLY FUNCTIONAL (Dec 23)**: All buttons now work - Edit Profile (with name saving), Notifications modal, Preferences modal (with dark mode toggle), Two-Factor Authentication (fixed session handling), Import Chat History. Added profile update API endpoint.
- **PITCH DECK ENHANCED (Dec 23)**: Added 4 new slides (now 18 total): (1) USP headline with 7 AI badges, (2) Unified chat history with import feature, (3) AI token cost trends chart showing 95% price drop since 2022, (4) Business model profitability showing 70-98% gross margins. Theme toggle (sun/moon) added to pitch.html with localStorage persistence.
- **TWO-FACTOR AUTHENTICATION (Dec 22)**: Optional 2FA using TOTP (Google Authenticator, Authy). Enable via Settings > Security. Includes QR code setup, 10 backup codes, and secure disable flow requiring password. Login flow prompts for 2FA code when enabled. API endpoints: /api/auth/2fa/status, /setup, /enable, /disable, /backup-codes.
- **ALL 7 AIs IN SIDEBAR & IMPORT (Dec 22)**: Sidebar now shows all 7 AI providers (ChatGPT, Claude, Gemini, DeepSeek, Perplexity, Grok, Llama) with collapsible dropdowns - even empty ones display with "Import" link. Import wizard supports all 7 platforms with unique export instructions and deep links. URL parameter routing (?import=provider) auto-opens the correct import journey.
- **DARK/LIGHT THEME TOGGLE (Dec 22)**: Added theme switching with sun/moon icon in the top bar. Uses CSS variables for comprehensive theming across all UI components. Theme preference is saved to localStorage and applied instantly on page load to prevent flash.
- **IMPORT SESSION SECURITY (Dec 22)**: Imported conversations now use browser session tracking (yonoo_import_session cookie) so users only see their own imports. Cleaned 2,224 duplicate imported conversations.
- **FRIENDLY IMPORT WIZARD (Dec 20)**: Completely redesigned chat import with 3-step wizard: (1) Pick your AI, (2) Click deep link to export page with step-by-step guide, (3) Drop your file. Accepts both JSON and ZIP files automatically. Non-technical users can now import easily without knowing what JSON or ZIP means.
- **PROMINENT IMPORT BUTTON (Dec 20)**: Added cyan "Import from ChatGPT, Claude..." button directly in sidebar for easy access. Clicking it opens Settings with import modal auto-displayed.
- **CHAT HISTORY IMPORT (Dec 19)**: Import conversations from ChatGPT, Claude, and Gemini into Yonoo! Go to Settings > Import Chat History, select a platform, and upload your export file. Imported chats appear in the sidebar with source badges and can be viewed (read-only).
- **CUTTING-EDGE AI MODELS (Dec 18)**: Updated to the absolute latest AI models - GPT-5.2 (released Dec 11), Claude 4.5 Sonnet, Gemini 2.5 Flash, DeepSeek V3.2, Perplexity Sonar Pro, Grok 3, Llama 3.3. Yonoo is among the first platforms to offer GPT-5.2!
- **Email/Password Auth System (Dec 17)**: Added complete login/registration system at /auth.html with sessions, bcrypt password hashing, and httpOnly cookies. Endpoints: /api/auth/register, /api/auth/login, /api/auth/logout, /api/auth/me, /api/auth/forgot-password, /api/auth/reset-password
- **DEMOCRATIZED ACCESS MODEL**: All users get ALL frontier AI models (GPT-5.2, Claude 4.5, Perplexity, DeepSeek V3.2, Gemini 2.5, Grok 3, Llama 3.3). The only difference is daily chat limits - like Spotify/Netflix, everyone gets the same quality, you pay for more access.
- **Settings Page (Dec 18)**: ChatGPT-style settings at /settings showing profile, subscription tier, weekly usage with progress bars, and account settings. Shows "Sign in" prompt for non-logged users.
- **New Tier Limits (WEEKLY)**:
  - Free: 50 chats/week, 10 images/week (email wall after limits)
  - Student: 100 chats/week, 20 images/week  
  - One: Unlimited chats, 50 images/week
  - Family: Unlimited chats, 100 images/week
  - Pro: Unlimited chats, 200 images/week
- **Remaining Chats Indicator**: Frontend shows color-coded remaining chats (Cyan=normal, Pink=critical, Lime=unlimited)
- **Dedicated Image Generation**: New `/api/image` endpoint using DALL-E 3
- **Typed Response Contract**: All responses include `type` field ('text', 'image', 'error')
- **Image Message UI**: Image responses render as cards with download/open buttons
- **Enhanced Router**: Coding tasks now route to Claude, expanded keyword detection
- **Message Persistence**: Full metadata including IDs, types, and prompts saved to history
- **3-Accent Color System**: Updated to semantic colors (Lime=action, Cyan=thinking, Violet=brand)
- **Yonoo-style Response Format**: All AI responses now follow structured format
- **Cookie Consent (EU/GDPR)**: Added banner with accept/reject/customize options
- **Legal Pages**: Added Impressum, Terms (AGB), Privacy links in footer
- **Stable Message IDs**: Fixed duplicate message rendering with de-duplication logic
- **Compact Task Tiles**: Redesigned from 3x3 grid to compact horizontal strip with smaller icons
- **Explicit Image Mode**: Image generation requires explicit mode selection via + menu (auto-detection disabled)

## User Preferences
- Preferred communication style: Simple, everyday language
- Preferred language: English (user is Dutch but prefers English)
- Agent confirmation style: Use ✅ checkmarks in messages when tasks are completed

## System Architecture

### UI/UX Decisions
Yonoo employs a **bold dark neon theme** inspired by TikTok + Spotify + command center aesthetics. The design feels alive, playful, and powerful - not neutral or corporate.

**Color Scheme:**
- **Backgrounds**: Deep indigo (#0A0A1A, #0F0E1F) - NOT pure black
- **Accent Colors**: Neon lime (#9BFF5E) primary, with cyan (#30F6FF), violet (#A45CFF), pink (#FF4DED) as secondary
- **Text Colors**: Off-white (#F5F8FF) primary, muted (#A8A8C0) secondary
- **Cards**: Dark elevated (#1A1830, #201E3A) with subtle glow borders
- **Typography**: Space Grotesk for headings, Inter for body

**Animated "Yonoo Eyes" Component:**
The eyes are a living UI element with multiple states:
- **Idle**: Blinking sequence with neon glow
- **Thinking**: Oscillating/scanning animation
- **Switching**: Color shift pulse (lime → cyan)
- **Loading**: Gentle opacity pulse
- **Success**: Bright flash expansion
- **Error**: Violet flash warning

Reduced motion fallbacks included for accessibility.

The layout includes a compact horizontal dashboard with 9 task tiles, each with neon hover effects. The chat interface has a collapsible sidebar for history, a "New Chat" button, search, and message action buttons. The UI is responsive across mobile, tablet, and desktop.

**Pitch & Manifesto pages use horizontal swipe navigation** - slide-by-slide presentation with navigation dots, arrow buttons, and keyboard support (arrow keys). Deep dark slides with neon accent highlights.

### ChatGPT-Style Composer Feature
The chat input features a "+" button that opens a composer menu with 11 specialized modes:
- **default**: Auto-routes to best AI based on query intent
- **upload**: Multimodal content analysis (routes to Gemini)
- **image**: Image generation with DALL-E (routes to OpenAI)
- **deep_research**: In-depth research with sources (routes to Perplexity)
- **shopping**: Product comparison research (routes to Perplexity)
- **agent**: Multi-step task planning (routes to Claude)
- **study**: Educational explanations (routes to Claude)
- **web_search**: Real-time web information (routes to Perplexity)
- **canvas**: Collaborative editing (routes to Claude)
- **reasoning**: Complex analytical problems (routes to GPT-5.2 Pro)
- **math**: Fast STEM/math solving (routes to GPT-5.2 Instant)

Each mode changes: routing priority, system prompts (COMPOSER_MODE_PROMPTS in ai-router.js), and response attribution.

### Attribution System
Every AI response displays:
- Model/provider badge (e.g., "GPT-5.2 via OpenAI")
- Active composer mode used
- One-line routing reasoning explaining why this model was chosen

### Diagnostics System
Admin endpoints for monitoring and testing:
- `GET /api/diagnostics`: Provider status, composer mode config, and test queries
- `POST /api/diagnostics/ping`: Live ping test for individual providers

### Technical Implementations
The frontend is a Single-Page Application built with vanilla JavaScript, using direct DOM manipulation and an event-driven architecture. The backend uses Express.js, providing an HTTP server, static file serving, and a single `POST /yonoo/chat` endpoint. AI integration leverages a multi-provider architecture with an intelligent routing system (`routeAI()`) that maps task types and query intent to the optimal AI model among 7 frontier models (OpenAI, Anthropic, Perplexity, DeepSeek, Gemini, Groq, Llama). **DEMOCRATIZED ACCESS**: ALL tiers (including free) get access to all 7 AI models - the only restriction is daily chat count. Token-based authentication secures access, integrated with Stripe for a 5-tier subscription management system (Free, Student, One, Family, Pro), including webhooks and a family invite system. Chat history is persisted in LocalStorage, organized by task type. Analytics capture user IDs and send them with chat requests for backend tracking. A waitlist system with PostgreSQL integration is also in place.

### System Design Choices
The project utilizes ES Modules for modern JavaScript. It employs a single-endpoint API design for all chat interactions, simplifying routing. Client-side state is managed via global variables and CSS classes, while the server-side remains stateless. Robust error handling includes try-catch blocks, loading states, and button state management.

## External Dependencies

### Third-Party Services
- **OpenAI API:** For GPT-5.2 (released Dec 11, 2025), GPT-5.2 Pro, GPT-5.2 Instant models and DALL-E image generation.
- **Anthropic API:** For Claude 4.5 Sonnet model.
- **Perplexity AI:** For Sonar Pro with real-time web search and citations.
- **DeepSeek AI:** For DeepSeek V3.2 analytical and reasoning tasks.
- **Gemini AI:** For Gemini 2.5 Flash with 1M context window and multimodal.
- **xAI:** For Grok 3 integration.
- **Groq:** For Llama 3.3 70B integration and ultra-fast inference.
- **Stripe:** For payment processing, subscription management, and webhooks.
- **PostgreSQL:** Used for the waitlist system and family group management.

### Model Update Guide
See `docs/AI_MODEL_UPDATE_GUIDE.md` for instructions on updating to new AI model versions.

### NPM Packages
- `express`: Web server framework.
- `body-parser`: Request body parsing middleware.
- `openai`: OpenAI API client.
- `@anthropic-ai/sdk`: Anthropic Claude API client.
- `cors`: Cross-origin resource sharing.

### Environment Configuration
- `OPENAI_API_KEY`
- `ANTHROPIC_API_KEY`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `DATABASE_URL`