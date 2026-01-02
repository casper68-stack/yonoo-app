import { i18n } from './translations.js';

// ==================== VISITOR TRACKING ====================
const VisitorTracker = {
    VISITOR_ID_KEY: 'yonoo_visitor_id',
    SESSION_START_KEY: 'yonoo_session_start',
    CHAT_COUNT_KEY: 'yonoo_session_chats',
    
    getVisitorId() {
        let visitorId = localStorage.getItem(this.VISITOR_ID_KEY);
        if (!visitorId) {
            visitorId = 'v_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            localStorage.setItem(this.VISITOR_ID_KEY, visitorId);
        }
        return visitorId;
    },
    
    async startSession() {
        const visitorId = this.getVisitorId();
        localStorage.setItem(this.SESSION_START_KEY, Date.now().toString());
        localStorage.setItem(this.CHAT_COUNT_KEY, '0');
        
        try {
            await fetch('/api/session/log', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ visitorId, action: 'start' })
            });
            await fetch('/api/visitor/track', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ visitorId, action: 'visit' })
            });
        } catch (e) {
            console.log('Session tracking skipped');
        }
    },
    
    async trackChat() {
        const visitorId = this.getVisitorId();
        const chatCount = parseInt(localStorage.getItem(this.CHAT_COUNT_KEY) || '0') + 1;
        localStorage.setItem(this.CHAT_COUNT_KEY, chatCount.toString());
        
        try {
            const res = await fetch('/api/visitor/track', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ visitorId, action: 'chat' })
            });
            return await res.json();
        } catch (e) {
            return { requiresEmail: false };
        }
    },
    
    async trackImage() {
        const visitorId = this.getVisitorId();
        try {
            const res = await fetch('/api/visitor/track', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ visitorId, action: 'image' })
            });
            return await res.json();
        } catch (e) {
            return { requiresEmail: false };
        }
    },
    
    async getLimits() {
        const visitorId = this.getVisitorId();
        try {
            const res = await fetch(`/api/visitor/limits/${visitorId}`);
            return await res.json();
        } catch (e) {
            return { chatsRemaining: 100, imagesRemaining: 10, requiresEmail: false };
        }
    },
    
    async endSession() {
        const visitorId = this.getVisitorId();
        const sessionStart = parseInt(localStorage.getItem(this.SESSION_START_KEY) || Date.now().toString());
        const duration = Math.round((Date.now() - sessionStart) / 1000);
        const chats = parseInt(localStorage.getItem(this.CHAT_COUNT_KEY) || '0');
        
        try {
            await fetch('/api/session/log', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ visitorId, action: 'end', duration, chats })
            });
        } catch (e) {
            console.log('Session end tracking skipped');
        }
    },
    
    async convertToUser(userId) {
        const visitorId = this.getVisitorId();
        try {
            await fetch('/api/visitor/convert', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ visitorId, userId })
            });
        } catch (e) {
            console.log('Conversion tracking skipped');
        }
    }
};

// Start session tracking
VisitorTracker.startSession();
window.addEventListener('beforeunload', () => VisitorTracker.endSession());

// Show email wall when limit reached
function showEmailWall(message) {
    const modal = document.getElementById('email-modal');
    const title = document.getElementById('emailModalTitle');
    const desc = document.getElementById('emailModalDesc');
    
    title.textContent = 'Keep chatting for free!';
    desc.textContent = message || 'You\'ve used your free chats this week. Enter your email to continue with unlimited access.';
    modal.style.display = 'flex';
}

// Check if user is logged in
function isLoggedIn() {
    return !!localStorage.getItem('yonoo_user_email') || !!localStorage.getItem('yonoo_user_id');
}

// Current user data
let currentUser = null;

// Check auth state and update UI
async function checkAuthState() {
    try {
        const response = await fetch('/api/auth/me', { credentials: 'include' });
        
        if (response.ok) {
            const data = await response.json();
            currentUser = data.user;
            
            // Store in localStorage for other checks
            localStorage.setItem('yonoo_user_email', currentUser.email);
            localStorage.setItem('yonoo_user_id', currentUser.id);
            localStorage.setItem('yonoo_user_tier', currentUser.tier || 'free');
            
            updateUserUI(currentUser);
        } else {
            // Not logged in - clear localStorage
            currentUser = null;
            localStorage.removeItem('yonoo_user_email');
            localStorage.removeItem('yonoo_user_id');
            localStorage.removeItem('yonoo_user_tier');
            updateUserUI(null);
        }
    } catch (error) {
        console.log('Auth check failed:', error);
        updateUserUI(null);
    }
}

// Update UI based on auth state
function updateUserUI(user) {
    const loginBtn = document.getElementById('loginBtn');
    const userMenu = document.getElementById('userMenu');
    const userInitials = document.getElementById('userInitials');
    const userNameDisplay = document.getElementById('userNameDisplay');
    const userTierBadge = document.getElementById('userTierBadge');
    
    if (!loginBtn || !userMenu) return;
    
    if (user) {
        // Logged in - show user menu
        loginBtn.style.display = 'none';
        userMenu.style.display = 'block';
        
        // Set user initials
        const name = user.name || user.email;
        const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
        userInitials.textContent = initials || 'U';
        
        // Set name and tier
        userNameDisplay.textContent = user.name || user.email.split('@')[0];
        userTierBadge.textContent = user.tier || 'Free';
        
        // Style tier badge based on tier
        const tierColors = {
            'free': { bg: 'rgba(168, 168, 192, 0.2)', color: '#A8A8C0' },
            'student': { bg: 'rgba(48, 246, 255, 0.2)', color: '#30F6FF' },
            'one': { bg: 'rgba(155, 255, 94, 0.2)', color: '#9BFF5E' },
            'family': { bg: 'rgba(164, 92, 255, 0.2)', color: '#A45CFF' },
            'pro': { bg: 'rgba(255, 77, 237, 0.2)', color: '#FF4DED' }
        };
        const colors = tierColors[user.tier] || tierColors.free;
        userTierBadge.style.background = colors.bg;
        userTierBadge.style.color = colors.color;
        
        // Update welcome limits based on tier
        updateWelcomeLimits(user.tier);
    } else {
        // Not logged in - show login button
        loginBtn.style.display = 'flex';
        userMenu.style.display = 'none';
        
        // Show free tier limits
        updateWelcomeLimits('free');
    }
}

// Update welcome message limits based on user tier
function updateWelcomeLimits(tier) {
    const chatLimitBadge = document.getElementById('chatLimitBadge');
    const imageLimitBadge = document.getElementById('imageLimitBadge');
    
    if (!chatLimitBadge || !imageLimitBadge) return;
    
    // Tier limits: one, family, pro have unlimited chats
    const tierLimits = {
        'free': { chats: '50 chats/week', images: '10 images/week', videos: '3 videos/week' },
        'student': { chats: '100 chats/week', images: '20 images/week', videos: '10 videos/week' },
        'one': { chats: 'Unlimited chats', images: '50 images/week', videos: '20 videos/week' },
        'family': { chats: 'Unlimited chats', images: '100 images/week', videos: '50 videos/week' },
        'pro': { chats: 'Unlimited', images: 'Unlimited', videos: 'Unlimited' }
    };
    
    const limits = tierLimits[tier] || tierLimits.free;
    chatLimitBadge.textContent = limits.chats;
    imageLimitBadge.textContent = limits.images;
    
    // Style unlimited badges with neon lime
    if (limits.chats.includes('Unlimited')) {
        chatLimitBadge.style.background = 'rgba(155, 255, 94, 0.2)';
        chatLimitBadge.style.color = '#9BFF5E';
    } else {
        chatLimitBadge.style.background = '';
        chatLimitBadge.style.color = '';
    }
}

// Setup user dropdown toggle
function setupUserDropdown() {
    const avatarBtn = document.getElementById('userAvatarBtn');
    const dropdown = document.getElementById('userDropdown');
    const backdrop = document.getElementById('userDropdownBackdrop');
    const logoutBtn = document.getElementById('logoutBtn');
    
    if (!avatarBtn || !dropdown) return;
    
    function closeDropdown() {
        dropdown.classList.remove('open');
        if (backdrop) backdrop.classList.remove('open');
    }
    
    function openDropdown() {
        dropdown.classList.add('open');
        if (backdrop) backdrop.classList.add('open');
    }
    
    avatarBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (dropdown.classList.contains('open')) {
            closeDropdown();
        } else {
            openDropdown();
        }
    });
    
    // Close dropdown when clicking backdrop
    if (backdrop) {
        backdrop.addEventListener('click', closeDropdown);
    }
    
    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
        if (!dropdown.contains(e.target) && !avatarBtn.contains(e.target)) {
            closeDropdown();
        }
    });
    
    // Logout handler
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            try {
                await fetch('/api/auth/logout', { 
                    method: 'POST',
                    credentials: 'include'
                });
                
                // Clear localStorage
                localStorage.removeItem('yonoo_user_email');
                localStorage.removeItem('yonoo_user_id');
                localStorage.removeItem('yonoo_user_tier');
                currentUser = null;
                
                // Update UI
                updateUserUI(null);
                dropdown.classList.remove('open');
                
                // Reload to reset state
                window.location.reload();
            } catch (error) {
                console.error('Logout failed:', error);
            }
        });
    }
}

// Model display labels with provider names
const MODEL_LABELS = {
  "openai-gpt-5.2": "GPT-5.2 · OpenAI",
  "openai-gpt-5.2-pro": "GPT-5.2 Pro · OpenAI",
  "openai-gpt-5.2-instant": "GPT-5.2 Instant · OpenAI",
  "openai-dalle-3": "DALL-E 3 · OpenAI",
  "openai-sora": "Sora · OpenAI",
  "anthropic-claude-4.5-sonnet": "Claude 4.5 Sonnet · Anthropic",
  "google-gemini-2.5-flash": "Gemini 2.5 Flash · Google",
  "xai-grok-3": "Grok 3 · xAI",
  "deepseek-v3.2": "DeepSeek V3.2",
  "perplexity-sonar-pro": "Perplexity Sonar Pro",
  "meta-llama-3.3-70b": "Llama 3.3 · Meta"
};

