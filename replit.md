# Yonoo AI Assistant

## Overview
Yonoo is a web-based AI chat assistant offering specialized help across various task types (General, Write, Learn, Ask, Create, Translate, Plan, Fix, Kids). It provides a clean chat interface, allowing users to select a task category and interact with a tailored AI. Built as a single-page application with a Node.js/Express backend, Yonoo integrates with multiple frontier AI models (OpenAI, Anthropic, Perplexity, DeepSeek, Gemini, Groq, Llama) to deliver intelligent, context-aware responses. The project's vision is to provide a comprehensive, versatile, and user-friendly AI solution, aiming for significant market presence, and includes a token-based authentication system, a subscription model with a family invite system, and a marketing approach offering free chats before signup. Key features include SORA video generation, automatic image/video detection, a universal file library for all AIs, QR code sharing, and a comprehensive settings page.

## User Preferences
- Preferred communication style: Simple, everyday language
- Preferred language: English (user is Dutch but prefers English)
- Agent confirmation style: Use ✅ checkmarks in messages when tasks are completed

## System Architecture

### UI/UX Decisions
Yonoo employs a **bold dark neon theme** inspired by TikTok + Spotify + command center aesthetics. The design uses deep indigo backgrounds, neon lime as the primary accent, and cyan, violet, and pink as secondary accents. Text colors are off-white and muted. Cards are dark elevated with subtle glow borders. Typography uses Space Grotesk for headings and Inter for body.

The interface includes an animated "Yonoo Eyes" component with states for idle, thinking, switching, loading, success, and error. The layout features a compact horizontal dashboard with 8 task tiles (General, Write, Learn, Create, Translate, Plan, Fix, Kids), each with neon hover effects. The chat interface has a collapsible sidebar for history, a "New Chat" button, search, and message action buttons. The UI is responsive across mobile, tablet, and desktop. Pitch & Manifesto pages use horizontal swipe navigation with deep dark slides and neon highlights. Light mode is the default across all pages, with a dark mode toggle available.

### ChatGPT-Style Composer Feature
The chat input features a "+" button that opens a composer menu with 11 specialized modes, including `default` (auto-routes), `upload` (multimodal), `image` (DALL-E), `deep_research` (Perplexity), `shopping` (Perplexity), `agent` (Claude), `study` (Claude), `web_search` (Perplexity), `canvas` (Claude), `reasoning` (GPT-5.2 Pro), and `math` (GPT-5.2 Instant). Each mode modifies routing priority, system prompts, and response attribution.

### Attribution System
Every AI response displays the model/provider badge, active composer mode, and one-line routing reasoning.

### Diagnostics System
Admin endpoints are available for monitoring and testing: `GET /api/diagnostics` and `POST /api/diagnostics/ping`.

### Technical Implementations
The frontend is a Single-Page Application using vanilla JavaScript and direct DOM manipulation with an event-driven architecture. The backend uses Express.js for HTTP services, static file serving, and a single `POST /yonoo/chat` endpoint. AI integration uses a multi-provider architecture with an intelligent routing system (`routeAI()`) that maps task types and query intent to the optimal AI model among 10 frontier models. All tiers (including free) have access to all 10 AI models; restrictions are on daily chat count. Token-based authentication secures access, integrated with Stripe for a 5-tier subscription management system (Free, Student, One, Family, Pro), including webhooks and a family invite system. Chat history is persisted in LocalStorage. Analytics capture user IDs for backend tracking. A waitlist system with PostgreSQL integration is in place. Optional two-factor authentication (2FA) using TOTP is implemented.

### System Design Choices
The project utilizes ES Modules. It employs a single-endpoint API design for all chat interactions. Client-side state is managed via global variables and CSS classes, with the server-side remaining stateless. Robust error handling, loading states, and button state management are implemented.

## External Dependencies

### Third-Party Services
- **OpenAI API:** For GPT-5.2, GPT-5.2 Pro, GPT-5.2 Instant models, DALL-E 3 image generation, and Sora video generation.
- **Anthropic API:** For Claude 4.5 Sonnet model.
- **Perplexity AI:** For Sonar Pro with real-time web search and citations.
- **DeepSeek AI:** For DeepSeek V3.2.
- **Google Gemini AI:** For Gemini 2.5 Flash text and **Nano Banana** (Gemini 2.0 Flash Image) for photorealistic image generation.
- **xAI:** For Grok 3 integration.
- **Groq:** For Llama 3.3 70B integration.
- **Stripe:** For payment processing, subscription management, and webhooks.
- **PostgreSQL:** Used for the waitlist system and family group management.
- **Replit Object Storage:** For the Universal File Library.

### Image Generation (December 2025)
Yonoo now offers **two image generation options** via the composer menu:
- **DALL-E 3** (OpenAI): Best for artistic, creative, and stylized images
- **Nano Banana** (Google Gemini): Best for photorealistic images, face consistency, and character continuity

Users can choose their preferred image generator from the + composer menu.

### 10th AI - Z.ai GLM-4.7 (December 2025)
Added **Z.ai GLM-4.7** - a top-tier open-source coding model from Zhipu AI that leads SWE-bench benchmarks:
- Routes automatically for coding/programming tasks
- Uses OpenAI-compatible API at `https://api.z.ai/api/paas/v4/`
- Requires `ZAI_API_KEY` environment variable
- Pricing: ~$0.40/$1.50 per 1M tokens (input/output)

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

