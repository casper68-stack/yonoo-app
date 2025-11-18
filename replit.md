# Yonoo AI Assistant

## Overview

Yonoo is a web-based AI chat assistant that provides specialized help across different task types. The application features a clean chat interface where users can select from multiple task categories (General, Write, Learn, Ask, Create, Translate, Plan, Fix, Kids) and interact with an AI assistant tailored to each specific task type. Built as a single-page application with a Node.js/Express backend, it integrates with OpenAI's API to provide intelligent, context-aware responses.

## Recent Changes

**November 18, 2025 - Waitlist Landing Page System (PRODUCTION READY)**
- Built complete waitlist system at `/waitlist` for "Lock in Free Forever" early access campaign
- PostgreSQL database integration with `waitlist_signups` table (email, name, status, created_at, referral_source)
- Email capture form with validation and duplicate checking
- Real-time signup counter for social proof ("Join X people already on the waitlist")
- Rate limiting: 5 signups per IP per hour to prevent abuse
- Backend API endpoints: POST `/api/waitlist/signup`, GET `/api/waitlist/count`
- Yonoo brand styling: Deep Space Black background, Neon Mint gradient on "Free Forever"
- 4 benefit bullets: "Be first to experience the future of AI", "Lifetime free access - no credit card required", "Access to all 9 AI tools", "Priority support for early adopters"
- Database initialization on server startup with `db/init.js` and `db/schema.sql`
- Mobile-responsive design with proper viewport settings
- Success/error states with clear user feedback
- Architect-approved for production use and investor demos
- Current beta remains completely free (no limits) until monetization launch

**November 18, 2025 - Mobile Responsiveness & Bold Icon UX Enhancement (FINAL)**
- Fixed iPhone scaling issues with proper viewport meta tag (maximum-scale=1.0, user-scalable=no)
- Icons dramatically enlarged: 60px desktop, 48px mobile (67-71% larger than before)
- Added circular backgrounds with borders and drop shadows for instant icon recognition
- Icons are now dominant visual element in each tile with high contrast
- Maximized chat area to 75-80% of viewport height (even bigger than before)
- Reduced header to 40px logo height (32px mobile) for more chat space
- Reduced task tiles to 80px height (70px mobile) for maximum chat visibility
- Touch-friendly design: 44px minimum touch targets, smooth scrolling on mobile
- Responsive breakpoints optimized for iPhone, tablet, and desktop
- Production-ready and architect-approved for deployment