const ChatState = {
    STORAGE_KEY: 'yonoo_chats',
    FEEDBACK_KEY: 'yonoo_feedback',
    
    getChats() {
        const data = localStorage.getItem(this.STORAGE_KEY);
        return data ? JSON.parse(data) : {};
    },
    
    saveChats(chats) {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(chats));
    },
    
    getFeedback() {
        const data = localStorage.getItem(this.FEEDBACK_KEY);
        return data ? JSON.parse(data) : {};
    },
    
    saveFeedback(feedback) {
        localStorage.setItem(this.FEEDBACK_KEY, JSON.stringify(feedback));
    },
    
    newChat(taskType) {
        const chats = this.getChats();
        if (!chats[taskType]) {
            chats[taskType] = [];
        }
        
        const chatId = `chat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const newChat = {
            id: chatId,
            taskType: taskType,
            title: 'New Chat',
            messages: [],
            createdAt: Date.now(),
            updatedAt: Date.now()
        };
        
        chats[taskType].unshift(newChat);
        this.saveChats(chats);
        return newChat;
    },
    
    saveChat(chatId, taskType, messages) {
        const chats = this.getChats();
        if (!chats[taskType]) {
            chats[taskType] = [];
        }
        
        const chatIndex = chats[taskType].findIndex(c => c.id === chatId);
        
        if (chatIndex >= 0) {
            chats[taskType][chatIndex].messages = messages;
            chats[taskType][chatIndex].updatedAt = Date.now();
            
            if (messages.length > 0 && chats[taskType][chatIndex].title === 'New Chat') {
                const firstUserMsg = messages.find(m => m.role === 'user');
                if (firstUserMsg) {
                    chats[taskType][chatIndex].title = this.generateTitle(firstUserMsg.content);
                }
            }
        }
        
        this.saveChats(chats);
    },
    
    loadChat(chatId, taskType) {
        const chats = this.getChats();
        if (!chats[taskType]) return null;
        return chats[taskType].find(c => c.id === chatId);
    },
    
    deleteChat(chatId, taskType) {
        const chats = this.getChats();
        if (!chats[taskType]) return;
        
        chats[taskType] = chats[taskType].filter(c => c.id !== chatId);
        this.saveChats(chats);
    },
    
    getChatsForTask(taskType) {
        const chats = this.getChats();
        return chats[taskType] || [];
    },
    
    generateTitle(text) {
        const cleaned = text.trim().replace(/\s+/g, ' ');
        return cleaned.length > 50 ? cleaned.substring(0, 47) + '...' : cleaned;
    },
    
    searchChats(taskType, query) {
        const chats = this.getChatsForTask(taskType);
        if (!query) return chats;
        
        const lowerQuery = query.toLowerCase();
        return chats.filter(chat => {
            if (chat.title.toLowerCase().includes(lowerQuery)) return true;
            return chat.messages.some(msg => 
                msg.content.toLowerCase().includes(lowerQuery)
            );
        }).map(chat => {
            // Find the first matching message for navigation
            const matchingMsg = chat.messages.find(msg => 
                msg.content.toLowerCase().includes(lowerQuery)
            );
            return {
                ...chat,
                searchQuery: query,
                matchingMessageId: matchingMsg?.id || null,
                matchingPreview: matchingMsg ? getHighlightedPreview(matchingMsg.content, query) : null
            };
        });
    }
};

// Helper function to get highlighted preview for search results
function getHighlightedPreview(content, query) {
    const lowerContent = content.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const matchIndex = lowerContent.indexOf(lowerQuery);
    
    if (matchIndex === -1) return content.substring(0, 60) + '...';
    
    // Get context around the match
    const start = Math.max(0, matchIndex - 20);
    const end = Math.min(content.length, matchIndex + query.length + 40);
    let preview = content.substring(start, end);
    
    if (start > 0) preview = '...' + preview;
    if (end < content.length) preview = preview + '...';
    
    return preview;
}

// Track current search query for highlighting
let currentSearchQuery = '';

let currentTaskType = 'default';
let currentChatId = null;
let conversationHistory = [];
let composerMode = 'default'; // Composer mode state

// Composer mode configuration
const COMPOSER_MODES = {
    default: { label: 'Default', icon: 'chat', description: 'Auto-routes to best AI' },
    upload: { label: 'Add photos & files', icon: 'attach_file', description: 'Upload images, PDFs, documents' },
    coding: { label: 'Coding', icon: 'code', description: 'Programming help (GLM-4.7 → Claude fallback)' },
    dalle: { label: 'DALL-E', icon: 'palette', description: 'Artistic & creative images (OpenAI)' },
    nanobanana: { label: 'Nano Banana', icon: 'auto_awesome', description: 'Photorealistic & face consistency (Google)' },
    video: { label: 'Create video', icon: 'videocam', description: 'Generate videos with Sora' },
    deep_research: { label: 'Deep research', icon: 'science', description: 'In-depth analysis with sources' },
    shopping: { label: 'Shopping research', icon: 'shopping_cart', description: 'Find and compare products' },
    agent: { label: 'Agent mode', icon: 'smart_toy', description: 'Multi-step task planning' },
    study: { label: 'Study and learn', icon: 'school', description: 'Educational explanations' },
    quiz: { label: 'Quizzes', icon: 'quiz', description: 'Test your knowledge interactively' },
    web_search: { label: 'Web search', icon: 'travel_explore', description: 'Real-time web information' },
    canvas: { label: 'Canvas', icon: 'draw', description: 'Collaborative editing mode' }
};

const chatContainer = document.getElementById('chatContainer');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const taskButtons = document.querySelectorAll('.task-btn');
const sidebarToggle = document.getElementById('sidebarToggle');
const sidebar = document.getElementById('sidebar');
const newChatBtn = document.getElementById('newChatBtn');
const importChatsBtn = document.getElementById('importChatsBtn');
const chatList = document.getElementById('chatList');
const chatSearch = document.getElementById('chatSearch');
const backBtn = document.getElementById('backBtn');

function initializeApp() {
    if (window.innerWidth <= 1024) {
        sidebar.classList.add('collapsed');
    }
    
    const existingChats = ChatState.getChatsForTask(currentTaskType);
    if (existingChats.length === 0) {
        const newChat = ChatState.newChat(currentTaskType);
        currentChatId = newChat.id;
        conversationHistory = [];
        clearChatContainer();
    } else {
        loadChatById(existingChats[0].id);
    }
    
    renderChatList();
}

sidebarToggle.addEventListener('click', () => {
    sidebar.classList.toggle('collapsed');
});

// Theme toggle functionality
const themeToggle = document.getElementById('themeToggle');
if (themeToggle) {
    themeToggle.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';
        
        if (newTheme === 'light') {
            document.documentElement.setAttribute('data-theme', 'light');
        } else {
            document.documentElement.removeAttribute('data-theme');
        }
        
        localStorage.setItem('yonoo-theme-v2', newTheme);
    });
}

// QR Share button functionality
const shareQrBtn = document.getElementById('shareQrBtn');
const qrModal = document.getElementById('qrModal');
const qrCodeContainer = document.getElementById('qrCodeContainer');

if (shareQrBtn && qrModal) {
    shareQrBtn.addEventListener('click', () => {
        // Generate simple SVG QR code for yonoo.ai
        if (!qrCodeContainer.querySelector('img')) {
            const qrImg = document.createElement('img');
            qrImg.src = 'https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=https://yonoo.ai';
            qrImg.alt = 'Yonoo QR Code';
            qrImg.style.width = '180px';
            qrImg.style.height = '180px';
            qrCodeContainer.appendChild(qrImg);
        }
        qrModal.classList.add('active');
    });
}

// Mobile hamburger menu functionality
const hamburgerToggle = document.getElementById('hamburgerToggle');
const mobileMenuDropdown = document.getElementById('mobileMenuDropdown');
const mobileThemeToggle = document.getElementById('mobileThemeToggle');
const mobileThemeIcon = document.getElementById('mobileThemeIcon');
const mobileThemeText = document.getElementById('mobileThemeText');

// LEFT hamburger - Mobile sidebar toggle (same pattern as right hamburger)
const mobileSidebarToggleBtn = document.getElementById('mobileSidebarToggle');
const sidebarOverlayEl = document.getElementById('sidebarOverlay');

if (mobileSidebarToggleBtn && sidebar && sidebarOverlayEl) {
    // Force direct touch event handling for iOS/Safari
    const toggleSidebar = (e) => {
        if (e) {
            e.stopPropagation();
        }
        console.log('Toggle Sidebar triggered');
        
        // CRITICAL: Remove desktop 'collapsed' class before toggling 'open'
        // This prevents CSS specificity conflicts
        sidebar.classList.remove('collapsed');
        
        const isOpen = sidebar.classList.toggle('open');
        sidebarOverlayEl.classList.toggle('open', isOpen);
        document.body.classList.toggle('sidebar-open', isOpen);
    };

    mobileSidebarToggleBtn.addEventListener('click', toggleSidebar);
    mobileSidebarToggleBtn.addEventListener('touchstart', (e) => {
        e.stopPropagation();
        // Just stop propagation, let click handle it or handle it here
    }, { passive: true });
    
    // Close sidebar when clicking overlay
    const closeSidebar = (e) => {
        if (e) {
            e.stopPropagation();
            if (e.type === 'touchend') e.preventDefault();
        }
        sidebar.classList.remove('open');
        sidebarOverlayEl.classList.remove('open');
        document.body.classList.remove('sidebar-open');
    };

    sidebarOverlayEl.addEventListener('click', closeSidebar);
    sidebarOverlayEl.addEventListener('touchend', closeSidebar);
}

// RIGHT hamburger - Settings dropdown
if (hamburgerToggle && mobileMenuDropdown) {
    hamburgerToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        mobileMenuDropdown.classList.toggle('open');
    });
    
    // Update mobile theme toggle text based on current theme (light is default)
    function updateMobileThemeButton() {
        const currentTheme = localStorage.getItem('yonoo-theme-v2') || 'light';
        if (mobileThemeIcon && mobileThemeText) {
            if (currentTheme === 'light') {
                mobileThemeIcon.textContent = 'dark_mode';
                mobileThemeText.textContent = 'Dark Mode';
            } else {
                mobileThemeIcon.textContent = 'light_mode';
                mobileThemeText.textContent = 'Light Mode';
            }
        }
    }
    updateMobileThemeButton();
    
    // Mobile theme toggle button
    if (mobileThemeToggle) {
        mobileThemeToggle.addEventListener('click', () => {
            const currentTheme = document.documentElement.getAttribute('data-theme');
            const newTheme = currentTheme === 'light' ? 'dark' : 'light';
            
            if (newTheme === 'light') {
                document.documentElement.setAttribute('data-theme', 'light');
            } else {
                document.documentElement.removeAttribute('data-theme');
            }
            
            localStorage.setItem('yonoo-theme-v2', newTheme);
            updateMobileThemeButton();
            mobileMenuDropdown.classList.remove('open');
        });
    }
}

// Close sidebar when clicking outside on mobile
document.addEventListener('click', (e) => {
    if (window.innerWidth <= 768) {
        const isSidebarClick = sidebar.contains(e.target);
        const isToggleClick = sidebarToggle && sidebarToggle.contains(e.target);
        const mobileSidebarToggle = document.getElementById('mobileSidebarToggle');
        const isMobileToggleClick = mobileSidebarToggle && mobileSidebarToggle.contains(e.target);
        const sidebarOverlay = document.getElementById('sidebarOverlay');
        const isOverlayClick = sidebarOverlay && sidebarOverlay.contains(e.target);
        
        // Skip if clicking toggle buttons or sidebar itself
        if (isSidebarClick || isToggleClick || isMobileToggleClick) {
            return;
        }
        
        // Close mobile sidebar only when clicking the overlay (not anywhere)
        if (isOverlayClick && sidebar.classList.contains('open')) {
            sidebar.classList.remove('open');
            sidebarOverlay.classList.remove('open');
            document.body.classList.remove('sidebar-open');
        }
        // Note: Don't add collapsed class on mobile - it conflicts with open class
    }
    
    // Close mobile menu dropdown when clicking outside
    if (mobileMenuDropdown && mobileMenuDropdown.classList.contains('open')) {
        const isMenuClick = mobileMenuDropdown.contains(e.target);
        const isHamburgerClick = hamburgerToggle && hamburgerToggle.contains(e.target);
        const mobileSidebarToggle = document.getElementById('mobileSidebarToggle');
        const isMobileToggleClick = mobileSidebarToggle && mobileSidebarToggle.contains(e.target);
        
        if (!isMenuClick && !isHamburgerClick && !isMobileToggleClick) {
            mobileMenuDropdown.classList.remove('open');
        }
    }
});

// Mobile bottom sheet for mode selection
const moreModesBtn = document.getElementById('moreModesBtn');
const modesBottomSheet = document.getElementById('modesBottomSheet');
const modesSheetBackdrop = document.getElementById('modesSheetBackdrop');
const modesSheetClose = document.getElementById('modesSheetClose');
const modesSheetItems = document.querySelectorAll('.modes-sheet-item');

function openModesSheet() {
    if (modesBottomSheet && modesSheetBackdrop) {
        modesBottomSheet.classList.add('open');
        modesSheetBackdrop.classList.add('open');
    }
}

function closeModesSheet() {
    if (modesBottomSheet && modesSheetBackdrop) {
        modesBottomSheet.classList.remove('open');
        modesSheetBackdrop.classList.remove('open');
    }
}

if (moreModesBtn) {
    moreModesBtn.addEventListener('click', openModesSheet);
}

if (modesSheetClose) {
    modesSheetClose.addEventListener('click', closeModesSheet);
}

if (modesSheetBackdrop) {
    modesSheetBackdrop.addEventListener('click', closeModesSheet);
}

// Handle mode selection from bottom sheet
modesSheetItems.forEach(item => {
    item.addEventListener('click', () => {
        const task = item.dataset.task;
        
        // Find and click the corresponding input task button to trigger the full handler
        const matchingInputBtn = document.querySelector(`.input-task-btn[data-task="${task}"]`);
        if (matchingInputBtn) {
            matchingInputBtn.click();
        }
        
        // Update bottom sheet items
        modesSheetItems.forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        
        closeModesSheet();
    });
});

backBtn.addEventListener('click', () => {
    // Navigate back to home page
    window.location.href = '/';
});

// Make logo clickable to go home
const sidebarLogo = document.querySelector('.sidebar-logo');
if (sidebarLogo) {
    sidebarLogo.style.cursor = 'pointer';
    sidebarLogo.addEventListener('click', (e) => {
        e.preventDefault();
        window.location.href = '/';
    });
}

newChatBtn.addEventListener('click', () => {
    const newChat = ChatState.newChat(currentTaskType);
    currentChatId = newChat.id;
    conversationHistory = [];
    clearChatContainer();
    renderChatList();
    
    // Enable chat mode on mobile
    if (window.innerWidth <= 768) {
        document.body.classList.add('mobile-chat-active');
        sidebar.classList.add('collapsed');
    }
    
    messageInput.focus();
});

// Import chats button - redirect to settings import section
if (importChatsBtn) {
    importChatsBtn.addEventListener('click', () => {
        window.location.href = '/settings#import';
    });
}

chatSearch.addEventListener('input', (e) => {
    const query = e.target.value;
    currentSearchQuery = query;
    const filtered = ChatState.searchChats(currentTaskType, query);
    renderChatList(filtered, query);
});

taskButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        taskButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentTaskType = btn.dataset.task;
        
        // Also sync the input task buttons
        document.querySelectorAll('.input-task-btn').forEach(b => b.classList.remove('active'));
        const matchingInputBtn = document.querySelector(`.input-task-btn[data-task="${currentTaskType}"]`);
        if (matchingInputBtn) matchingInputBtn.classList.add('active');
        
        const existingChats = ChatState.getChatsForTask(currentTaskType);
        if (existingChats.length === 0) {
            const newChat = ChatState.newChat(currentTaskType);
            currentChatId = newChat.id;
            conversationHistory = [];
            clearChatContainer();
        } else {
            loadChatById(existingChats[0].id);
        }
        
        chatSearch.value = '';
        renderChatList();
        
        // Enable chat mode on mobile when selecting a task
        if (window.innerWidth <= 768) {
            document.body.classList.add('mobile-chat-active');
        }
    });
});

// Wire up Gemini-style input task tiles
const inputTaskButtons = document.querySelectorAll('.input-task-btn');
inputTaskButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        // Update input task buttons
        inputTaskButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        // Sync header task buttons
        taskButtons.forEach(b => b.classList.remove('active'));
        const matchingHeaderBtn = document.querySelector(`.task-btn[data-task="${btn.dataset.task}"]`);
        if (matchingHeaderBtn) matchingHeaderBtn.classList.add('active');
        
        currentTaskType = btn.dataset.task;
        
        // Focus the input
        messageInput.focus();
    });
});

// Update has-chat class based on chat state
function updateHasChatClass() {
    const welcomeMsg = document.querySelector('.welcome-message');
    const messageCount = chatContainer.querySelectorAll('.message').length;
    
    // If welcome message is visible OR no messages, we're in welcome state
    if (welcomeMsg || messageCount === 0) {
        document.body.classList.remove('has-chat');
    } else {
        document.body.classList.add('has-chat');
    }
}

// Initial check
updateHasChatClass();

sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

// ========================================
// COMPOSER MODE MENU HANDLERS
// ========================================

const composerPlusBtn = document.getElementById('composerPlusBtn');
const composerMenu = document.getElementById('composerMenu');
const composerModeBadge = document.getElementById('composerModeBadge');
const modeBadgeIcon = document.getElementById('modeBadgeIcon');
const modeBadgeLabel = document.getElementById('modeBadgeLabel');
const modeClearBtn = document.getElementById('modeClearBtn');

// Toggle composer menu
if (composerPlusBtn) {
    composerPlusBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        composerMenu.classList.toggle('show');
        composerPlusBtn.classList.toggle('active');
    });
}

// Close menu when clicking outside
document.addEventListener('click', (e) => {
    if (composerMenu && !composerMenu.contains(e.target) && !composerPlusBtn.contains(e.target)) {
        composerMenu.classList.remove('show');
        composerPlusBtn.classList.remove('active');
    }
});

// Handle mode selection using event delegation
if (composerMenu) {
    composerMenu.addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent document click from firing
        const item = e.target.closest('.composer-menu-item');
        if (item) {
            const mode = item.dataset.mode;
            console.log('Composer mode selected:', mode);
            
            // CRITICAL: For upload mode on mobile, trigger file input DIRECTLY from user gesture
            // Mobile browsers block programmatic clicks that aren't from direct user interaction
            if (mode === 'upload') {
                const fileInputEl = document.getElementById('fileInput');
                if (fileInputEl) {
                    fileInputEl.click(); // Direct click from user gesture
                }
            }
            
            setComposerMode(mode);
            composerMenu.classList.remove('show');
            composerPlusBtn.classList.remove('active');
        }
    });
}

// Clear mode button
if (modeClearBtn) {
    modeClearBtn.addEventListener('click', () => {
        setComposerMode('default');
    });
}

// File upload handling
const fileInput = document.getElementById('fileInput');
const filePreviewArea = document.getElementById('filePreviewArea');
const filePreviewItems = document.getElementById('filePreviewItems');
let selectedFiles = [];

function setComposerMode(mode) {
    composerMode = mode;
    const config = COMPOSER_MODES[mode];
    
    if (mode === 'default') {
        composerModeBadge.style.display = 'none';
        messageInput.placeholder = 'Ask. And Yonoo It';
    } else {
        composerModeBadge.style.display = 'flex';
        modeBadgeIcon.innerHTML = `<span class="material-icons">${config.icon}</span>`;
        modeBadgeLabel.textContent = `Mode: ${config.label}`;
        messageInput.placeholder = config.description;
    }
    
    // If upload mode, trigger file picker
    if (mode === 'upload' && fileInput) {
        fileInput.click();
    }
    
    // Focus input after mode change
    messageInput.focus();
}

// Handle file selection
if (fileInput) {
    fileInput.addEventListener('change', (e) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;
        
        files.forEach(file => {
            // Add to selected files array
            selectedFiles.push(file);
            
            // Create preview item
            const previewItem = document.createElement('div');
            previewItem.className = 'file-preview-item';
            previewItem.dataset.fileName = file.name;
            
            // Check if image for thumbnail
            if (file.type.startsWith('image/')) {
                const img = document.createElement('img');
                img.src = URL.createObjectURL(file);
                previewItem.appendChild(img);
            } else {
                const icon = document.createElement('div');
                icon.className = 'file-icon';
                icon.innerHTML = '<span class="material-icons">description</span>';
                previewItem.appendChild(icon);
            }
            
            // File name
            const nameSpan = document.createElement('span');
            nameSpan.className = 'file-name';
            nameSpan.textContent = file.name;
            previewItem.appendChild(nameSpan);
            
            // Remove button
            const removeBtn = document.createElement('button');
            removeBtn.className = 'remove-file';
            removeBtn.innerHTML = '×';
            removeBtn.addEventListener('click', () => {
                selectedFiles = selectedFiles.filter(f => f.name !== file.name);
                previewItem.remove();
                if (selectedFiles.length === 0) {
                    filePreviewArea.style.display = 'none';
                    setComposerMode('default');
                }
            });
            previewItem.appendChild(removeBtn);
            
            filePreviewItems.appendChild(previewItem);
        });
        
        // Show preview area
        filePreviewArea.style.display = 'block';
        
        // Clear file input for next selection
        fileInput.value = '';
    });
}

// Handle prompt suggestion buttons
const promptSuggestionBtns = document.querySelectorAll('.prompt-suggestion-btn');
promptSuggestionBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const prompt = btn.getAttribute('data-prompt');
        messageInput.value = prompt + ' ';
        messageInput.focus();
        
        // Auto-adjust textarea height
        messageInput.style.height = 'auto';
        messageInput.style.height = messageInput.scrollHeight + 'px';
    });
});

async function sendMessage() {
    const message = messageInput.value.trim();
    
    if (!message) return;
    
    // Check limits for anonymous users
    if (!isLoggedIn()) {
        const limits = await VisitorTracker.getLimits();
        if (limits.requiresEmail) {
            showEmailWall('You\'ve used your 50 free chats this week. Sign up to continue with unlimited access to all 8 AI models!');
            return;
        }
    }
    
    const welcomeMsg = document.querySelector('.welcome-message');
    if (welcomeMsg) {
        welcomeMsg.remove();
    }
    
    // Update has-chat class to show header tiles
    updateHasChatClass();
    
    const userMsgId = generateMessageId();
    conversationHistory.push({ role: 'user', content: message, id: userMsgId });
    addMessage('user', message, null, null, null, null, null, userMsgId);
    messageInput.value = '';
    sendBtn.disabled = true;
    
    const loadingDiv = showLoading();
    
    try {
        const userEmail = localStorage.getItem('yonoo_user_email') || null;
        const userId = localStorage.getItem('yonoo_user_id') || null;
        
        let response;
        
        // Check if we have files to upload
        if (selectedFiles && selectedFiles.length > 0) {
            // Use FormData for file uploads
            const formData = new FormData();
            formData.append('message', message);
            formData.append('taskType', currentTaskType);
            formData.append('composerMode', composerMode);
            formData.append('conversationHistory', JSON.stringify(conversationHistory.slice(0, -1)));
            if (userEmail) formData.append('userEmail', userEmail);
            if (userId) formData.append('userId', userId);
            
            // Append each file
            selectedFiles.forEach((file, index) => {
                formData.append('files', file);
            });
            
            const headers = {};
            if (userId) headers['x-user-id'] = userId;
            
            response = await fetch('/yonoo/chat', {
                method: 'POST',
                headers: headers,
                body: formData
            });
            
            // Clear selected files after sending
            selectedFiles = [];
            if (filePreviewArea) filePreviewArea.style.display = 'none';
            if (filePreviewItems) filePreviewItems.innerHTML = '';
        } else {
            // No files - use JSON
            const headers = {
                'Content-Type': 'application/json',
            };
            
            if (userId) {
                headers['x-user-id'] = userId;
            }
            
            response = await fetch('/yonoo/chat', {
                method: 'POST',
                headers: headers,
                body: JSON.stringify({
                    message: message,
                    taskType: currentTaskType,
                    composerMode: composerMode,
                    conversationHistory: conversationHistory.slice(0, -1),
                    userEmail: userEmail,
                    userId: userId
                })
            });
        }
        
        const data = await response.json();
        
        if (response.status === 401) {
            loadingDiv.remove();
            conversationHistory.pop();
            localStorage.removeItem('yonoo_user_email');
            localStorage.removeItem('yonoo_user_id');
            localStorage.removeItem('yonoo_user_tier');
            document.getElementById('email-modal').style.display = 'flex';
            addMessage('assistant', 'Please log in again to continue chatting.');
            return;
        }
        
        if (response.status === 403 && data.error === 'limit_reached') {
            loadingDiv.remove();
            conversationHistory.pop();
            addMessage('assistant', data.message);
            displayUpgradePrompt();
            return;
        }
        
        // Handle video/image limit reached or generation failed
        if (data.type === 'error' && data.message) {
            loadingDiv.remove();
            conversationHistory.pop();
            addMessage('assistant', data.message);
            if (data.error === 'video_limit_reached' || data.error === 'image_limit_reached') {
                displayUpgradePrompt();
            }
            return;
        }
        
        if (!response.ok) {
            throw new Error(data.message || 'Failed to get response from Yonoo');
        }
        
        loadingDiv.remove();
        console.log('🔍 DEBUG: Response type:', data.type, 'Model:', data.model, 'ModelId:', data.modelId, 'Mode:', data.modeUsed || data.mode);
        const assistantMsgId = generateMessageId();
        
        // Handle video responses
        if (data.type === 'video' && (data.videoUrl || data.videoId)) {
            const videoContent = `[Video: ${data.promptUsed || 'Generated Video'}]`;
            conversationHistory.push({ 
                role: 'assistant', 
                content: videoContent, 
                model: data.model, 
                modelId: 'openai-sora',
                type: 'video',
                videoUrl: data.videoUrl,
                videoId: data.videoId,
                modeUsed: data.mode,
                id: assistantMsgId 
            });
            addVideoMessage(data.videoUrl, data.videoId, data.model, data.promptUsed, data.duration, assistantMsgId);
            
            // Track video usage (counts as image usage)
            if (!isLoggedIn()) {
                VisitorTracker.trackImage();
            }
        }
        // Handle image responses
        else if (data.type === 'image' && data.imageUrl) {
            const imageContent = `![Generated Image](${data.imageUrl})`;
            conversationHistory.push({ 
                role: 'assistant', 
                content: imageContent, 
                model: data.model, 
                modelId: 'openai-dalle-3',
                type: 'image',
                imageUrl: data.imageUrl,
                modeUsed: data.mode,
                id: assistantMsgId 
            });
            addImageMessage(data.imageUrl, data.model, data.promptUsed, data.mode, assistantMsgId);
            
            // Track image usage for anonymous users
            if (!isLoggedIn()) {
                VisitorTracker.trackImage();
            }
        } else {
            // Handle text responses
            conversationHistory.push({ role: 'assistant', content: data.reply, model: data.model, modelId: data.modelId, sources: data.sources, reasoning: data.reasoning, modeUsed: data.modeUsed, id: assistantMsgId });
            addMessage('assistant', data.reply, data.model, data.modelId, data.sources, data.reasoning, data.modeUsed, assistantMsgId);
            
            // Track chat usage for anonymous users
            if (!isLoggedIn()) {
                VisitorTracker.trackChat();
            }
        }
        
        ChatState.saveChat(currentChatId, currentTaskType, conversationHistory);
        renderChatList();
        
    } catch (error) {
        loadingDiv.remove();
        conversationHistory.pop();
        addMessage('assistant', 'Sorry, I encountered an error. Please make sure the backend is running and try again.');
        console.error('Error:', error);
    } finally {
        sendBtn.disabled = false;
        messageInput.focus();
    }
}

function generateMessageId() {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function addMessage(role, content, modelName = null, modelId = null, sources = null, reasoning = null, modeUsed = null, messageId = null) {
    const msgId = messageId || generateMessageId();
    
    if (document.querySelector(`[data-message-id="${msgId}"]`)) {
        return;
    }
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;
    messageDiv.setAttribute('data-message-id', msgId);
    
    const wrapperDiv = document.createElement('div');
    wrapperDiv.className = 'message-wrapper';
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    
    // Check if content contains a markdown image (handle whitespace and text around it)
    const imageMatch = content.trim().match(/!\[([^\]]*)\]\((https?:\/\/[^)]+)\)/);
    if (imageMatch) {
        // Render as actual image
        const img = document.createElement('img');
        img.src = imageMatch[2];
        img.alt = imageMatch[1] || 'Generated image';
        img.style.cssText = 'max-width: 100%; height: auto; border-radius: 12px; display: block;';
        img.loading = 'lazy';
        contentDiv.appendChild(img);
    } else {
        // Format content: escape HTML, convert newlines to <br>, and render markdown-style bold
        const formattedContent = content
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/\n/g, '<br>')
            .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
        contentDiv.innerHTML = formattedContent;
    }
    
    wrapperDiv.appendChild(contentDiv);
    
    if (role === 'assistant') {
        // Attribution section with model badge, mode badge, and reasoning
        const attributionDiv = document.createElement('div');
        attributionDiv.className = 'message-attribution';
        
        if (modelName || modelId) {
            // Use MODEL_LABELS if modelId is available, otherwise fallback to modelName
            const displayLabel = modelId && MODEL_LABELS[modelId] ? MODEL_LABELS[modelId] : modelName;
            
            const modelBadge = document.createElement('span');
            modelBadge.className = 'attribution-badge model-badge';
            modelBadge.innerHTML = `<span class="material-icons" style="font-size: 12px;">smart_toy</span>${displayLabel}`;
            attributionDiv.appendChild(modelBadge);
        }
        
        // Show mode badge if a special mode was used
        if (modeUsed && modeUsed !== 'default' && COMPOSER_MODES[modeUsed]) {
            const modeBadge = document.createElement('span');
            modeBadge.className = 'attribution-badge mode-badge';
            modeBadge.innerHTML = `<span class="material-icons" style="font-size: 12px;">${COMPOSER_MODES[modeUsed].icon}</span>${COMPOSER_MODES[modeUsed].label}`;
            attributionDiv.appendChild(modeBadge);
        }
        
        // Show reasoning if available
        if (reasoning) {
            const reasoningSpan = document.createElement('span');
            reasoningSpan.className = 'attribution-reason';
            reasoningSpan.textContent = reasoning;
            attributionDiv.appendChild(reasoningSpan);
        }
        
        wrapperDiv.appendChild(attributionDiv);
        
        if (sources && sources.length > 0) {
            const sourcesDiv = document.createElement('div');
            sourcesDiv.className = 'sources';
            sourcesDiv.innerHTML = `
                <div class="sources-title">Sources:</div>
                ${sources.map((source, i) => {
                    // Handle both string URLs and object format {url, title}
                    const url = typeof source === 'string' ? source : (source.url || source);
                    const title = typeof source === 'object' ? (source.title || url) : url;
                    const displayTitle = title.length > 60 ? title.substring(0, 60) + '...' : title;
                    
                    return `
                        <a href="${url}" target="_blank" rel="noopener noreferrer" class="source-link">
                            <span class="source-number">${i + 1}</span>
                            <span class="source-text">${displayTitle}</span>
                        </a>
                    `;
                }).join('')}
            `;
            wrapperDiv.appendChild(sourcesDiv);
        }
        
        const actionsDiv = createMessageActions(content);
        wrapperDiv.appendChild(actionsDiv);
    }
    
    messageDiv.appendChild(wrapperDiv);
    chatContainer.appendChild(messageDiv);
    
    chatContainer.scrollTop = chatContainer.scrollHeight;
    
    // Update has-chat state whenever a message is added
    updateHasChatClass();
}

function addImageMessage(imageUrl, modelName, promptUsed, modeUsed, messageId) {
    const msgId = messageId || generateMessageId();
    
    if (document.querySelector(`[data-message-id="${msgId}"]`)) {
        return;
    }
    
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message assistant';
    messageDiv.setAttribute('data-message-id', msgId);
    
    const wrapperDiv = document.createElement('div');
    wrapperDiv.className = 'message-wrapper';
    
    // Image container
    const imageContainer = document.createElement('div');
    imageContainer.className = 'image-message-container';
    imageContainer.style.cssText = 'max-width: 512px; border-radius: 12px; overflow: hidden; border: 1px solid rgba(155, 255, 94, 0.2);';
    
    const img = document.createElement('img');
    img.src = imageUrl;
    img.alt = promptUsed || 'Generated image';
    img.style.cssText = 'width: 100%; height: auto; display: block;';
    img.loading = 'lazy';
    
    imageContainer.appendChild(img);
    wrapperDiv.appendChild(imageContainer);
    
    // Image actions
    const imageActions = document.createElement('div');
    imageActions.style.cssText = 'display: flex; gap: 8px; margin-top: 8px;';
    
    const downloadBtn = document.createElement('a');
    downloadBtn.href = imageUrl;
    downloadBtn.target = '_blank';
    downloadBtn.rel = 'noopener noreferrer';
    downloadBtn.className = 'attribution-badge model-badge';
    downloadBtn.style.cssText = 'text-decoration: none; cursor: pointer;';
    downloadBtn.innerHTML = '<span class="material-icons" style="font-size: 12px;">download</span> Download';
    imageActions.appendChild(downloadBtn);
    
    const openBtn = document.createElement('a');
    openBtn.href = imageUrl;
    openBtn.target = '_blank';
    openBtn.rel = 'noopener noreferrer';
    openBtn.className = 'attribution-badge mode-badge';
    openBtn.style.cssText = 'text-decoration: none; cursor: pointer;';
    openBtn.innerHTML = '<span class="material-icons" style="font-size: 12px;">open_in_new</span> Open';
    imageActions.appendChild(openBtn);
    
    wrapperDiv.appendChild(imageActions);
    
    // Attribution
    const attributionDiv = document.createElement('div');
    attributionDiv.className = 'message-attribution';
    
    const modelBadge = document.createElement('span');
    modelBadge.className = 'attribution-badge model-badge';
    modelBadge.innerHTML = '<span class="material-icons" style="font-size: 12px;">image</span>DALL-E 3';
    attributionDiv.appendChild(modelBadge);
    
    if (modeUsed) {
        const modeBadge = document.createElement('span');
        modeBadge.className = 'attribution-badge mode-badge';
        modeBadge.innerHTML = '<span class="material-icons" style="font-size: 12px;">auto_awesome</span>Create Image';
        attributionDiv.appendChild(modeBadge);
    }
    
    wrapperDiv.appendChild(attributionDiv);
    messageDiv.appendChild(wrapperDiv);
    chatContainer.appendChild(messageDiv);
    
    chatContainer.scrollTop = chatContainer.scrollHeight;
    
    // Update has-chat state whenever an image is added
    updateHasChatClass();
}

function addVideoMessage(videoUrl, videoId, modelName, promptUsed, duration, messageId) {
    const msgId = messageId || generateMessageId();
    
    if (document.querySelector(`[data-message-id="${msgId}"]`)) {
        return;
    }
    
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message assistant';
    messageDiv.setAttribute('data-message-id', msgId);
    
    const wrapperDiv = document.createElement('div');
    wrapperDiv.className = 'message-wrapper';
    
    // Video container
    const videoContainer = document.createElement('div');
    videoContainer.className = 'video-message-container';
    videoContainer.style.cssText = 'max-width: 640px; border-radius: 12px; overflow: hidden; border: 1px solid rgba(48, 246, 255, 0.3); background: #0A0A1A;';
    
    if (videoUrl) {
        const video = document.createElement('video');
        video.src = videoUrl;
        video.controls = true;
        video.autoplay = true;
        video.muted = true;
        video.loop = true;
        video.style.cssText = 'width: 100%; height: auto; display: block;';
        video.setAttribute('playsinline', '');
        videoContainer.appendChild(video);
    } else {
        // Video not yet available - show placeholder
        const placeholder = document.createElement('div');
        placeholder.style.cssText = 'padding: 40px; text-align: center; color: var(--text-secondary);';
        placeholder.innerHTML = `
            <span class="material-icons" style="font-size: 48px; color: var(--neon-cyan);">movie</span>
            <p style="margin-top: 12px;">Video generated! ID: ${videoId}</p>
            <p style="font-size: 12px; opacity: 0.7;">Duration: ${duration || 8} seconds</p>
        `;
        videoContainer.appendChild(placeholder);
    }
    
    wrapperDiv.appendChild(videoContainer);
    
    // Video actions
    const videoActions = document.createElement('div');
    videoActions.style.cssText = 'display: flex; gap: 8px; margin-top: 8px;';
    
    if (videoUrl) {
        const downloadBtn = document.createElement('a');
        downloadBtn.href = videoUrl;
        downloadBtn.target = '_blank';
        downloadBtn.rel = 'noopener noreferrer';
        downloadBtn.className = 'attribution-badge model-badge';
        downloadBtn.style.cssText = 'text-decoration: none; cursor: pointer;';
        downloadBtn.innerHTML = '<span class="material-icons" style="font-size: 12px;">download</span> Download';
        videoActions.appendChild(downloadBtn);
        
        const openBtn = document.createElement('a');
        openBtn.href = videoUrl;
        openBtn.target = '_blank';
        openBtn.rel = 'noopener noreferrer';
        openBtn.className = 'attribution-badge mode-badge';
        openBtn.style.cssText = 'text-decoration: none; cursor: pointer;';
        openBtn.innerHTML = '<span class="material-icons" style="font-size: 12px;">open_in_new</span> Open';
        videoActions.appendChild(openBtn);
    }
    
    wrapperDiv.appendChild(videoActions);
    
    // Attribution
    const attributionDiv = document.createElement('div');
    attributionDiv.className = 'message-attribution';
    
    const modelBadge = document.createElement('span');
    modelBadge.className = 'attribution-badge model-badge';
    modelBadge.innerHTML = '<span class="material-icons" style="font-size: 12px;">videocam</span>Sora';
    attributionDiv.appendChild(modelBadge);
    
    const modeBadge = document.createElement('span');
    modeBadge.className = 'attribution-badge mode-badge';
    modeBadge.innerHTML = '<span class="material-icons" style="font-size: 12px;">movie</span>Create Video';
    attributionDiv.appendChild(modeBadge);
    
    wrapperDiv.appendChild(attributionDiv);
    messageDiv.appendChild(wrapperDiv);
    chatContainer.appendChild(messageDiv);
    
    chatContainer.scrollTop = chatContainer.scrollHeight;
    
    // Update has-chat state whenever a video is added
    updateHasChatClass();
}

function createMessageActions(content) {
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'message-actions';
    
    const copyBtn = createActionButton('content_copy', 'Copy', () => copyToClipboard(content));
    const regenerateBtn = createActionButton('refresh', 'Regenerate', () => regenerateResponse());
    const thumbsUpBtn = createActionButton('thumb_up', 'Thumbs Up', (e) => toggleFeedback(content, 'up', e.currentTarget));
    thumbsUpBtn.classList.add('thumbs-up');
    const thumbsDownBtn = createActionButton('thumb_down', 'Thumbs Down', (e) => toggleFeedback(content, 'down', e.currentTarget));
    thumbsDownBtn.classList.add('thumbs-down');
    const shareBtn = createActionButton('share', 'Share', () => shareMessage(content));
    
    actionsDiv.appendChild(copyBtn);
    actionsDiv.appendChild(regenerateBtn);
    actionsDiv.appendChild(thumbsUpBtn);
    actionsDiv.appendChild(thumbsDownBtn);
    actionsDiv.appendChild(shareBtn);
    
    const feedback = ChatState.getFeedback();
    const contentHash = hashString(content);
    if (feedback[contentHash] === 'up') {
        thumbsUpBtn.classList.add('active');
    } else if (feedback[contentHash] === 'down') {
        thumbsDownBtn.classList.add('active');
    }
    
    return actionsDiv;
}

function createActionButton(icon, title, onClick) {
    const btn = document.createElement('button');
    btn.className = 'message-action-btn';
    btn.title = title;
    btn.innerHTML = `<span class="material-icons">${icon}</span>`;
    btn.addEventListener('click', onClick);
    return btn;
}

function createFollowupSuggestions(content) {
    // Generate context-aware follow-up questions based on the AI response
    const suggestions = generateFollowupQuestions(content);
    
    if (!suggestions || suggestions.length === 0) return null;
    
    const followupDiv = document.createElement('div');
    followupDiv.className = 'followup-suggestions';
    
    suggestions.forEach(suggestion => {
        const btn = document.createElement('button');
        btn.className = 'followup-btn';
        btn.textContent = suggestion;
        btn.addEventListener('click', () => {
            messageInput.value = suggestion;
            messageInput.focus();
            sendMessage();
        });
        followupDiv.appendChild(btn);
    });
    
    return followupDiv;
}

function generateFollowupQuestions(content) {
    const lowerContent = content.toLowerCase();
    const suggestions = [];
    
    // Code-related responses
    if (lowerContent.includes('function') || lowerContent.includes('code') || lowerContent.includes('programming')) {
        suggestions.push('Can you explain this in more detail?');
        suggestions.push('Show me an example');
        suggestions.push('What are common mistakes to avoid?');
    }
    // Research/factual responses
    else if (lowerContent.includes('study') || lowerContent.includes('research') || lowerContent.includes('according to')) {
        suggestions.push('What are the sources?');
        suggestions.push('Tell me more about this');
        suggestions.push('Are there alternative viewpoints?');
    }
    // Creative responses
    else if (lowerContent.includes('story') || lowerContent.includes('poem') || lowerContent.includes('creative')) {
        suggestions.push('Make it longer');
        suggestions.push('Try a different style');
        suggestions.push('Add more details');
    }
    // How-to / tutorial responses
    else if (lowerContent.includes('step') || lowerContent.includes('first') || lowerContent.includes('then')) {
        suggestions.push('What if I get stuck?');
        suggestions.push('Any tips to do this faster?');
        suggestions.push('What tools do I need?');
    }
    // Default suggestions
    else {
        suggestions.push('Tell me more');
        suggestions.push('Can you give an example?');
        suggestions.push('What else should I know?');
    }
    
    // Return only 3 suggestions max
    return suggestions.slice(0, 3);
}

async function copyToClipboard(text) {
    try {
        await navigator.clipboard.writeText(text);
        showToast('Copied to clipboard!');
    } catch (err) {
        console.error('Failed to copy:', err);
        showToast('Failed to copy');
    }
}

async function regenerateResponse() {
    if (conversationHistory.length < 2) return;
    
    const oldAssistantMessage = conversationHistory.pop();
    
    const lastUserMessage = conversationHistory[conversationHistory.length - 1];
    if (lastUserMessage && lastUserMessage.role === 'user') {
        const messages = chatContainer.querySelectorAll('.message');
        if (messages.length >= 2) {
            messages[messages.length - 1].remove();
        }
        
        sendBtn.disabled = true;
        const loadingDiv = showLoading();
        
        try {
            const userEmail = localStorage.getItem('yonoo_user_email') || null;
            const userId = localStorage.getItem('yonoo_user_id') || null;
            
            const response = await fetch('/yonoo/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    message: lastUserMessage.content,
                    taskType: currentTaskType,
                    conversationHistory: conversationHistory.slice(0, -1),
                    userEmail: userEmail,
                    userId: userId
                })
            });
            
            const data = await response.json();
            
            if (response.status === 401) {
                loadingDiv.remove();
                conversationHistory.push(oldAssistantMessage);
                localStorage.removeItem('yonoo_user_email');
                localStorage.removeItem('yonoo_user_id');
                localStorage.removeItem('yonoo_user_tier');
                document.getElementById('email-modal').style.display = 'flex';
                addMessage('assistant', 'Please log in again to continue chatting.');
                return;
            }
            
            if (response.status === 403 && data.error === 'limit_reached') {
                loadingDiv.remove();
                conversationHistory.push(oldAssistantMessage);
                addMessage('assistant', data.message);
                displayUpgradePrompt();
                return;
            }
            
            if (!response.ok) {
                throw new Error('Failed to regenerate response');
            }
            
            loadingDiv.remove();
            conversationHistory.push({ role: 'assistant', content: data.reply, model: data.model, modelId: data.modelId, sources: data.sources });
            addMessage('assistant', data.reply, data.model, data.modelId, data.sources);
            
            ChatState.saveChat(currentChatId, currentTaskType, conversationHistory);
            
        } catch (error) {
            loadingDiv.remove();
            conversationHistory.push(oldAssistantMessage);
            addMessage('assistant', 'Sorry, I encountered an error while regenerating.');
            console.error('Error:', error);
            
            ChatState.saveChat(currentChatId, currentTaskType, conversationHistory);
        } finally {
            sendBtn.disabled = false;
        }
    }
}

function toggleFeedback(content, type, button) {
    const feedback = ChatState.getFeedback();
    const contentHash = hashString(content);
    
    const currentFeedback = feedback[contentHash];
    
    const parent = button.parentElement;
    const thumbsUpBtn = parent.querySelector('.thumbs-up');
    const thumbsDownBtn = parent.querySelector('.thumbs-down');
    
    thumbsUpBtn.classList.remove('active');
    thumbsDownBtn.classList.remove('active');
    
    if (currentFeedback === type) {
        delete feedback[contentHash];
    } else {
        feedback[contentHash] = type;
        if (type === 'up') {
            thumbsUpBtn.classList.add('active');
        } else {
            thumbsDownBtn.classList.add('active');
        }
    }
    
    ChatState.saveFeedback(feedback);
}

async function shareMessage(text) {
    if (navigator.share) {
        try {
            await navigator.share({
                title: 'Yonoo AI Response',
                text: text
            });
        } catch (err) {
            if (err.name !== 'AbortError') {
                console.error('Share failed:', err);
            }
        }
    } else {
        await copyToClipboard(text);
        showToast('Copied to clipboard (share not supported)');
    }
}

function hashString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return hash.toString(36);
}

function showToast(message) {
    const toast = document.createElement('div');
    toast.textContent = message;
    toast.style.cssText = `
        position: fixed;
        bottom: 80px;
        left: 50%;
        transform: translateX(-50%);
        background: #202124;
        color: white;
        padding: 12px 24px;
        border-radius: 24px;
        font-size: 0.9em;
        z-index: 10000;
        animation: slideUp 0.3s ease;
    `;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'fadeOut 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 2000);
}

function renderChatList(chats = null, searchQuery = '') {
    const chatsToRender = chats || ChatState.getChatsForTask(currentTaskType);
    chatList.innerHTML = '';
    
    chatsToRender.forEach(chat => {
        const chatItem = document.createElement('div');
        chatItem.className = `chat-item ${chat.id === currentChatId ? 'active' : ''}`;
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'chat-item-content';
        
        const titleDiv = document.createElement('div');
        titleDiv.className = 'chat-item-title';
        
        // Highlight search query in title
        if (searchQuery && chat.title.toLowerCase().includes(searchQuery.toLowerCase())) {
            titleDiv.innerHTML = highlightText(chat.title, searchQuery);
        } else {
            titleDiv.textContent = chat.title;
        }
        
        const previewDiv = document.createElement('div');
        previewDiv.className = 'chat-item-preview';
        
        // Show highlighted matching preview if available
        if (searchQuery && chat.matchingPreview) {
            previewDiv.innerHTML = highlightText(chat.matchingPreview, searchQuery);
        } else {
            const lastMsg = chat.messages[chat.messages.length - 1];
            previewDiv.textContent = lastMsg ? (lastMsg.content.substring(0, 40) + '...') : 'No messages yet';
        }
        
        contentDiv.appendChild(titleDiv);
        contentDiv.appendChild(previewDiv);
        
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'chat-item-delete';
        deleteBtn.innerHTML = '<span class="material-icons">delete</span>';
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            deleteChat(chat.id);
        });
        
        chatItem.appendChild(contentDiv);
        chatItem.appendChild(deleteBtn);
        
        chatItem.addEventListener('click', () => {
            // Pass matching message ID for scroll-to functionality
            switchToChat(chat.id, chat.matchingMessageId, searchQuery);
        });
        
        chatList.appendChild(chatItem);
    });
    
    loadImportedConversations();
}

// Helper function to highlight search terms in text
function highlightText(text, query) {
    if (!query) return text;
    const regex = new RegExp(`(${escapeRegExp(query)})`, 'gi');
    return text.replace(regex, '<mark class="search-highlight">$1</mark>');
}

function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

let importedConversationsCache = null;
let importedOffset = 0;
let importedHasMore = true;
const IMPORT_PAGE_SIZE = 100;

async function loadImportedConversations(loadMore = false) {
    try {
        if (loadMore && !importedHasMore) return;
        
        // Reset state on fresh load
        if (!loadMore) {
            importedHasMore = true;
            importedOffset = 0;
        }
        
        let imported = [];
        const offset = loadMore ? importedOffset : 0;
        
        // Try API first - include unassociated for non-logged-in users
        try {
            const res = await fetch(`/api/import/conversations?limit=${IMPORT_PAGE_SIZE}&offset=${offset}&includeUnassociated=true`);
            if (res.ok) {
                imported = await res.json();
                if (imported.length < IMPORT_PAGE_SIZE) {
                    importedHasMore = false;
                }
            }
        } catch (e) {
            console.log('API not available, checking localStorage');
        }
        
        // Also check localStorage (for non-logged-in users or as backup)
        if (!loadMore) {
            try {
                const localImported = JSON.parse(localStorage.getItem('yonoo_imported_chats') || '[]');
                if (localImported.length > 0) {
                    const existingTitles = new Set(imported.map(c => c.title));
                    const newFromLocal = localImported.filter(c => !existingTitles.has(c.title));
                    imported = [...imported, ...newFromLocal];
                }
            } catch (e) {
                console.log('Could not load from localStorage');
            }
        }
        
        if (!imported || imported.length === 0) {
            if (!loadMore) importedHasMore = false;
            return;
        }
        
        if (loadMore) {
            // Deduplicate when loading more
            const existingIds = new Set((importedConversationsCache || []).map(c => c.id));
            const newConversations = imported.filter(c => !existingIds.has(c.id));
            importedConversationsCache = [...(importedConversationsCache || []), ...newConversations];
            importedOffset += imported.length;
        } else {
            importedConversationsCache = imported;
            importedOffset = imported.length;
        }
        
        renderImportedConversations();
    } catch (e) {
        console.log('Could not load imported conversations');
    }
}

function renderImportedConversations() {
    const imported = importedConversationsCache || [];
    
    const existingSection = chatList.querySelector('.imported-section');
    if (existingSection) existingSection.remove();
    
    const section = document.createElement('div');
    section.className = 'imported-section';
    
    // Group by provider
    const byProvider = {};
    imported.forEach(conv => {
        const provider = conv.source_provider || 'unknown';
        if (!byProvider[provider]) byProvider[provider] = [];
        byProvider[provider].push(conv);
    });
    
    // Provider icons and colors - All 8 AIs
    const providerInfo = {
        chatgpt: { icon: 'smart_toy', color: '#10a37f', name: 'ChatGPT', order: 1 },
        claude: { icon: 'psychology', color: '#cc785c', name: 'Claude', order: 2 },
        gemini: { icon: 'auto_awesome', color: '#4285f4', name: 'Gemini', order: 3 },
        deepseek: { icon: 'analytics', color: '#7c3aed', name: 'DeepSeek', order: 4 },
        perplexity: { icon: 'search', color: '#20b2aa', name: 'Perplexity', order: 5 },
        grok: { icon: 'rocket_launch', color: '#1da1f2', name: 'Grok', order: 6 },
        llama: { icon: 'memory', color: '#ff6b35', name: 'Llama', order: 7 },
        glm: { icon: 'code', color: '#ff6b35', name: 'GLM-4.7', order: 8 },
        unknown: { icon: 'chat', color: '#888', name: 'Other', order: 99 }
    };
    
    // Get all 8 main providers (not unknown) sorted by order, always showing all 8
    const mainProviders = ['chatgpt', 'claude', 'gemini', 'deepseek', 'perplexity', 'grok', 'llama', 'glm'];
    
    // Add any unknown/legacy providers that have conversations
    const allProviders = [...mainProviders];
    Object.keys(byProvider).forEach(p => {
        if (!allProviders.includes(p)) {
            allProviders.push(p);
        }
    });
    
    // Create collapsible sections for ALL providers (even empty ones)
    allProviders.forEach(provider => {
        const convs = byProvider[provider] || [];
        const info = providerInfo[provider] || providerInfo.unknown;
        
        const providerSection = document.createElement('div');
        providerSection.className = 'provider-section';
        
        const providerHeader = document.createElement('div');
        providerHeader.className = 'provider-header';
        const hasConvs = convs.length > 0;
        providerHeader.innerHTML = `
            <span class="material-icons expand-icon" style="font-size: 16px;">chevron_right</span>
            <span class="material-icons" style="font-size: 16px; color: ${info.color}; margin-right: 6px;">${info.icon}</span>
            <span style="flex: 1;">${info.name}</span>
            ${hasConvs ? `<span class="provider-count">${convs.length}</span>` : `<span class="provider-import-link" data-provider="${provider}" style="color: var(--neon-mint); font-size: 11px; opacity: 0.8;">Import</span>`}
        `;
        providerHeader.style.cssText = 'display: flex; align-items: center; padding: 8px 12px; cursor: pointer; color: var(--text-secondary); font-size: 13px; border-radius: 6px; margin: 4px 0; transition: background 0.2s;';
        providerHeader.addEventListener('mouseenter', () => providerHeader.style.background = 'var(--border-subtle)');
        providerHeader.addEventListener('mouseleave', () => providerHeader.style.background = 'transparent');
        
        const convList = document.createElement('div');
        convList.className = 'provider-conv-list';
        convList.style.display = 'none';
        
        // Click on Import link goes to settings with that provider selected
        const importLink = providerHeader.querySelector('.provider-import-link');
        if (importLink) {
            importLink.addEventListener('click', (e) => {
                e.stopPropagation();
                window.location.href = `/settings?import=${provider}`;
            });
        }
        
        providerHeader.addEventListener('click', (e) => {
            // If clicking on import link, don't toggle
            if (e.target.classList.contains('provider-import-link')) return;
            
            if (!hasConvs) {
                // No conversations - go to import
                window.location.href = `/settings?import=${provider}`;
                return;
            }
            const isCollapsed = convList.style.display === 'none';
            convList.style.display = isCollapsed ? 'block' : 'none';
            providerHeader.querySelector('.expand-icon').textContent = isCollapsed ? 'expand_more' : 'chevron_right';
        });
        
        convs.forEach(conv => {
            const chatItem = document.createElement('div');
            chatItem.className = 'chat-item imported-chat';
            chatItem.dataset.importedId = conv.id;
            chatItem.style.paddingLeft = '28px';
            
            const contentDiv = document.createElement('div');
            contentDiv.className = 'chat-item-content';
            
            const titleDiv = document.createElement('div');
            titleDiv.className = 'chat-item-title';
            titleDiv.textContent = conv.title || 'Untitled';
            
            const previewDiv = document.createElement('div');
            previewDiv.className = 'chat-item-preview';
            const msgCount = conv.message_count || (conv.mapping ? Object.keys(conv.mapping).length : 0);
            previewDiv.textContent = msgCount + ' messages';
            
            contentDiv.appendChild(titleDiv);
            contentDiv.appendChild(previewDiv);
            chatItem.appendChild(contentDiv);
            
            chatItem.addEventListener('click', () => {
                loadImportedConversation(conv.id);
            });
            
            convList.appendChild(chatItem);
        });
        
        providerSection.appendChild(providerHeader);
        providerSection.appendChild(convList);
        section.appendChild(providerSection);
    });
    
    // Add "Load More" button if there might be more
    if (importedHasMore) {
        const loadMoreBtn = document.createElement('button');
        loadMoreBtn.className = 'load-more-btn';
        loadMoreBtn.innerHTML = '<span class="material-icons" style="font-size: 16px; margin-right: 6px;">add</span>Load More';
        loadMoreBtn.style.cssText = 'display: flex; align-items: center; justify-content: center; width: 100%; padding: 10px; margin-top: 8px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: 8px; color: var(--text-muted); cursor: pointer; font-size: 13px;';
        loadMoreBtn.addEventListener('click', () => {
            loadMoreBtn.textContent = 'Loading...';
            loadImportedConversations(true);
        });
        section.appendChild(loadMoreBtn);
    }
    
    chatList.appendChild(section);
}

async function loadImportedConversation(convId) {
    try {
        let conv = null;
        
        // Check if this is a local (localStorage) conversation
        if (String(convId).startsWith('local_')) {
            // Find in cache or localStorage
            if (importedConversationsCache) {
                conv = importedConversationsCache.find(c => c.id === convId);
            }
            if (!conv) {
                const localChats = JSON.parse(localStorage.getItem('yonoo_imported_chats') || '[]');
                conv = localChats.find(c => c.id === convId);
            }
        } else {
            // Try API for database conversations
            try {
                const res = await fetch(`/api/import/conversation/${convId}`);
                if (res.ok) {
                    conv = await res.json();
                }
            } catch (e) {
                console.log('API not available');
            }
        }
        
        if (!conv) {
            console.error('Conversation not found:', convId);
            return;
        }
        
        currentChatId = 'imported_' + convId;
        
        // Handle both API format (conv.messages) and localStorage format (conv.mapping or direct messages)
        let messages = [];
        if (conv.messages && Array.isArray(conv.messages)) {
            messages = conv.messages;
        } else if (conv.mapping) {
            // ChatGPT format stored in localStorage
            messages = Object.values(conv.mapping)
                .filter(m => m.message && m.message.content?.parts)
                .map(m => ({
                    role: m.message.author?.role === 'assistant' ? 'assistant' : 'user',
                    content: m.message.content.parts.join('\n')
                }))
                .filter(m => m.content);
        }
        
        conversationHistory = messages.map((msg, idx) => ({
            id: 'imp_' + idx,
            role: msg.role,
            content: msg.content,
            model: msg.model || conv.source_provider || 'imported',
            isImported: true
        }));
        
        clearChatContainer();
        
        const provider = conv.source_provider || 'imported';
        const importBanner = document.createElement('div');
        importBanner.className = 'import-banner';
        importBanner.innerHTML = `
            <span class="material-icons">cloud_download</span>
            <span>Imported from ${provider.charAt(0).toUpperCase() + provider.slice(1)}</span>
            <span style="color: var(--text-muted); margin-left: auto; font-size: 12px;">
                ${conv.created_at ? new Date(conv.created_at).toLocaleDateString() : conv.imported_at ? new Date(conv.imported_at).toLocaleDateString() : 'Unknown date'}
            </span>
        `;
        chatContainer.appendChild(importBanner);
        
        conversationHistory.forEach(msg => {
            addMessage(msg.role, msg.content, msg.model, null, null, null, null, msg.id);
        });
        
        document.body.classList.add('has-chat');
        
        if (window.innerWidth <= 1024) {
            sidebar.classList.add('collapsed');
        }
        
        if (window.innerWidth <= 768) {
            document.body.classList.add('mobile-chat-active');
        }
        
        document.querySelectorAll('.chat-item').forEach(el => el.classList.remove('active'));
        const activeItem = document.querySelector(`[data-imported-id="${convId}"]`);
        if (activeItem) activeItem.classList.add('active');
        
    } catch (e) {
        console.error('Failed to load imported conversation:', e);
    }
}

function switchToChat(chatId, scrollToMessageId = null, highlightQuery = null) {
    loadChatById(chatId);
    renderChatList();
    
    if (window.innerWidth <= 1024) {
        sidebar.classList.add('collapsed');
    }
    
    // Enable chat mode on mobile
    if (window.innerWidth <= 768) {
        document.body.classList.add('mobile-chat-active');
    }
    
    // Scroll to matching message and highlight search terms
    if (scrollToMessageId) {
        setTimeout(() => {
            scrollToAndHighlightMessage(scrollToMessageId, highlightQuery);
        }, 100);
    }
    
    // Clear search after navigation
    if (highlightQuery) {
        chatSearch.value = '';
        currentSearchQuery = '';
    }
}

// Scroll to a specific message and highlight matching text
function scrollToAndHighlightMessage(messageId, query) {
    const messageEl = document.querySelector(`[data-message-id="${messageId}"]`);
    if (!messageEl) return;
    
    // Scroll to the message
    messageEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    
    // Add highlight animation
    messageEl.classList.add('search-target');
    
    // Highlight the query text within the message
    if (query) {
        const contentEl = messageEl.querySelector('.message-content');
        if (contentEl) {
            const originalHTML = contentEl.innerHTML;
            contentEl.innerHTML = highlightText(originalHTML, query);
            
            // Remove highlights after 5 seconds
            setTimeout(() => {
                contentEl.innerHTML = originalHTML;
                messageEl.classList.remove('search-target');
            }, 5000);
        }
    } else {
        setTimeout(() => messageEl.classList.remove('search-target'), 3000);
    }
}

function loadChatById(chatId) {
    const chat = ChatState.loadChat(chatId, currentTaskType);
    if (!chat) return;
    
    currentChatId = chatId;
    conversationHistory = chat.messages.map(msg => ({
        ...msg,
        id: msg.id || generateMessageId()
    }));
    clearChatContainer();
    
    conversationHistory.forEach(msg => {
        // Check if this is a video message
        if (msg.type === 'video' && (msg.videoUrl || msg.videoId)) {
            const modelLabel = msg.model || (msg.modelId && MODEL_LABELS[msg.modelId]) || 'Sora';
            addVideoMessage(msg.videoUrl, msg.videoId, modelLabel, msg.content, msg.duration, msg.id);
        }
        // Check if this is an image message
        else if (msg.type === 'image' && msg.imageUrl) {
            // Use stored model label, or modelId to look up label, or fallback to 'DALL-E 3'
            const modelLabel = msg.model || (msg.modelId && MODEL_LABELS[msg.modelId]) || 'DALL-E 3';
            addImageMessage(msg.imageUrl, modelLabel, msg.content, msg.modeUsed, msg.id);
        } else {
            addMessage(msg.role, msg.content, msg.model, msg.modelId, msg.sources, msg.reasoning, msg.modeUsed, msg.id);
        }
    });
}

function deleteChat(chatId) {
    ChatState.deleteChat(chatId, currentTaskType);
    
    const remainingChats = ChatState.getChatsForTask(currentTaskType);
    if (chatId === currentChatId) {
        if (remainingChats.length > 0) {
            loadChatById(remainingChats[0].id);
        } else {
            const newChat = ChatState.newChat(currentTaskType);
            currentChatId = newChat.id;
            conversationHistory = [];
            clearChatContainer();
        }
    }
    
    renderChatList();
}

function clearChatContainer() {
    chatContainer.innerHTML = `
        <div class="welcome-message">
            <h2>Welcome to Yonoo</h2>
            <p class="welcome-subtitle">7 frontier AIs. Text, Images & Video. Zero switching.</p>
            
            <div class="ai-models-grid">
                <div class="ai-model-card">
                    <span class="ai-badge gpt">GPT-5.2</span>
                    <span class="ai-specialty">Text, images & video</span>
                </div>
                <div class="ai-model-card">
                    <span class="ai-badge claude">Claude 4.5</span>
                    <span class="ai-specialty">Coding, writing & analysis</span>
                </div>
                <div class="ai-model-card">
                    <span class="ai-badge perplexity">Perplexity</span>
                    <span class="ai-specialty">Deep research with sources</span>
                </div>
                <div class="ai-model-card">
                    <span class="ai-badge gemini">Gemini 2.5</span>
                    <span class="ai-specialty">Multimodal & 1M context</span>
                </div>
                <div class="ai-model-card">
                    <span class="ai-badge deepseek">DeepSeek V3</span>
                    <span class="ai-specialty">Math & logical reasoning</span>
                </div>
                <div class="ai-model-card">
                    <span class="ai-badge grok">Grok 3</span>
                    <span class="ai-specialty">Real-time knowledge</span>
                </div>
                <div class="ai-model-card">
                    <span class="ai-badge llama">Llama 3.3</span>
                    <span class="ai-specialty">Fast & open-source</span>
                </div>
            </div>
            
            <div class="welcome-limits" id="welcomeLimits">
                <span class="limit-badge" id="chatLimitBadge">50 chats/week</span>
                <span class="limit-badge" id="imageLimitBadge">10 images/week</span>
                <span class="limit-badge">All 7 AIs included</span>
            </div>
            
            <p class="welcome-cta">Just Ask, and Yonoo it.</p>
        </div>
    `;
    
    // Update has-chat class and limits
    updateHasChatClass();
    const tier = localStorage.getItem('yonoo_user_tier') || 'free';
    updateWelcomeLimits(tier);
}

function showLoading() {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message assistant';
    
    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'message-content loading';
    loadingDiv.textContent = 'thinking...';
    
    messageDiv.appendChild(loadingDiv);
    chatContainer.appendChild(messageDiv);
    
    chatContainer.scrollTop = chatContainer.scrollHeight;
    
    return messageDiv;
}

function displayUpgradePrompt() {
    const upgradeMsg = document.createElement('div');
    upgradeMsg.className = 'upgrade-prompt';
    upgradeMsg.style.cssText = `
        background: linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%);
        color: #0c4a6e;
        padding: 16px 24px;
        border-radius: 12px;
        margin: 16px 0;
        text-align: center;
        font-weight: 500;
        border: 1px solid #7dd3fc;
    `;
    upgradeMsg.innerHTML = `
        <p style="margin: 0 0 12px 0; display: flex; align-items: center; justify-content: center; gap: 8px;">
            <span class="material-icons" style="font-size: 20px;">bolt</span>
            Want unlimited messages and better AI models?
        </p>
        <button onclick="showUpgradeModal()" style="background: #0284c7; color: #ffffff; padding: 10px 24px; border-radius: 8px; border: none; font-weight: 600; cursor: pointer; font-size: 15px;">Upgrade Now</button>
    `;
    chatContainer.appendChild(upgradeMsg);
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

const style = document.createElement('style');
style.textContent = `
    @keyframes slideUp {
        from {
            opacity: 0;
            transform: translateX(-50%) translateY(20px);
        }
        to {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
        }
    }
    @keyframes fadeOut {
        to {
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

function updateLanguage() {
    const lang = i18n.currentLang;
    
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        const useHTML = el.getAttribute('data-i18n-html') === 'true';
        
        if (useHTML) {
            el.innerHTML = i18n.t(key);
        } else {
            el.textContent = i18n.t(key);
        }
    });
    
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        el.placeholder = i18n.t(key);
    });
    
    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-lang') === lang);
    });
    
    const tagline = document.querySelector('header p');
    if (tagline) tagline.textContent = i18n.t('tagline');
    
    const aiLabel = document.querySelector('.ai-label');
    if (aiLabel) aiLabel.textContent = i18n.t('aiModelLabel');
    
    const welcomeModal = document.getElementById('welcomeModal');
    if (welcomeModal) {
        const title = welcomeModal.querySelector('h2');
        const text = welcomeModal.querySelector('p');
        const emailInput = welcomeModal.querySelector('#emailInput');
        const continueBtn = welcomeModal.querySelector('.continue-btn');
        const skipBtn = welcomeModal.querySelector('.skip-btn');
        
        if (title) title.textContent = i18n.t('welcomeTitle');
        if (text) text.textContent = i18n.t('welcomeText');
        if (emailInput) emailInput.placeholder = i18n.t('emailPlaceholder');
        if (continueBtn) continueBtn.textContent = i18n.t('continueButton');
        if (skipBtn) skipBtn.textContent = i18n.t('skipButton');
    }
    
    const messageInput = document.getElementById('messageInput');
    if (messageInput) messageInput.placeholder = i18n.t('inputPlaceholder');
    
    const sendBtn = document.getElementById('sendBtn');
    if (sendBtn) sendBtn.textContent = i18n.t('sendButton');
    
    const upgradeModal = document.getElementById('upgradeModal');
    if (upgradeModal) {
        const title = upgradeModal.querySelector('h2');
        const subtitle = upgradeModal.querySelector('.upgrade-modal-subtitle');
        
        if (title) title.textContent = i18n.t('upgradeModalTitle');
        if (subtitle) subtitle.textContent = i18n.t('upgradeModalSubtitle');
    }
}

