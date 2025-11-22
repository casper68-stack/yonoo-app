# Yonoo AI Assistant

## Overview
Yonoo is a web-based AI chat assistant designed to provide specialized help across various task types (General, Write, Learn, Ask, Create, Translate, Plan, Fix, Kids). It features a clean chat interface where users can select a task category and interact with a tailored AI. Built as a single-page application with a Node.js/Express backend, Yonoo integrates with OpenAI's and Anthropic's APIs to deliver intelligent, context-aware responses. The project's vision is to offer a comprehensive AI solution, aiming for a significant market presence by providing a versatile and user-friendly experience. A token-based authentication system has been implemented to secure the subscription model, preventing unauthorized premium access.

## Recent Changes

**November 22, 2025 - Spotify-Style Family Invite System (ARCHITECT-APPROVED)**
- **Complete family sharing implementation** with Spotify-style invite codes and member management
- **Database schema**: Added family_groups table with invite codes, admin tracking, and member limits (max 5)
- **Backend API endpoints**:
  - POST /api/family/details - Get family group details including invite link and member list
  - POST /api/family/join - Join a family using invite code (validates capacity and eligibility)
  - POST /api/family/remove-member - Remove family members (admin only)
  - GET /api/checkout-session/:sessionId - Retrieve user info from Stripe session for auto-login
- **Stripe webhook integration**: Automatically creates family group when Family plan is purchased
- **Critical bug fix**: When Family subscription is canceled, ALL family members are immediately downgraded to prevent revenue leak
- **Auto-login after purchase**: After buying Family plan, users are automatically logged in and redirected to family dashboard with welcome message
- **Frontend UIs**:
  - /family/dashboard - Admin dashboard showing invite link, member list, and management controls
  - /family/join?code=xxx - Invite acceptance page with email signup and auto-join flow
- **Welcome banner**: New Family subscribers see a welcome message explaining how to share their invite link
- **Privacy-first design**: Each family member gets their own account with separate chat history
- **Value proposition**: €14.99/month for up to 5 accounts = €2.99 per person (vs €9.99 individual plan)
- **Updated pricing page** to clearly explain Spotify-style family model and benefits
- **Helper functions**: createFamilyGroup, joinFamilyGroup, getFamilyGroupDetails, removeFamilyMember, cancelFamilyGroup
- **Edge case handling**: Family full errors, invalid codes, duplicate joins, admin authorization checks
- **Tested end-to-end**: Family creation, auto-login, invite sharing, member joining, subscription cancellation