## Student Ambassador Program (Updated December 26, 2024)

### Viral Growth System
- **/students** landing page with FOMO-driven signup flow
- Live signup counter with rotating messages
- University selection (Germany, Netherlands, UK, USA, and 15+ countries)
- Referral code generation: NAME-HASH format (e.g., "JOH-A3F2")
- Share buttons for WhatsApp, Telegram, Twitter, Instagram
- University leaderboard showing top campuses
- FOMO bar showing real-time signups

### Guerrilla Marketing Challenge (NEW)
- **"THE CHALLENGE"** section - bold, disruptive messaging to fire up students
- **Mission cards** with point rewards:
  - Share Your Code (+50 pts) - drop referral codes in group chats
  - Post on Social (+100 pts) - Instagram, TikTok, X with @yonoo_ai
  - Campus Takeover (+200 pts) - posters, stickers, QR codes on campus
- **Viral share buttons** - one-click share to WhatsApp, Instagram, TikTok, X/Twitter, Telegram
- **War cry** - "Let's Break the Internet. Together."
- **Messaging tone** - Rebellious, disruptive, Gen-Z friendly ("You're not just a user. You're a rebel.")

### 7 AIs Global Movement (NEW)
- **"A GLOBAL MOVEMENT"** section - tells the story of AI collaboration
- **Core narrative:** When asked about Yonoo, all 7 AIs encouraged involving the others
- **Key message:** "They weren't designed to compete. They were designed for mankind."
- **AI logos:** GPT-5.2, Claude 4.5, Perplexity, Gemini, DeepSeek, Grok, Llama with animated dots
- **Quote block:** Collective AI sentiment about the aggregator mission
- **CTA:** "This is bigger than one company. This is a movement."
- **Positioning:** Yonoo as "the aggregator they recommend" for democratizing AI

## Influencer Equity Program (NEW - December 26, 2024)

### Program Structure
- **/influencers** landing page with equity-based partnership model
- 6 slots available at 2.5% equity each (15% total)
- Inspired by IM8/David Beckham model
- Target: Gen Z tech influencers with 100K+ followers

### Equity Math (Unicorn Scenario)
- $1B valuation = 2.5% stake worth **$25 MILLION**
- Prominent display of unicorn math on landing page
- Vesting: 4 years with 1-year cliff

### Requirements for Influencers
- 100K+ combined followers across platforms
- 2x per week posting about Yonoo until unicorn status
- Gen Z / student-focused audience
- Authentic passion for democratizing AI

### Application Form
- Name, email, Instagram handle
- Follower range selection
- Pitch explaining why they should be co-owners
- Stored in waitlist_signups with source='influencer'

### API Endpoints
- `GET /influencers` - Landing page
- `POST /api/influencer/apply` - Application submission

### Database Schema
- `referrals` table: tracks referrer_email, referred_email, status
- `waitlist_signups`: added university, referred_by columns

### API Endpoints
- `POST /api/students/signup` - handles registration with code generation
- `GET /api/students/stats` - returns leaderboard and activity

### Investor Dashboard Enhanced
- Student Program metrics: ambassadors, universities, referral rate, viral coefficient
- University leaderboard visualization

## Investor FOMO Strategy (Completed December 25, 2024)

### Syndicate Pitch Structure
- **The Ask:** €250K pre-seed round (5 slots x €50K)
- **Bootstrapped:** Built everything to this point without external funding
- **No equity % mentioned** - keeps it open/intriguing for negotiations
- **Goal:** Make Yonoo "the talk of the town" on European campuses

### FOMO Elements on /investor Dashboard
- **Hero Section:** "€250K to Launch Yonoo Across Europe" with pre-seed badge
- **Funding Progress:** Visual progress bar with 5 slots at €50K each
- **Scarcity Indicators:** Round closing Q1 2026, 3 investor slots remaining, live campus momentum
- **Milestone Timeline:** Launch MVP → 1,000 Students → 10 Universities → 25 Campuses → Pan-European
- **Use of Funds Section:** 28% Growth, 24% AI, 20% Product, 22% Founders, 6% Ops
- **MAU/DAU Hero Section:** North Star Metrics with MAU, DAU, WAU, and Stickiness ratio (DAU/MAU)
- **CTA:** "Reserve Your Slot" linking to invest@yonoo.ai

### Psychological Triggers
- **Scarcity:** Limited slots, closing deadline
- **Social Proof:** Live student count, university reach
- **Momentum:** Animated progress bars, pulsing current milestone
- **Exclusivity:** Syndicate framing, tranche-based participation

## Remaining Tasks

### 1. CI Page
- Continue building the CI (Corporate Identity) page

### 2. Mobile UI Feedback
- Get feedback from Korina on the new ChatGPT-style mobile layout:
  - LEFT hamburger → slide-out sidebar (New Chat, tasks, history, files)
  - RIGHT hamburger → settings dropdown (Pricing, Manifesto, QR, Theme)

### Strategic Notes
- Create FOMO on all sides: investors, users, sponsors
- Multi-channel approach: platform attracts users AND sponsors
- Made in Germany positioning