function setupLanguageSwitcher() {
    const languageBtn = document.getElementById('languageBtn');
    const languageDropdown = document.getElementById('languageDropdown');
    
    // Toggle dropdown on button click
    if (languageBtn && languageDropdown) {
        languageBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            languageDropdown.classList.toggle('active');
        });
        
        // Close dropdown when clicking outside
        document.addEventListener('click', () => {
            languageDropdown.classList.remove('active');
        });
        
        // Handle language selection
        document.querySelectorAll('.lang-option').forEach(option => {
            option.addEventListener('click', (e) => {
                e.preventDefault();
                const lang = option.getAttribute('data-lang');
                if (i18n.setLanguage(lang)) {
                    const langText = { en: 'EN', de: 'DE', it: 'IT' };
                    const currentLangText = document.getElementById('currentLangText');
                    if (currentLangText) {
                        currentLangText.textContent = langText[lang] || 'EN';
                    }
                    updateLanguage();
                    languageDropdown.classList.remove('active');
                    window.location.reload();
                }
            });
        });
    }
    
    // Legacy support for old .lang-btn elements
    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const lang = btn.getAttribute('data-lang');
            if (i18n.setLanguage(lang)) {
                updateLanguage();
                window.location.reload();
            }
        });
    });
}

async function loadUserTier() {
    const userEmail = localStorage.getItem('yonoo_user_email');
    const userId = localStorage.getItem('yonoo_user_id');
    const badge = document.getElementById('yonoo-tier-badge');
    
    if (!badge) return;
    
    if (!userEmail || !userId) {
        badge.textContent = 'Plan: FREE';
        badge.className = 'tier-badge';
        return;
    }
    
    try {
        const res = await fetch(`/api/me?email=${encodeURIComponent(userEmail)}`);
        const data = await res.json();
        
        if (data.tier) {
            const tierName = data.tier.toUpperCase();
            badge.textContent = `Plan: ${tierName}`;
            badge.className = `tier-badge tier-${data.tier.toLowerCase()}`;
            
            // Log user ID for debugging
            if (userId) {
                console.log(`📊 User ${userId} on ${tierName} tier`);
            }
        }
    } catch (e) {
        console.warn('Could not load user tier', e);
        badge.textContent = 'Plan: FREE';
        badge.className = 'tier-badge';
    }
}

