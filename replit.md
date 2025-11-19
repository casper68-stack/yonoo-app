# Yonoo AI Assistant

## Overview
Yonoo is a web-based AI chat assistant designed to provide specialized help across various task types (General, Write, Learn, Ask, Create, Translate, Plan, Fix, Kids). It features a clean chat interface where users can select a task category and interact with a tailored AI. Built as a single-page application with a Node.js/Express backend, Yonoo integrates with OpenAI's and Anthropic's APIs to deliver intelligent, context-aware responses. The project's vision is to offer a comprehensive AI solution, aiming for a significant market presence by providing a versatile and user-friendly experience. A token-based authentication system has been implemented to secure the subscription model, preventing unauthorized premium access.

## Recent Changes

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