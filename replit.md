# Yonoo AI Assistant

## Overview

Yonoo is a web-based AI chat assistant that provides specialized help across different task types. The application features a clean chat interface where users can select from multiple task categories (General, Write, Learn, Ask, Create, Translate, Plan, Fix, Kids) and interact with an AI assistant tailored to each specific task type. Built as a single-page application with a Node.js/Express backend, it integrates with OpenAI's API to provide intelligent, context-aware responses.

## Recent Changes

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
- **Problem:** Need for context-aware responses based on task type
- **Solution:** Dynamic system prompt generation
- **Implementation:** `buildSystemPrompt()` function maps task types to specialized AI personas
- **Rationale:** Single OpenAI client with configurable behavior vs. multiple specialized endpoints

**Task Type System:**
Nine specialized modes (write, learn, ask, create, translate, plan, fix, kids, default), each with unique system prompts that define the AI's personality and response style.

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
- Primary AI service for chat completions
- Requires `OPENAI_API_KEY` environment variable
- SDK: `openai` npm package (v4.0.0+)

### NPM Packages

**Core Dependencies:**
- `express` (^4.18.0) - Web server framework
- `body-parser` (^1.20.0) - Request body parsing middleware
- `openai` (^4.0.0) - OpenAI API client
- `dotenv` (^16.0.0) - Environment variable management
- `cors` (^2.8.5) - Cross-origin resource sharing (listed but not explicitly used in provided code)

### Environment Configuration

**Required Environment Variables:**
- `OPENAI_API_KEY` - Authentication for OpenAI API calls

**Configuration File:** `.env` file in root directory (loaded via dotenv)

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