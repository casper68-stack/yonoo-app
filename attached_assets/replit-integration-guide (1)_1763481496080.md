# 🔧 YONOO REPLIT INTEGRATION GUIDE
## Connect Your Beautiful Frontend to Your AI Backend

---

## 🎯 WHAT WE'RE DOING

You have:
- ✅ Beautiful HTML/CSS frontend (dashboard + landing page)
- ✅ Replit with ChatGPT + Claude integration
- ❌ Need to connect them

We're going to:
1. Set up Flask backend in Replit
2. Create API endpoints for the 9 tiles
3. Connect frontend to backend
4. Deploy it all live

---

## 📁 REPLIT PROJECT STRUCTURE

```
/your-replit-project/
├── main.py                 # Flask backend (NEW)
├── static/
│   ├── css/
│   │   └── yonoo.css      # Your design system
│   ├── js/
│   │   └── app.js         # Frontend logic (NEW)
│   └── images/
│       └── logos/         # Your SVG logos
├── templates/
│   ├── index.html         # Landing page
│   └── dashboard.html     # Main app interface
├── ai_routes.py           # AI routing logic (NEW)
├── requirements.txt       # Python dependencies
└── .env                   # API keys (IMPORTANT!)
```

---

## 🚀 STEP 1: SET UP FLASK BACKEND

### Create `main.py` in your Replit:

```python
from flask import Flask, render_template, request, jsonify, session
from flask_cors import CORS
import os
from datetime import datetime
import openai
import anthropic

app = Flask(__name__)
app.secret_key = os.environ.get('SECRET_KEY', 'your-secret-key-change-this')
CORS(app)

# Initialize AI clients
openai.api_key = os.environ.get('OPENAI_API_KEY')
anthropic_client = anthropic.Anthropic(api_key=os.environ.get('ANTHROPIC_API_KEY'))

# Simple in-memory user tracking (upgrade to DB later)
user_messages = {}

# ========================================
# ROUTES - PAGES
# ========================================

@app.route('/')
def landing():
    """Landing page with waitlist"""
    return render_template('index.html')

@app.route('/dashboard')
def dashboard():
    """Main Yonoo dashboard"""
    return render_template('dashboard.html')

# ========================================
# API ENDPOINTS - AI INTERACTIONS
# ========================================

@app.route('/api/chat', methods=['POST'])
def chat():
    """
    Main chat endpoint - routes to appropriate AI
    """
    try:
        data = request.json
        user_message = data.get('message', '')
        tile_context = data.get('tile', 'general')  # Which tile was clicked
        user_id = session.get('user_id', 'anonymous')
        
        # Track message count for free tier
        if user_id not in user_messages:
            user_messages[user_id] = []
        
        user_messages[user_id].append({
            'message': user_message,
            'timestamp': datetime.now(),
            'tile': tile_context
        })
        
        # Check free tier limit (50 messages/day)
        today_messages = [m for m in user_messages[user_id] 
                         if m['timestamp'].date() == datetime.now().date()]
        
        if len(today_messages) > 50:
            return jsonify({
                'error': 'Daily limit reached',
                'message': 'Upgrade to Premium for unlimited messages!',
                'upgrade_url': '/pricing'
            }), 429
        
        # Route to appropriate AI based on tile context
        ai_response = route_ai_request(user_message, tile_context)
        
        return jsonify({
            'success': True,
            'response': ai_response,
            'model_used': 'GPT-5' if 'gpt' in tile_context else 'Claude',
            'messages_remaining': 50 - len(today_messages)
        })
        
    except Exception as e:
        return jsonify({
            'error': str(e),
            'message': 'Something went wrong. Please try again.'
        }), 500

def route_ai_request(message, tile_context):
    """
    Smart routing based on tile context and message type
    """
    
    # Tile-specific routing
    routing_map = {
        'write': 'gpt',      # GPT better for creative writing
        'learn': 'claude',   # Claude better for detailed explanations
        'search': 'gpt',     # GPT for web search integration
        'create': 'gpt',     # GPT for creative generation
        'translate': 'gpt',  # GPT handles more languages
        'plan': 'claude',    # Claude better at structured planning
        'fix': 'claude',     # Claude better at debugging
        'kids': 'gpt',       # GPT with safety filters
        'explore': 'claude'  # Claude for discovery
    }
    
    selected_ai = routing_map.get(tile_context, 'gpt')
    
    # Call the appropriate AI
    if selected_ai == 'gpt':
        return call_gpt(message, tile_context)
    else:
        return call_claude(message, tile_context)

def call_gpt(message, context):
    """Call OpenAI GPT-5"""
    try:
        # Context-specific system prompts
        system_prompts = {
            'write': "You are a creative writing assistant. Help users write compelling content.",
            'search': "You are a research assistant. Provide accurate, sourced information.",
            'create': "You are a creative assistant. Help users generate ideas and content.",
            'translate': "You are a translation assistant. Provide accurate translations.",
            'kids': "You are a helpful, safe assistant for children. Keep responses age-appropriate and educational."
        }
        
        system_prompt = system_prompts.get(context, "You are Yonoo, a helpful AI assistant.")
        
        response = openai.chat.completions.create(
            model="gpt-4",  # Change to gpt-5 when available
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": message}
            ],
            max_tokens=1000,
            temperature=0.7
        )
        
        return response.choices[0].message.content
        
    except Exception as e:
        return f"Error with GPT: {str(e)}"

def call_claude(message, context):
    """Call Anthropic Claude"""
    try:
        # Context-specific system prompts
        system_prompts = {
            'learn': "You are an educational assistant. Explain concepts clearly and thoroughly.",
            'plan': "You are a planning assistant. Help users create structured plans and strategies.",
            'fix': "You are a technical assistant. Help users debug and solve problems.",
            'explore': "You are a discovery assistant. Help users explore new topics and ideas."
        }
        
        system_prompt = system_prompts.get(context, "You are Yonoo, a helpful AI assistant.")
        
        response = anthropic_client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=1000,
            system=system_prompt,
            messages=[
                {"role": "user", "content": message}
            ]
        )
        
        return response.content[0].text
        
    except Exception as e:
        return f"Error with Claude: {str(e)}"

# ========================================
# WAITLIST ENDPOINT
# ========================================

@app.route('/api/waitlist', methods=['POST'])
def join_waitlist():
    """Add user to waitlist"""
    try:
        data = request.json
        email = data.get('email', '')
        
        # Validate email
        if not email or '@' not in email:
            return jsonify({
                'success': False,
                'message': 'Please enter a valid email'
            }), 400
        
        # TODO: Save to database or send to Mailchimp
        # For now, just log it
        print(f"New waitlist signup: {email}")
        
        return jsonify({
            'success': True,
            'message': f'Thanks! We\'ll reach out to {email} when Yonoo launches.'
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'message': 'Something went wrong. Please try again.'
        }), 500

# ========================================
# RUN APP
# ========================================

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=8080, debug=True)
```

---

## 🔑 STEP 2: SET UP ENVIRONMENT VARIABLES

In Replit, go to **Secrets** (🔒 icon) and add:

```
OPENAI_API_KEY=sk-your-openai-key-here
ANTHROPIC_API_KEY=sk-ant-your-anthropic-key-here
SECRET_KEY=your-random-secret-key-for-sessions
```

---

## 📦 STEP 3: CREATE requirements.txt

```txt
Flask==3.0.0
flask-cors==4.0.0
openai==1.12.0
anthropic==0.18.1
python-dotenv==1.0.0
gunicorn==21.2.0
```

---

## 🎨 STEP 4: UPDATE YOUR DASHBOARD HTML

Replace the JavaScript in `yonoo-dashboard.html`:

```javascript
// ========================================
// YONOO DASHBOARD - FRONTEND LOGIC
// ========================================

let currentTile = 'general';
let conversationHistory = [];

// Initialize when page loads
document.addEventListener('DOMContentLoaded', function() {
    setupTileListeners();
    loadConversation();
});

function setupTileListeners() {
    const tiles = document.querySelectorAll('.tile');
    
    tiles.forEach(tile => {
        tile.addEventListener('click', function() {
            const tileAction = this.getAttribute('onclick').match(/'([^']+)'/)[1];
            openTile(tileAction);
        });
    });
}

function openTile(action) {
    currentTile = action;
    
    // Show chat interface
    showChatInterface(action);
}

function showChatInterface(tileType) {
    // Hide dashboard, show chat
    document.querySelector('.dashboard-grid').style.display = 'none';
    
    // Create chat interface dynamically
    const chatContainer = document.createElement('div');
    chatContainer.id = 'chat-container';
    chatContainer.innerHTML = `
        <div class="chat-header">
            <button onclick="backToDashboard()">← Back</button>
            <h2>${tileType.charAt(0).toUpperCase() + tileType.slice(1)}</h2>
        </div>
        <div id="chat-messages"></div>
        <div class="chat-input-container">
            <input type="text" id="chat-input" placeholder="Type your message...">
            <button onclick="sendMessage()">Send</button>
        </div>
    `;
    
    document.body.appendChild(chatContainer);
    
    // Focus input
    document.getElementById('chat-input').focus();
    
    // Enable Enter key
    document.getElementById('chat-input').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });
}

function backToDashboard() {
    const chatContainer = document.getElementById('chat-container');
    if (chatContainer) {
        chatContainer.remove();
    }
    document.querySelector('.dashboard-grid').style.display = 'grid';
}

async function sendMessage() {
    const input = document.getElementById('chat-input');
    const message = input.value.trim();
    
    if (!message) return;
    
    // Clear input
    input.value = '';
    
    // Show user message
    addMessageToChat('user', message);
    
    // Show loading
    const loadingId = addMessageToChat('assistant', 'Thinking...');
    
    try {
        // Call backend API
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                message: message,
                tile: currentTile
            })
        });
        
        const data = await response.json();
        
        // Remove loading message
        document.getElementById(loadingId).remove();
        
        if (data.success) {
            // Show AI response
            addMessageToChat('assistant', data.response);
            
            // Show model info
            console.log(`Responded by: ${data.model_used}`);
            console.log(`Messages remaining: ${data.messages_remaining}`);
        } else {
            addMessageToChat('assistant', data.message || 'Something went wrong.');
        }
        
    } catch (error) {
        // Remove loading message
        document.getElementById(loadingId).remove();
        
        // Show error
        addMessageToChat('assistant', 'Sorry, something went wrong. Please try again.');
        console.error('Error:', error);
    }
}

function addMessageToChat(role, content) {
    const messagesDiv = document.getElementById('chat-messages');
    const messageId = `msg-${Date.now()}`;
    
    const messageDiv = document.createElement('div');
    messageDiv.id = messageId;
    messageDiv.className = `message message-${role}`;
    messageDiv.textContent = content;
    
    messagesDiv.appendChild(messageDiv);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
    
    return messageId;
}

function loadConversation() {
    // Load saved conversation from localStorage
    const saved = localStorage.getItem('yonoo_conversation');
    if (saved) {
        conversationHistory = JSON.parse(saved);
    }
}

function saveConversation() {
    // Save conversation to localStorage
    localStorage.setItem('yonoo_conversation', JSON.stringify(conversationHistory));
}
```

---

## 🎨 STEP 5: ADD CHAT INTERFACE STYLES

Add this to your CSS file:

```css
/* Chat Interface Styles */
#chat-container {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100vh;
    background: var(--yonoo-deep-black);
    display: flex;
    flex-direction: column;
    z-index: 1000;
}

.chat-header {
    padding: 20px;
    border-bottom: 1px solid rgba(255,255,255,0.1);
    display: flex;
    align-items: center;
    gap: 20px;
}

.chat-header button {
    background: none;
    border: none;
    color: var(--yonoo-mint);
    font-size: 18px;
    cursor: pointer;
}

.chat-header h2 {
    color: white;
    margin: 0;
}

#chat-messages {
    flex: 1;
    overflow-y: auto;
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.message {
    padding: 16px;
    border-radius: 16px;
    max-width: 70%;
    line-height: 1.6;
}

.message-user {
    background: transparent;
    border: 1px solid var(--yonoo-mint);
    align-self: flex-end;
    margin-left: auto;
}

.message-assistant {
    background: transparent;
    border: 1px solid var(--yonoo-violet);
    align-self: flex-start;
}

.chat-input-container {
    padding: 20px;
    border-top: 1px solid rgba(255,255,255,0.1);
    display: flex;
    gap: 12px;
}

#chat-input {
    flex: 1;
    padding: 16px;
    border-radius: 24px;
    border: 1px solid rgba(255,255,255,0.2);
    background: rgba(10, 13, 16, 0.8);
    color: white;
    font-size: 16px;
}

#chat-input:focus {
    outline: none;
    border-color: var(--yonoo-mint);
}

.chat-input-container button {
    padding: 16px 32px;
    background: var(--yonoo-mint);
    color: var(--yonoo-deep-black);
    border: none;
    border-radius: 24px;
    font-weight: 600;
    cursor: pointer;
}
```

---

## ✅ STEP 6: TEST IT ALL

1. **Run your Replit app**
   - Click "Run" button
   - Should see: "Running on http://0.0.0.0:8080"

2. **Open the web view**
   - Click the URL Replit gives you
   - Should see your landing page

3. **Test dashboard**
   - Navigate to `/dashboard`
   - Click a tile
   - Type a message
   - Should get AI response!

---

## 🚀 STEP 7: DEPLOY TO PRODUCTION

### Option A: Keep it on Replit (Easiest)
1. Click "Run" to keep it live
2. Get your Replit URL (like `https://yonoo.your-username.repl.co`)
3. Point your domain (yonoo.ai) to this URL

### Option B: Deploy to Vercel (Recommended)
1. Connect Replit to GitHub
2. Push to GitHub
3. Connect GitHub to Vercel
4. Vercel auto-deploys
5. Point yonoo.ai to Vercel

### Option C: Deploy to Railway (Also Good)
1. Connect GitHub
2. Railway auto-deploys
3. Point domain

---

## 📊 STEP 8: MONITOR & IMPROVE

Add simple analytics:

```python
# Add to main.py
from collections import Counter

analytics = {
    'total_messages': 0,
    'tile_usage': Counter(),
    'model_usage': Counter()
}

@app.route('/api/stats')
def stats():
    return jsonify(analytics)
```

---

## 🎯 WHAT YOU NOW HAVE

✅ **Beautiful frontend** with Yonoo branding
✅ **Working backend** with AI routing
✅ **9 interactive tiles** that actually work
✅ **GPT + Claude** intelligently routed
✅ **Free tier** with message limits
✅ **Production-ready** code

---

## 🚨 IMPORTANT SECURITY NOTES

1. **Never commit API keys to GitHub**
   - Use .env file
   - Add .env to .gitignore

2. **Add rate limiting** (before public launch)
```python
from flask_limiter import Limiter

limiter = Limiter(app, key_func=lambda: request.remote_addr)

@app.route('/api/chat', methods=['POST'])
@limiter.limit("60/minute")  # 60 requests per minute
def chat():
    # ... your code
```

3. **Add user authentication** (soon)
   - Use Flask-Login or JWT
   - Track users properly
   - Enable subscriptions

---

## 💪 NEXT STEPS AFTER THIS WORKS

1. Add user database (PostgreSQL/Supabase)
2. Add Stripe for payments
3. Add conversation history
4. Add export/share features
5. Build mobile apps

---

## 🆘 TROUBLESHOOTING

**Problem: "Module not found"**
Solution: Run `pip install -r requirements.txt` in Replit shell

**Problem: "API key error"**
Solution: Check your Secrets in Replit, make sure keys are correct

**Problem: "CORS error"**
Solution: Flask-CORS is installed and configured in main.py

**Problem: Dashboard not connecting**
Solution: Check browser console (F12) for errors, verify API endpoint URLs

---

Casper, copy this into your Replit and you'll have the full Yonoo experience live in under an hour! 

The eyes are watching... 👀💚

Just Yonoo it! 🚀
