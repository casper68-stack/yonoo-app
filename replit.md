# Yonoo AI Assistant

## Overview
Yonoo is a web-based AI chat assistant designed to provide specialized help across various task types (General, Write, Learn, Ask, Create, Translate, Plan, Fix, Kids). It features a clean chat interface where users can select a task category and interact with a tailored AI. Built as a single-page application with a Node.js/Express backend, Yonoo integrates with OpenAI's and Anthropic's APIs to deliver intelligent, context-aware responses. The project's vision is to offer a comprehensive AI solution, aiming for a significant market presence by providing a versatile and user-friendly experience. A token-based authentication system has been implemented to secure the subscription model, preventing unauthorized premium access.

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