// Export function to window for access from index.html
window.loadUserTier = loadUserTier;

// Email modal event listener
const emailModal = document.getElementById('email-modal');
const emailModalInput = document.getElementById('emailModalInput');
const emailModalSubmitBtn = document.getElementById('emailModalSubmitBtn');

if (emailModalSubmitBtn && emailModalInput) {
    emailModalSubmitBtn.addEventListener('click', async () => {
        const email = emailModalInput.value.trim();
        
        if (!email || !email.includes('@')) {
            alert('Please enter a valid email address');
            return;
        }
        
        emailModalSubmitBtn.disabled = true;
        emailModalSubmitBtn.textContent = 'Signing up...';
        
        try {
            const response = await fetch('/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email })
            });
            
            const data = await response.json();
            
            if (response.ok && data.userId) {
                localStorage.setItem('yonoo_user_email', email);
                localStorage.setItem('yonoo_user_id', data.userId);
                localStorage.setItem('yonoo_user_tier', data.tier || 'free');
                
                emailModal.style.display = 'none';
                emailModalInput.value = '';
                emailModalSubmitBtn.disabled = false;
                emailModalSubmitBtn.textContent = 'Continue';
                
                console.log('✅ User registered successfully!');
                
                loadUserTier();
            } else {
                throw new Error(data.error || 'Registration failed');
            }
        } catch (error) {
            console.error('Registration error:', error);
            alert('Failed to sign up. Please try again.');
            emailModalSubmitBtn.disabled = false;
            emailModalSubmitBtn.textContent = 'Continue';
        }
    });
    
    emailModalInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            emailModalSubmitBtn.click();
        }
    });
}