**November 19, 2025 - Complete Corporate Identity Redesign (ARCHITECT-APPROVED)**
- **Full CI compliance** with official Yonoo Corporate Identity guidelines
- **Color System Update**: All colors now use CI brand palette (yonoo-black #050507, yonoo-midnight #0A0D10, yonoo-mint #3DF8C6, yonoo-violet #B197FF, yonoo-mist #A9B3C1, yonoo-dark-grey #1A1D21)
- **Typography Overhaul**: Removed Google Fonts (Space Grotesk, Inter), now using system font stack (-apple-system, BlinkMacSystemFont, Segoe UI, Roboto) for faster loading and better performance
- **Header Simplified** (per CI guidelines):
  - Logo left with glowing ring eyes ⚪⚪ (transparent rings, not filled)
  - Center navigation: Features + Pricing links
  - Language dropdown "EN ▼" replaces flag buttons
  - Simplified "Login" button (removed "Account" text)
  - REMOVED: "You Only Need One AI" tagline from header
  - REMOVED: Plan badge from header (still available elsewhere)
- **Button System**: New CI-compliant primary (mint bg, black text) and secondary (transparent bg, mint border) button classes
- **JavaScript Enhancements**: Language dropdown with toggle, label update, and outside-click dismissal
- **Visual Consistency**: All components (9-tile dashboard, modals, forms) now follow unified CI design language
- **Mobile Responsive**: Header interactions work correctly on desktop, tablet, and mobile (≤1024px breakpoint)
- **No External Dependencies**: Zero Google Fonts requests, faster page load, better privacy

**November 19, 2025 - Email Login & User Analytics System (COMPLETE)**
- **Full email-based login flow** with automatic user registration (no password required for MVP)
- **`/api/register` endpoint** creates or fetches users, returns userId + token for tracking
- **Frontend email capture modal** stores userId in localStorage and sends with every request
- **`x-user-id` header** automatically sent with all chat requests for analytics tracking
- **Live Analytics Dashboard** at `/analytics.html` shows:
  - Total users, free tier users, premium users, today's signups
  - Recent registrations table with email, tier, created date, and message count
  - Auto-refreshes every 30 seconds for real-time monitoring
- **Backend analytics endpoint** (`/api/analytics`) aggregates user stats and usage data
- **User ID verification** in backend logs warns if header doesn't match authenticated user
- **Tier badge system** now uses consistent localStorage keys (yonoo_user_id, yonoo_user_email, yonoo_user_token, yonoo_user_tier)
- **Comprehensive logging** - Backend logs chat requests with User ID for activity tracking

**November 19, 2025 - Production-Ready 5-Package Completion (DEPLOYMENT-READY)**

### Package 1: Webhook & Subscription Testing ✅
- Created comprehensive webhook testing tools in `PAKET-1-WEBHOOK-TEST.md`
- Stripe CLI integration guide for local webhook testing
- Test event templates for all subscription lifecycle events
- Debugging checklist and troubleshooting guide

### Package 2: Backend Finalization (Architect-Approved) ✅
- **Enhanced `/api/create-checkout-session` endpoint:**
  - Input validation (email format, price ID whitelist)
  - Duplicate subscription prevention
  - Rich metadata (userId, priceId, tierName, email)
  - Success/Cancel URLs with query parameters
  - Promotion codes support
  - Billing address collection
  - Comprehensive error handling

- **Expanded `/api/stripe-webhook` handler:**
  - Support for 4 event types: checkout.session.completed, customer.subscription.updated, customer.subscription.deleted, invoice.payment_failed
  - Metadata validation and logging
  - Automated tier upgrades and downgrades
  - Payment failure notifications

### Package 3: Frontend Pricing & Upgrade Flow (Architect-Approved) ✅
- **Complete Upgrade-Modal system:**
  - 3 pricing cards (Student €4.99, One €9.99, Family €14.99) with responsive grid
  - Modal functions: showUpgradeModal(), closeUpgradeModal(), upgradeToPlan(tier)
  - Stripe checkout integration with redirect handling
  - Success/Cancel URL parameter detection and alert messages

- **Limit-Handling optimization:**
  - Modified `displayUpgradePrompt()` to open Upgrade-Modal inline (not redirect to /pricing)
  - Gradient banner with CTA button appears when free users hit 50-message limit
  - Preserves chat history and context during upgrade flow

### Package 4: Bilingual Pricing Copy (DE + EN) ✅
- Created `PAKET-4-PRICING-COPY.md` with professional marketing texts
- Feature-comparison tables for all 4 tiers
- Call-to-action variants (Primary, Secondary, Urgency)
- Email templates (Welcome, Upgrade, Payment Failed)
- Social media copy for Twitter/X, Instagram, LinkedIn
- Value propositions and tier-specific messaging

### Package 5: Investor Pitch Deck Claude Prompt ✅
- Created `PAKET-5-PITCHDECK-PROMPT.md` with ready-to-use Claude prompt
- 15-slide structure (Title, Problem, Solution, Traction, Business Model, Market, Competitive Advantage, Roadmap, GTM, Team, Financials, Metrics, Risks, Ask & Closing)
- Key metrics, revenue projections, market sizing (€10B+ TAM)
- Visual direction and design specifications
- Use-of-funds breakdown for €1M seed round

**Architect Review Status:** All code changes (Paket 2 & 3) reviewed and approved for production

**November 19, 2025 - Complete Stripe Subscription & Monetization System (INVESTOR-DEMO READY)**
- **Full 4-tier pricing system integrated** (Free €0, One €9.99/mo, Family €14.99/mo, Student €4.99/mo)
- **Stripe payment processing** with checkout sessions, webhook handling, and subscription management
- **Token-based authentication** to prevent email spoofing and secure premium access (UUID tokens per user)
- **Tier-based AI routing** - Free tier uses GPT-4o-mini (cost-effective), Premium tiers use GPT-4o/Claude (high quality)
- **Usage limit enforcement** - Free tier limited to 50 messages/day, premium tiers get unlimited access
- **Subscription verification** - Backend checks active Stripe subscriptions before granting premium access
- **Database schema extended** with users, subscriptions, usage tables for complete subscription management
- **Stripe webhook handler** processes checkout.session.completed events and upgrades user tiers automatically
- **Security fixes** - Fixed 3 critical bugs: Stripe checkout includes user.id, subscription verification prevents database manipulation, token backfill for existing users
- **Complete authentication flow** - /api/auth/signup generates tokens, /yonoo/chat verifies tokens on every request
- **Frontend integration** - Email capture modal, token storage, upgrade prompts on limit reached (HTTP 403)
- **Cost optimization** - Free tier routes to GPT-4o-mini saving ~80% vs GPT-5.1
- **Architect-approved for production** - All critical bugs fixed, security verified, monetization flow functional
- **Ready for investor demos** - Complete subscription system working end-to-end

**November 18, 2025 - Waitlist Landing Page System**
- Built complete waitlist system at `/waitlist` for "Lock in Free Forever" early access campaign
- PostgreSQL database integration with waitlist_signups table
- Email capture form with validation, duplicate checking, and real-time signup counter
- Rate limiting (5 signups per IP per hour) to prevent abuse
- Mobile-responsive design with Yonoo brand styling
- 4 waitlist signups collected

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### UI/UX Decisions
Yonoo features a modern and professional design with a clean chat interface, inspired by Google Material Design aesthetics. Key elements include:
- **Branding:** Official Yonoo Brand Kit with Deep Space Black, Midnight Graphite, Neon Mint, Soft Violet, and Sky Blue colors. The logo displays "Yonoo" with glowing "OO" eyes and the tagline "You Only Need One AI".
- **Typography:** Space Grotesk for headers and Inter for body text.
- **Layout:** Compact horizontal dashboard with 9 task tiles, each having a unique active color and a neon mint hover glow. Icons are prominent (60px desktop, 48px mobile) with circular backgrounds.
- **Responsiveness:** Optimized for mobile, tablet, and desktop, ensuring touch-friendly design and maximum chat area visibility (75-80% viewport height).
- **Chat Interface:** Collapsible sidebar for chat history management (similar to ChatGPT), "New Chat" button, search functionality, and message action buttons (Copy, Regenerate, Thumbs Up/Down, Share). Chat messages use an outline style (Neon Mint for user, Soft Violet for assistant).
- **Animations & Effects:** Glassmorphism effects, shimmer effects, hover transitions, and cubic-bezier transitions for smooth interactions.

### Technical Implementations
- **Frontend:** Single-Page Application (SPA) built with pure vanilla JavaScript, focusing on direct DOM manipulation for dynamic UI updates and an event-driven architecture.
- **Backend:** Express.js server providing a lightweight HTTP server, static file serving, and a single chat endpoint (`POST /yonoo/chat`). Token-based authentication is implemented for user verification.
- **AI Integration:** Multi-provider architecture integrating both OpenAI and Anthropic AI services. An intelligent routing system (`getAIConfig()`) maps task types to optimal AI models (e.g., Claude Sonnet 4 for writing, GPT-5.1 for learning, Claude Opus 4 for creative tasks, GPT-5.1 Instant for quick Q&A, Claude Haiku 4 for kids mode). An intelligent fallback system uses OpenAI if Anthropic keys are unavailable.
- **Authentication:** MVP-level token-based authentication. Users are registered via `/api/auth/signup`, generating a unique UUID token stored in the database. All chat requests require an email and token pair for verification.
- **Chat History:** LocalStorage persistence for chat history, organized by task type, with auto-generated titles.
- **Waitlist System:** A complete waitlist system at `/waitlist` with PostgreSQL integration for email capture, duplicate checking, and real-time signup counters.

### System Design Choices
- **Module System:** ES Modules (`type: "module"`) for modern JavaScript syntax.
- **API Design:** Single endpoint architecture (`POST /yonoo/chat`) for all chat interactions, simplifying routing.
- **State Management:** Client-side state managed via global variables and CSS classes; server-side is stateless.
- **Error Handling:** Robust error handling with try-catch blocks, loading states, and button state management.

## External Dependencies

### Third-Party Services
- **OpenAI API:** For GPT-5.1 and GPT-5.1 Instant models.
- **Anthropic API:** For Claude 4 models (Opus, Sonnet, Haiku). Used with an intelligent fallback to OpenAI if not configured.
- **PostgreSQL:** Used for the waitlist signup system.

### NPM Packages
- `express`: Web server framework.
- `body-parser`: Request body parsing middleware.
- `openai`: OpenAI API client.
- `@anthropic-ai/sdk`: Anthropic Claude API client.
- `cors`: Cross-origin resource sharing.

### Environment Configuration
- `OPENAI_API_KEY`: Required for OpenAI API authentication.
- `ANTHROPIC_API_KEY`: Optional, enables Anthropic Claude models.