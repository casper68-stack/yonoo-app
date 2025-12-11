# Yonoo AI Assistant

## Overview
Yonoo is a web-based AI chat assistant offering specialized help across various task types (General, Write, Learn, Ask, Create, Translate, Plan, Fix, Kids). It features a clean chat interface allowing users to select a task category and interact with a tailored AI. Built as a single-page application with a Node.js/Express backend, Yonoo integrates with multiple frontier AI models (OpenAI, Anthropic, Perplexity, DeepSeek, Gemini, Groq, Llama) to deliver intelligent, context-aware responses. The project's vision is to provide a comprehensive, versatile, and user-friendly AI solution, aiming for significant market presence. It includes a token-based authentication system, a subscription model with a Spotify-style family invite system, and a marketing approach offering 25 anonymous messages before an email gate.

## User Preferences
- Preferred communication style: Simple, everyday language
- Preferred language: English (user is Dutch but prefers English)
- Agent confirmation style: Use ✅ checkmarks in messages when tasks are completed

## System Architecture

### UI/UX Decisions
Yonoo employs a warm tech-focused design with a modern gray palette. The color scheme features:
- **Backgrounds**: Warm gray (#F5F5F3, #EEECEA) - tech-forward but not cold
- **Accent Color**: Teal/Mint (#00D4AA) for buttons, icons, eyes, and highlights
- **Text Colors**: Clean dark tones (#1A1A1A primary, #4A4A4A secondary)
- **Typography**: Space Grotesk for headings, Inter for body
- **Cards**: Pure white (#FFFFFF) with subtle borders

The layout includes a compact horizontal dashboard with 9 task tiles, each with teal hover effects. The chat interface has a collapsible sidebar for history, a "New Chat" button, search, and message action buttons (Copy, Regenerate, Thumbs Up/Down, Share). The UI is responsive across mobile, tablet, and desktop. Every AI response includes an attribution badge indicating the model and provider.

**Pitch & Manifesto pages use horizontal swipe navigation** (like Livo Health) - slide-by-slide presentation with navigation dots, arrow buttons, and keyboard support (arrow keys). Alternating light/dark slides for visual variety.

### Technical Implementations
The frontend is a Single-Page Application built with vanilla JavaScript, using direct DOM manipulation and an event-driven architecture. The backend uses Express.js, providing an HTTP server, static file serving, and a single `POST /yonoo/chat` endpoint. AI integration leverages a multi-provider architecture with an intelligent routing system (`getAIConfig()`) that maps task types and query intent to the optimal AI model among 7 frontier models (OpenAI, Anthropic, Perplexity, DeepSeek, Gemini, Groq, Llama). A robust fallback system ensures service continuity, with free-tier users routed to GPT-4o-mini for cost efficiency. Token-based authentication secures premium access, integrated with Stripe for a 4-tier subscription management system (Free, Student, One, Family), including webhooks and a family invite system. Chat history is persisted in LocalStorage, organized by task type. Analytics capture user IDs and send them with chat requests for backend tracking. A waitlist system with PostgreSQL integration is also in place.

### System Design Choices
The project utilizes ES Modules for modern JavaScript. It employs a single-endpoint API design for all chat interactions, simplifying routing. Client-side state is managed via global variables and CSS classes, while the server-side remains stateless. Robust error handling includes try-catch blocks, loading states, and button state management.

## External Dependencies

### Third-Party Services
- **OpenAI API:** For GPT-4o, GPT-4o-mini models.
- **Anthropic API:** For Claude models (Opus, Sonnet, Haiku).
- **Perplexity AI:** For research and real-time information.
- **DeepSeek AI:** For analytical and reasoning tasks.
- **Gemini AI:** For long context window handling.
- **Groq:** For Llama 3.3 70B integration and ultra-fast inference.
- **Stripe:** For payment processing, subscription management, and webhooks.
- **PostgreSQL:** Used for the waitlist system and family group management.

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