// ==================== ASK AI ON COPY FEATURE ====================
function detectBestTask(text) {
    const lowerText = text.toLowerCase();
    
    // Code detection
    if (/\b(function|const|let|var|class|import|export|def|return|if|else|for|while)\b/.test(text) ||
        /[{}();=]/.test(text) || /```/.test(text)) {
        return 'fix'; // Code goes to Fix task
    }
    
    // Translation detection
    if (/translate|übersetz|traduc|vertaal/i.test(lowerText) ||
        /[\u4e00-\u9fff\u0400-\u04ff\u0600-\u06ff]/.test(text)) {
        return 'translate';
    }
    
    // Question detection
    if (/^(what|how|why|when|where|who|which|can|is|are|do|does|will|would|could|should)/i.test(lowerText.trim()) ||
        /\?$/.test(text.trim())) {
        return 'ask';
    }
    
    // Learning/education detection
    if (/explain|teach|learn|understand|concept|theory|definition/i.test(lowerText)) {
        return 'learn';
    }
    
    // Creative/writing detection
    if (/write|essay|story|poem|blog|article|draft|compose/i.test(lowerText)) {
        return 'write';
    }
    
    // Planning detection
    if (/plan|schedule|organize|steps|roadmap|strategy|timeline/i.test(lowerText)) {
        return 'plan';
    }
    
    // Creative generation
    if (/create|generate|design|make|build|imagine/i.test(lowerText)) {
        return 'create';
    }
    
    // Default to general
    return 'default';
}

function createAskAIPopup() {
    // Create the floating popup container
    const popup = document.createElement('div');
    popup.id = 'askAiPopup';
    popup.className = 'ask-ai-popup';
    popup.innerHTML = `
        <span class="material-icons">smart_toy</span>
        <span class="ask-ai-text">Ask AI</span>
    `;
    popup.style.display = 'none';
    document.body.appendChild(popup);
    
    // Track selected text
    let selectedText = '';
    let selectedTask = 'default';
    let hideTimeout = null;
    
    // Listen for text selection (mouseup)
    document.addEventListener('mouseup', (e) => {
        // Small delay to let selection complete
        setTimeout(() => {
            const selection = window.getSelection();
            if (selection && selection.toString().trim().length > 3) {
                // Don't trigger if clicking inside input or popup
                if (e.target.closest('.message-input') || e.target.closest('.ask-ai-popup')) {
                    return;
                }
                
                selectedText = selection.toString().trim();
                selectedTask = detectBestTask(selectedText);
                
                // Show popup near selection
                const range = selection.getRangeAt(0);
                const rect = range.getBoundingClientRect();
                
                popup.style.display = 'flex';
                popup.style.left = `${Math.max(10, rect.left + window.scrollX + (rect.width / 2) - 50)}px`;
                popup.style.top = `${rect.bottom + window.scrollY + 8}px`;
                
                // Highlight the appropriate task button
                highlightTaskButton(selectedTask);
                
                // Clear previous timeout
                if (hideTimeout) clearTimeout(hideTimeout);
                
                // Auto-hide after 8 seconds
                hideTimeout = setTimeout(() => {
                    popup.style.display = 'none';
                    clearTaskHighlight();
                }, 8000);
            }
        }, 10);
    });
    
    // Click to put text in input (don't send automatically)
    popup.addEventListener('click', () => {
        if (selectedText) {
            // Set the task
            setActiveTask(selectedTask);
            
            // Append quoted text to existing input (don't overwrite)
            const existingText = messageInput.value.trim();
            const quotedText = `"${selectedText}"`;
            
            if (existingText) {
                // Append to existing text
                messageInput.value = existingText + ' ' + quotedText + ' ';
            } else {
                // Empty input - start fresh with quote
                messageInput.value = quotedText + ' - ';
            }
            
            messageInput.focus();
            
            // Move cursor to end
            messageInput.setSelectionRange(messageInput.value.length, messageInput.value.length);
            
            // Hide popup
            popup.style.display = 'none';
            clearTaskHighlight();
            selectedText = '';
            
            // Clear the selection
            window.getSelection().removeAllRanges();
        }
    });
    
    // Hide when clicking elsewhere
    document.addEventListener('click', (e) => {
        if (!popup.contains(e.target)) {
            popup.style.display = 'none';
            clearTaskHighlight();
        }
    });
}

function highlightTaskButton(taskType) {
    // Add glow effect to the matching task button
    const taskBtns = document.querySelectorAll('.task-btn, .input-task-btn');
    taskBtns.forEach(btn => {
        if (btn.dataset.task === taskType) {
            btn.classList.add('suggested-task');
        }
    });
}

function clearTaskHighlight() {
    document.querySelectorAll('.suggested-task').forEach(btn => {
        btn.classList.remove('suggested-task');
    });
}

// ==================== MY FILES MANAGEMENT ====================
let userFiles = [];

window.openFilesModal = function() {
    const modal = document.getElementById('filesModal');
    if (modal) {
        modal.classList.add('active');
        loadFilesData();
    }
};

window.closeFilesModal = function() {
    const modal = document.getElementById('filesModal');
    if (modal) {
        modal.classList.remove('active');
    }
};

async function loadFilesData() {
    try {
        const [usageRes, filesRes] = await Promise.all([
            fetch('/api/storage/usage', { credentials: 'include' }),
            fetch('/api/storage/files', { credentials: 'include' })
        ]);
        
        if (usageRes.ok) {
            const usage = await usageRes.json();
            const usageFill = document.getElementById('storageUsageFill');
            const usageText = document.getElementById('storageUsageText');
            if (usage.isUnlimited) {
                if (usageFill) usageFill.style.width = '0%';
                if (usageText) usageText.textContent = `${usage.usage.formatted} used (Unlimited storage)`;
            } else {
                if (usageFill) usageFill.style.width = `${Math.min(100, usage.percentUsed)}%`;
                if (usageText) usageText.textContent = `${usage.usage.formatted} of ${usage.limit.formatted} used (${usage.percentUsed}%)`;
            }
        }
        
        if (filesRes.ok) {
            const data = await filesRes.json();
            userFiles = data.files || [];
            renderFilesList();
            updateFilesBadge();
        }
    } catch (err) {
        console.error('Failed to load files:', err);
    }
}

function renderFilesList() {
    const listEl = document.getElementById('filesList');
    const emptyEl = document.getElementById('filesEmpty');
    if (!listEl) return;
    
    if (userFiles.length === 0) {
        listEl.innerHTML = '';
        if (emptyEl) listEl.appendChild(emptyEl);
        emptyEl.style.display = 'block';
        return;
    }
    
    if (emptyEl) emptyEl.style.display = 'none';
    
    listEl.innerHTML = userFiles.map(file => {
        const icon = getFileIcon(file.mime_type);
        const date = new Date(file.created_at).toLocaleDateString();
        return `
            <div class="file-item" data-file-id="${file.id}">
                <div class="file-icon">
                    <span class="material-icons">${icon}</span>
                </div>
                <div class="file-info">
                    <div class="file-name">${escapeHtml(file.filename)}</div>
                    <div class="file-meta">${file.sizeFormatted} • ${date}</div>
                </div>
                <div class="file-actions">
                    <button class="file-action-btn" onclick="downloadFile(${file.id})" title="Download">
                        <span class="material-icons">download</span>
                    </button>
                    <button class="file-action-btn" onclick="attachFileToChat(${file.id})" title="Use in chat">
                        <span class="material-icons">chat</span>
                    </button>
                    <button class="file-action-btn delete" onclick="deleteFile(${file.id})" title="Delete">
                        <span class="material-icons">delete</span>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function getFileIcon(mimeType) {
    if (!mimeType) return 'insert_drive_file';
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'movie';
    if (mimeType.startsWith('audio/')) return 'audio_file';
    if (mimeType.includes('pdf')) return 'picture_as_pdf';
    if (mimeType.includes('word') || mimeType.includes('document')) return 'description';
    if (mimeType.includes('sheet') || mimeType.includes('excel')) return 'table_chart';
    if (mimeType.includes('presentation') || mimeType.includes('powerpoint')) return 'slideshow';
    if (mimeType.includes('text')) return 'article';
    if (mimeType.includes('zip') || mimeType.includes('archive')) return 'folder_zip';
    return 'insert_drive_file';
}

function updateFilesBadge() {
    const badge = document.getElementById('filesBadge');
    if (badge) {
        if (userFiles.length > 0) {
            badge.textContent = userFiles.length;
            badge.style.display = 'inline';
        } else {
            badge.style.display = 'none';
        }
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

window.downloadFile = async function(fileId) {
    try {
        const res = await fetch(`/api/storage/file/${fileId}`, { credentials: 'include' });
        if (res.ok) {
            const data = await res.json();
            window.open(data.downloadURL, '_blank');
        }
    } catch (err) {
        console.error('Download failed:', err);
    }
};

window.attachFileToChat = function(fileId) {
    const file = userFiles.find(f => f.id === fileId);
    if (file) {
        closeFilesModal();
        const input = document.getElementById('messageInput');
        if (input) {
            input.value = `[Attached: ${file.filename}] `;
            input.focus();
        }
    }
};

window.deleteFile = async function(fileId) {
    if (!confirm('Delete this file? This cannot be undone.')) return;
    
    try {
        const res = await fetch(`/api/storage/file/${fileId}`, {
            method: 'DELETE',
            credentials: 'include'
        });
        if (res.ok) {
            userFiles = userFiles.filter(f => f.id !== fileId);
            renderFilesList();
            updateFilesBadge();
            loadFilesData();
        }
    } catch (err) {
        console.error('Delete failed:', err);
    }
};

async function uploadFile(file) {
    try {
        const urlRes = await fetch('/api/storage/request-url', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                name: file.name,
                size: file.size,
                contentType: file.type
            })
        });
        
        if (!urlRes.ok) {
            const err = await urlRes.json();
            alert(err.message || 'Upload failed');
            return;
        }
        
        const { uploadURL, objectPath } = await urlRes.json();
        
        await fetch(uploadURL, {
            method: 'PUT',
            body: file,
            headers: { 'Content-Type': file.type || 'application/octet-stream' }
        });
        
        await fetch('/api/storage/complete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                objectPath,
                filename: file.name,
                mimeType: file.type,
                sizeBytes: file.size
            })
        });
        
        loadFilesData();
    } catch (err) {
        console.error('Upload error:', err);
        alert('Upload failed. Please try again.');
    }
}