**November 18, 2025 - Official Yonoo Brand Kit & Logo Integration**
- Applied official Yonoo Brand Kit design system with approved color palette
- Integrated official PNG logos: primary logo (small/medium/large), icon set (16×16 to 512×512), minimal marks
- Header displays official Yonoo PNG logo with glowing OO-eyes
- Favicon support with multi-size icons (16×16, 32×32, 512×512)
- Static file serving configured at /static/ for logo assets
- All 12 logo files organized in static/images/ directory
- Colors: Deep Space Black (#050507), Midnight Graphite (#0A0D10), Neon Mint (#3DF8C6), Soft Violet (#B197FF), Sky Blue (#74D0FF)
- Typography: Space Grotesk (headers), Inter (body text)
- Single horizontal row dashboard: All 9 tiles in one row (80px height, 12px gaps, 24px radius, neon mint hover glow)
- Chat messages: outline style (Neon Mint for user, Soft Violet for assistant), 16px padding/radius
- Buttons: Neon Mint background with 22px radius, responsive hover states

**November 18, 2025 - Complete Chat History Management System**
- Added collapsible sidebar with ChatGPT-style interface
- "New Chat" button creates fresh conversations in current task type
- Search functionality filters chats by title and message content
- Chat history list shows recent conversations with auto-generated titles (50 char max from first message)
- Separate chat histories per task type (Write chats, Learn chats, etc.)
- localStorage persistence - all chats saved locally and persist across sessions
- Message action buttons on every AI response: Copy, Regenerate, Thumbs Up/Down, Share
- Full conversation context sent to AI for context-aware responses
- Responsive design: sidebar overlay on mobile (<1024px), persistent on desktop
- Google Material Design aesthetic with smooth animations
- Fixed critical bugs: chat loading, state management, regeneration, persistence

**November 18, 2025 - Manual AI Model Switching Feature**
- Added manual AI model selector toggle in header for GPT-5.1 vs Claude Sonnet 4.5
- Users can now manually override automatic task-based AI routing
- Clean Google Material Design toggle with colored icons (OpenAI green, Anthropic tan)
- Backend properly clones config to prevent shared state mutation
- Frontend sends selected AI model with each chat request
- Use cases: Pitch decks with GPT-5.1, HTML/PDF generation with Claude Sonnet 4.5, corporate identity materials
- Preserves task-specific system prompts while allowing model override

**November 18, 2025 - Smiling Face Eyes & UI Fine-Tuning**
- Repositioned blinking dots to look like smiling face eyes in the "oo" letters
- Dots now positioned higher (28% from top) with wider spacing (0.5em letter-spacing)
- Complete redesign with Google Material Design aesthetic
- Clean white background with subtle gray surfaces (#f8f9fa)
- Generated 9 colorful icons in Google's multi-color palette (blue, red, yellow, green, purple, cyan, orange, pink)
- Logo displays "Yonoo" standalone with tagline "You Only Need One AI" below
- Compact horizontal layout: all 9 category buttons on single line (flex-wrap: nowrap)
- Each task button has unique active color matching its icon color
- Optimized chat area: significantly increased vertical space for better Q&A visibility
- Google-style shadows and borders (Material Design elevation)
- Clean, modern typography with Google Sans font family
- Compact button design with icons and text side-by-side (horizontal layout)
- Responsive overflow handling for smaller screens
- Minimalist scrollbar styling matching Google's design language
- All emojis removed from HTML and CSS
- Icons properly display as custom 16px PNG assets

**November 17, 2025 - Sophisticated UI Redesign**
- Complete visual overhaul with modern, professional design
- New emerald green color scheme (replaces purple) with sophisticated gradients
- Implemented glassmorphism effects with backdrop blur and elegant shadows
- Enhanced animations: shimmer effects, hover transitions, button press feedback
- Dark teal background gradient with animated radial overlay
- Modern CSS with cubic-bezier transitions for smooth interactions

**November 17, 2025 - Multi-AI Provider Integration**
- Integrated both OpenAI and Anthropic AI providers for optimal performance
- Assigned specific AI models to each task type based on strengths:
  - Write: Claude Sonnet 4 (when available) / GPT-5.1 (fallback)
  - Learn: GPT-5.1 (excellent at step-by-step explanations)
  - Ask: GPT-5.1 Instant via gpt-5.1-chat-latest (fast, conversational responses)
  - Create: Claude Opus 4 (when available) / GPT-5.1 (fallback)
  - Translate: GPT-5.1 (strong multilingual capabilities)
  - Plan: Claude Sonnet 4 (when available) / GPT-5.1 (fallback)
  - Fix: GPT-5.1 (excellent grammar and clarity)
  - Kids: Claude Haiku 4 (when available) / GPT-5.1 (fallback)
  - General: GPT-5.1 Instant via gpt-5.1-chat-latest (default)
- Implemented intelligent fallback system: uses OpenAI if Anthropic key unavailable
- Successfully deployed with autoscale configuration

**November 17, 2025 - Frontend Interface Created**
- Built complete frontend web interface with modern chat UI
- Created unified server architecture combining frontend and backend on single port (5000)
- Implemented responsive design with purple gradient theme
- Added 9 task mode buttons (General, Write, Learn, Ask, Create, Translate, Plan, Fix, Kids)
- Implemented real-time chat with loading indicators and smooth animations
- Used relative paths (/yonoo/chat) for deployment-ready architecture

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Single-Page Application (SPA) Pattern**
- Pure vanilla JavaScript implementation without frameworks
- DOM manipulation for dynamic UI updates
- Event-driven architecture for user interactions

**Key Design Decisions:**
- **Problem:** Need for responsive, interactive chat interface
- **Solution:** Vanilla JS with direct DOM manipulation
- **Rationale:** Simplicity and minimal dependencies; no build process required
- **Trade-offs:** More manual state management vs. framework overhead

**Component Structure:**
- Task selector buttons for switching conversation modes
- Chat container for message display
- Input area with textarea and send button
- Dynamic welcome message that removes on first interaction

### Backend Architecture

**Server Framework: Express.js**
- **Problem:** Need for lightweight HTTP server with static file serving
- **Solution:** Express with minimal middleware stack
- **Components:**
  - Body parser for JSON request handling
  - Static file serving for frontend assets
  - Single chat endpoint (`POST /yonoo/chat`)

**AI Integration Pattern:**
- **Problem:** Need for context-aware responses with best-in-class AI models for each task
- **Solution:** Multi-provider architecture with intelligent model routing
- **Implementation:** `getAIConfig()` function maps task types to optimal AI provider and model
- **Rationale:** Leverage strengths of both OpenAI (GPT-5.1) and Anthropic (Claude 4) models

**Multi-Provider AI Architecture:**
- Dual AI provider integration: OpenAI and Anthropic
- Intelligent fallback system: automatically uses OpenAI if Anthropic key is missing
- Model selection based on task requirements:
  - Writing tasks → Claude Sonnet 4 (creative, natural language)
  - Learning/Educational → GPT-5.1 (excellent explanations)
  - Creative tasks → Claude Opus 4 (strongest creative reasoning)
  - Quick Q&A → GPT-5.1 Instant via gpt-5.1-chat-latest (fast, conversational)
  - Kids mode → Claude Haiku 4 (simple, safe, concise)

**Task Type System:**
Nine specialized modes (write, learn, ask, create, translate, plan, fix, kids, default), each with unique system prompts and optimized AI models.

### Module System

**ES Modules (type: "module")**
- Modern JavaScript module syntax
- `import`/`export` statements throughout
- Requires Node.js 14+

### API Design

**Single Endpoint Architecture:**
- `POST /yonoo/chat` - Handles all chat interactions
- Request payload: `{ message: string, taskType: string }`
- Response: AI-generated text response

**Alternative Considered:** RESTful endpoints per task type (`/chat/write`, `/chat/learn`, etc.)
- **Pros of chosen approach:** Simpler routing, unified logic
- **Cons:** Less semantic URL structure

### State Management

**Client-Side:**
- Global variable `currentTaskType` tracks active task mode
- No persistent storage; sessions are ephemeral
- UI state managed through CSS classes (`active` state on buttons)

**Server-Side:**
- Stateless request handling
- No session management or conversation history persistence
- Each request is independent

### Error Handling

- Try-catch blocks for async operations
- Loading states during API calls
- Button state management (disabled during requests)

## External Dependencies

### Third-Party Services

**OpenAI API**
- AI service for GPT-5.1 and GPT-5.1 Instant models
- Requires `OPENAI_API_KEY` environment variable
- SDK: `openai` npm package (v4.0.0+)
- Models used: gpt-5.1, gpt-5.1-chat-latest

**Anthropic API (Optional)**
- AI service for Claude 4 models (Opus, Sonnet, Haiku)
- Requires `ANTHROPIC_API_KEY` environment variable (optional)
- SDK: `@anthropic-ai/sdk` npm package
- Models used: claude-opus-4-20250514, claude-sonnet-4-20250514, claude-haiku-4-20250514
- Falls back to OpenAI models if not configured

### NPM Packages

**Core Dependencies:**
- `express` (^4.18.0) - Web server framework
- `body-parser` (^1.20.0) - Request body parsing middleware
- `openai` (^4.0.0) - OpenAI API client
- `@anthropic-ai/sdk` (latest) - Anthropic Claude API client
- `cors` (^2.8.5) - Cross-origin resource sharing

### Environment Configuration

**Required Environment Variables:**
- `OPENAI_API_KEY` - Authentication for OpenAI API (required)

**Optional Environment Variables:**
- `ANTHROPIC_API_KEY` - Authentication for Anthropic Claude API (optional, enables Claude models)

### Development Setup

**Entry Point:** `server-unified.js`
- Runs on port 5000
- Serves static files from root directory
- No database connections or persistent storage

**Scripts:**
- `npm start` - Production server
- `npm dev` - Development server (same command, no hot-reload configured)

### Browser Requirements

- Modern browser with ES6+ support
- Fetch API for HTTP requests
- CSS Grid and Flexbox support
- No polyfills or transpilation configured