function setupFilesUI() {
    const myFilesBtn = document.getElementById('myFilesBtn');
    if (myFilesBtn) {
        myFilesBtn.addEventListener('click', () => {
            if (!currentUser) {
                window.location.href = '/auth?redirect=' + encodeURIComponent(window.location.pathname);
                return;
            }
            openFilesModal();
        });
    }
    
    const uploadArea = document.getElementById('filesUploadArea');
    const fileInput = document.getElementById('fileUploadInput');
    
    if (uploadArea && fileInput) {
        uploadArea.addEventListener('click', () => fileInput.click());
        
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });
        
        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('dragover');
        });
        
        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            const files = Array.from(e.dataTransfer.files);
            files.forEach(uploadFile);
        });
        
        fileInput.addEventListener('change', (e) => {
            const files = Array.from(e.target.files);
            files.forEach(uploadFile);
            e.target.value = '';
        });
    }
    
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeFilesModal();
    });
    
    if (currentUser) {
        fetch('/api/storage/files', { credentials: 'include' })
            .then(res => res.json())
            .then(data => {
                userFiles = data.files || [];
                updateFilesBadge();
            })
            .catch(() => {});
    }
}

window.addEventListener('DOMContentLoaded', async () => {
    updateLanguage();
    setupLanguageSwitcher();
    loadUserTier();
    await checkAuthState();
    setupUserDropdown();
    // createAskAIPopup(); // Disabled: replaced by text-selection-popup with multiple actions
    setupFilesUI();
    
    // Check for pending message from landing page (saved before auth redirect)
    const pendingMessage = localStorage.getItem('yonoo_pending_message');
    if (pendingMessage && currentUser) {
        localStorage.removeItem('yonoo_pending_message');
        // Small delay to ensure UI is ready
        setTimeout(() => {
            sendMessage(pendingMessage);
        }, 500);
    }
    
    // iOS Safari fix: Ensure mobile-chat-active is removed when keyboard closes
    // This handles cases where blur doesn't fire (iOS keyboard dismiss via tap/swipe)
    if (window.innerWidth <= 768) {
        // Remove mobile-chat-active on touchend outside input (user tapped away)
        document.addEventListener('touchend', (e) => {
            const input = document.querySelector('.message-input, .chat-input');
            if (input && !input.contains(e.target) && document.body.classList.contains('mobile-chat-active')) {
                // Small delay to let any focus events fire first
                setTimeout(() => {
                    if (document.activeElement !== input) {
                        // Don't remove if there are messages - user is in chat mode
                    }
                }, 100);
            }
        });
        
        // Handle iOS visual viewport resize (keyboard show/hide)
        if (window.visualViewport) {
            let initialHeight = window.visualViewport.height;
            window.visualViewport.addEventListener('resize', () => {
                const newHeight = window.visualViewport.height;
                // If viewport grows, keyboard likely closed
                if (newHeight > initialHeight * 1.2) {
                    // Keyboard closed - ensure scroll is unlocked
                    document.body.style.overflow = '';
                }
                initialHeight = newHeight;
            });
        }
    }
});

initializeApp();

// ====================================
// TEXT SELECTION POPUP (ChatGPT-style)
// ====================================

function initTextSelectionPopup() {
    // Create the popup element
    const popup = document.createElement('div');
    popup.className = 'text-selection-popup';
    popup.id = 'textSelectionPopup';
    popup.innerHTML = `
        <button class="selection-action" data-action="ask" title="Ask about this">
            <span class="material-icons">chat</span>
            <span>Ask Yonoo</span>
        </button>
        <button class="selection-action" data-action="explain" title="Explain this">
            <span class="material-icons">lightbulb</span>
            <span>Explain</span>
        </button>
        <button class="selection-action" data-action="translate" title="Translate this">
            <span class="material-icons">translate</span>
            <span>Translate</span>
        </button>
        <button class="selection-action" data-action="summarize" title="Summarize this">
            <span class="material-icons">summarize</span>
            <span>Summarize</span>
        </button>
    `;
    document.body.appendChild(popup);
    
    let selectedText = '';
    let hideTimeout = null;
    let isTouchDevice = false;
    
    // Detect touch device
    document.addEventListener('touchstart', () => { isTouchDevice = true; }, { once: true });
    
    // Function to show popup
    function showSelectionPopup(e) {
        // Don't trigger if clicking inside popup
        if (popup.contains(e.target)) return;
        
        // Small delay to let selection complete
        setTimeout(() => {
            const selection = window.getSelection();
            const text = selection.toString().trim();
            
            if (text.length > 3) {
                // Check if selection is within a chat message (assistant or user)
                const range = selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
                if (range) {
                    const container = range.commonAncestorContainer;
                    const node = container.nodeType === Node.TEXT_NODE ? container.parentElement : container;
                    // Look for message container - try multiple selectors
                    const messageEl = node?.closest('.message') || 
                                      node?.closest('.message-content') || 
                                      node?.closest('.chat-message');
                    
                    if (messageEl) {
                        selectedText = text;
                        // Position popup above selection
                        const rect = range.getBoundingClientRect();
                        const popupX = Math.max(80, Math.min(window.innerWidth - 80, rect.left + (rect.width / 2)));
                        popup.style.left = `${popupX}px`;
                        popup.style.top = `${Math.max(70, rect.top - 70)}px`;
                        popup.classList.add('visible');
                        
                        // Clear any pending hide
                        if (hideTimeout) clearTimeout(hideTimeout);
                        
                        // Auto-hide after 15 seconds (longer for mobile)
                        hideTimeout = setTimeout(() => {
                            popup.classList.remove('visible');
                        }, 15000);
                        return;
                    }
                }
            }
        }, isTouchDevice ? 300 : 50);
    }
    
    // Handle text selection - both mouse and touch
    document.addEventListener('mouseup', showSelectionPopup);
    document.addEventListener('touchend', showSelectionPopup);
    
    // Keep popup visible when touching it
    popup.addEventListener('touchstart', () => {
        if (hideTimeout) clearTimeout(hideTimeout);
    });
    
    // Hide popup when clicking/tapping elsewhere (with delay for touch)
    document.addEventListener('mousedown', (e) => {
        if (!popup.contains(e.target) && !window.getSelection().toString().trim()) {
            popup.classList.remove('visible');
        }
    });
    
    // Handle popup action clicks
    popup.addEventListener('click', (e) => {
        const actionBtn = e.target.closest('.selection-action');
        if (!actionBtn || !selectedText) return;
        
        const action = actionBtn.dataset.action;
        const input = document.querySelector('#messageInput') || document.querySelector('.message-input');
        
        if (!input) return;
        
        let prompt = '';
        switch(action) {
            case 'ask':
                prompt = `About this: "${selectedText}"\n\nMy question: `;
                break;
            case 'explain':
                prompt = `Please explain this in simple terms: "${selectedText}"`;
                break;
            case 'translate':
                prompt = `Translate this to English (or my language if already English): "${selectedText}"`;
                break;
            case 'summarize':
                prompt = `Summarize this briefly: "${selectedText}"`;
                break;
        }
        
        input.value = prompt;
        input.focus();
        
        // Auto-resize textarea if needed
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 200) + 'px';
        
        // Clear selection and hide popup
        window.getSelection().removeAllRanges();
        popup.classList.remove('visible');
        selectedText = '';
    });
    
    // Hide popup when clicking outside
    document.addEventListener('mousedown', (e) => {
        if (!popup.contains(e.target)) {
            setTimeout(() => {
                popup.classList.remove('visible');
            }, 100);
        }
    });
}

// Initialize text selection popup when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTextSelectionPopup);
} else {
    initTextSelectionPopup();
}
