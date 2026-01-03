let anonMessageCount = parseInt(localStorage.getItem('yonoo_anon_messages') || '0');
let chatHistory = JSON.parse(localStorage.getItem('yonoo_anon_history') || '[]');
let currentTask = 'default';
let isAuthenticated = false;
let userId = null;
let userEmail = null;

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/static/sw.js')
            .then(registration => {
                console.log('SW registered:', registration.scope);
            })
            .catch(error => {
                console.log('SW registration failed:', error);
            });
    });
}

document.addEventListener('DOMContentLoaded', function() {
    checkAuthStatus();
    initializeEventListeners();
    updateMessageCountIndicator();
    initCookieConsent();
    initThemeToggle();
    
    // Handle browser back/forward buttons
    window.addEventListener('popstate', handlePopState);
    
    // Check URL state on load - only go to chat if URL explicitly says so
    const urlParams = new URLSearchParams(window.location.search);
    const inChat = urlParams.get('chat') === 'true';
    
    if (inChat) {
        loadChatInterface(false);
        renderChatHistory();
    }
    
    // Logo click to go home - applies to ALL .logo elements on the page
    document.querySelectorAll('.logo').forEach(logo => {
        logo.addEventListener('click', (e) => {
            e.preventDefault();
            window.location.href = '/';
        });
    });
});

// Track current view to prevent duplicate history entries
let currentView = 'home';

function handlePopState(event) {
    const state = event.state;
    if (state && state.view === 'chat') {
        currentView = 'chat';
        showChatView();
    } else {
        currentView = 'home';
        showHomeView();
    }
}

function showHomeView() {
    const heroSection = document.getElementById('heroSection');
    const chatSection = document.getElementById('chatSection');
    
    if (heroSection && chatSection) {
        heroSection.style.display = 'flex';
        chatSection.style.display = 'none';
    }
}

function showChatView() {
    const heroSection = document.getElementById('heroSection');
    const chatSection = document.getElementById('chatSection');
    
    if (heroSection && chatSection) {
        heroSection.style.display = 'none';
        chatSection.style.display = 'flex';
    }
}

function goToHome() {
    // Only push state if we're not already on home to avoid duplicate entries
    if (currentView !== 'home') {
        history.pushState({ view: 'home' }, '', '/');
        currentView = 'home';
    }
    showHomeView();
}

function checkAuthStatus() {
    userId = localStorage.getItem('yonoo_user_id');
    userEmail = localStorage.getItem('yonoo_user_email');
    
    if (userId && userEmail) {
        isAuthenticated = true;
        // Don't auto-redirect - let users see the landing page
    }
}

function initializeEventListeners() {
    const searchInput = document.getElementById('searchInput');
    const searchBtn = document.getElementById('searchBtn');
    const chatInput = document.getElementById('chatInput');
    const chatSendBtn = document.getElementById('chatSendBtn');
    const taskTiles = document.querySelectorAll('.task-tile');
    const modalSignupBtn = document.getElementById('modalSignupBtn');
    const modalEmail = document.getElementById('modalEmail');
    const heroSignupBtn = document.getElementById('heroSignupBtn');
    const heroEmailInput = document.getElementById('heroEmailInput');
    
    if (searchBtn) {
        searchBtn.addEventListener('click', () => {
            const message = searchInput.value.trim();
            if (message) {
                // Require signup first - save message and redirect to auth
                if (!isAuthenticated) {
                    localStorage.setItem('yonoo_pending_message', message);
                    window.location.href = '/auth';
                    return;
                }
                loadChatInterface();
                sendMessage(message);
                searchInput.value = '';
            } else {
                // No message - just redirect to auth
                if (!isAuthenticated) {
                    window.location.href = '/auth';
                }
            }
        });
    }
    
    if (searchInput) {
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const message = searchInput.value.trim();
                if (message) {
                    // Require signup first - save message and redirect to auth
                    if (!isAuthenticated) {
                        localStorage.setItem('yonoo_pending_message', message);
                        window.location.href = '/auth';
                        return;
                    }
                    loadChatInterface();
                    sendMessage(message);
                    searchInput.value = '';
                }
            }
        });
    }
    
    if (chatSendBtn) {
        chatSendBtn.addEventListener('click', () => {
            const message = chatInput.value.trim();
            if (message) {
                sendMessage(message);
                chatInput.value = '';
            }
        });
    }
    
    if (chatInput) {
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                const message = chatInput.value.trim();
                if (message) {
                    sendMessage(message);
                    chatInput.value = '';
                }
            }
        });
    }
    
    taskTiles.forEach(tile => {
        tile.addEventListener('click', () => {
            currentTask = tile.dataset.task;
            taskTiles.forEach(t => t.classList.remove('active'));
            tile.classList.add('active');
        });
    });
    
    // Chat Task Strip (in-chat task tiles)
    const chatTaskTiles = document.querySelectorAll('.chat-task-tile');
    chatTaskTiles.forEach(tile => {
        tile.addEventListener('click', () => {
            currentTask = tile.dataset.task;
            chatTaskTiles.forEach(t => t.classList.remove('active'));
            tile.classList.add('active');
        });
    });
    
    // Composer Mode Dropdown (ChatGPT-style)
    const plusBtn = document.getElementById('plusBtn');
    const quickActionsMenu = document.getElementById('quickActionsMenu');
    
    if (plusBtn && quickActionsMenu) {
        plusBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            quickActionsMenu.classList.toggle('open');
            plusBtn.classList.toggle('active');
        });
        
        // Handle composer mode item clicks
        quickActionsMenu.querySelectorAll('.composer-dropdown-item').forEach(item => {
            item.addEventListener('click', () => {
                const action = item.dataset.action;
                const mode = item.dataset.mode;
                handleComposerMode(action, mode);
                quickActionsMenu.classList.remove('open');
                plusBtn.classList.remove('active');
            });
        });
    }
    
    // Close menu when clicking outside
    document.addEventListener('click', (e) => {
        if (quickActionsMenu && plusBtn) {
            if (!quickActionsMenu.contains(e.target) && !plusBtn.contains(e.target)) {
                quickActionsMenu.classList.remove('open');
                plusBtn.classList.remove('active');
            }
        }
        // Also handle home quick actions menu
        const homeQuickActionsMenu = document.getElementById('homeQuickActionsMenu');
        const homePlusBtn = document.getElementById('homePlusBtn');
        if (homeQuickActionsMenu && homePlusBtn) {
            if (!homeQuickActionsMenu.contains(e.target) && !homePlusBtn.contains(e.target)) {
                homeQuickActionsMenu.classList.remove('open');
                homePlusBtn.classList.remove('active');
            }
        }
    });
    
    // Home Plus Button (on landing page)
    const homePlusBtn = document.getElementById('homePlusBtn');
    const homeQuickActionsMenu = document.getElementById('homeQuickActionsMenu');
    
    if (homePlusBtn && homeQuickActionsMenu) {
        homePlusBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            homeQuickActionsMenu.classList.toggle('open');
            homePlusBtn.classList.toggle('active');
        });
        
        // Handle quick action clicks in home menu - show mode in input
        homeQuickActionsMenu.querySelectorAll('.composer-dropdown-item').forEach(item => {
            item.addEventListener('click', (e) => {
                // Skip handling for file input - let native behavior work
                if (item.querySelector('input[type="file"]') || e.target.type === 'file') {
                    e.stopPropagation();
                    return; // Let file input work naturally
                }
                
                e.preventDefault();
                e.stopPropagation();
                
                const action = item.dataset.action;
                const homeSearchInput = document.getElementById('homeSearchInput');
                
                // Mode labels for the text box (same as chat interface)
                const modeLabels = {
                    'upload': '[Files] ',
                    'image': '[Create image] ',
                    'video': '[Create video] ',
                    'research': '[Deep research] ',
                    'shopping': '[Shopping] ',
                    'study': '[Study] ',
                    'web': '[Web search] '
                };
                
                if (homeSearchInput && modeLabels[action]) {
                    // Set the mode text in the input
                    homeSearchInput.value = modeLabels[action];
                    // Store the mode
                    homeSearchInput.dataset.mode = action;
                    // Remove the onclick redirect temporarily
                    homeSearchInput.onclick = null;
                    // Allow typing in the field
                    homeSearchInput.readOnly = false;
                }
                
                homeQuickActionsMenu.classList.remove('open');
                homePlusBtn.classList.remove('active');
            });
        });
    }
    
    // Handle Enter key on home search input - redirect to auth with query
    const homeSearchInput = document.getElementById('homeSearchInput');
    const homeSendBtn = document.getElementById('homeSendBtn');
    
    function handleHomeSearch() {
        const query = homeSearchInput ? homeSearchInput.value.trim() : '';
        if (query) {
            // Save the query to localStorage so it can be used after sign in
            localStorage.setItem('pendingQuery', query);
            localStorage.setItem('pendingMode', homeSearchInput.dataset.mode || '');
        }
        // Redirect to auth page
        window.location.href = '/auth';
    }
    
    if (homeSearchInput) {
        homeSearchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                handleHomeSearch();
            }
        });
    }
    
    if (homeSendBtn) {
        homeSendBtn.addEventListener('click', (e) => {
            e.preventDefault();
            handleHomeSearch();
        });
    }
    
    if (modalSignupBtn) {
        modalSignupBtn.addEventListener('click', handleModalSignup);
    }
    
    if (modalEmail) {
        modalEmail.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                handleModalSignup();
            }
        });
    }
    
    if (heroSignupBtn) {
        heroSignupBtn.addEventListener('click', handleHeroSignup);
    }
    
    if (heroEmailInput) {
        heroEmailInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                handleHeroSignup();
            }
        });
    }
    
    // Voluntary signup button in chat interface
    const voluntarySignupBtn = document.getElementById('voluntarySignupBtn');
    if (voluntarySignupBtn) {
        voluntarySignupBtn.addEventListener('click', showSignupModal);
    }
    
    // Hide upgrade bar if already authenticated
    updateUpgradeBarVisibility();
    
    // iOS-compatible file inputs (using labels)
    const homeFileInput = document.getElementById('homeFileInput');
    const chatFileInput = document.getElementById('chatFileInput');
    
    if (homeFileInput) {
        homeFileInput.addEventListener('change', (e) => {
            const files = Array.from(e.target.files);
            if (files.length > 0) {
                handleFileSelection(e);
                // Close the menu
                const homeQuickActionsMenu = document.getElementById('homeQuickActionsMenu');
                const homePlusBtn = document.getElementById('homePlusBtn');
                if (homeQuickActionsMenu) homeQuickActionsMenu.classList.remove('open');
                if (homePlusBtn) homePlusBtn.classList.remove('active');
            }
        });
    }
    
    if (chatFileInput) {
        chatFileInput.addEventListener('change', (e) => {
            const files = Array.from(e.target.files);
            if (files.length > 0) {
                handleFileSelection(e);
                // Close the menu
                const quickActionsMenu = document.getElementById('quickActionsMenu');
                const plusBtn = document.getElementById('plusBtn');
                if (quickActionsMenu) quickActionsMenu.classList.remove('open');
                if (plusBtn) plusBtn.classList.remove('active');
            }
        });
    }
}

function updateUpgradeBarVisibility() {
    const upgradeBar = document.getElementById('chatUpgradeBar');
    if (!upgradeBar) return;
    
    if (isAuthenticated) {
        upgradeBar.classList.add('hidden');
    } else {
        upgradeBar.classList.remove('hidden');
    }
}

function loadChatInterface(pushState = true) {
    const heroSection = document.getElementById('heroSection');
    const chatSection = document.getElementById('chatSection');
    
    if (heroSection && chatSection) {
        heroSection.style.display = 'none';
        chatSection.style.display = 'flex';
        
        // Push browser history state for back button support
        // Only push if we're not already in chat view to avoid duplicate entries
        if (pushState && currentView !== 'chat') {
            history.pushState({ view: 'chat' }, '', '/?chat=true');
            currentView = 'chat';
        }
        
        setTimeout(() => {
            const chatInput = document.getElementById('chatInput');
            if (chatInput) chatInput.focus();
        }, 100);
    }
}

function renderChatHistory() {
    const chatContainer = document.getElementById('chatContainer');
    if (!chatContainer) return;
    
    chatContainer.innerHTML = '';
    
    // De-duplicate using message ID if available, otherwise fallback to content+index
    const renderedIds = new Set();
    
    chatHistory.forEach((msg, index) => {
        // Use message ID if available, otherwise create composite key with index
        const msgId = msg.id || `${index}-${msg.role}`;
        if (renderedIds.has(msgId)) return;
        renderedIds.add(msgId);
        
        if (msg.role === 'user') {
            addMessageToUI('user', msg.content);
        } else if (msg.role === 'assistant') {
            // Handle image messages from history
            if (msg.type === 'image' && msg.imageUrl) {
                addImageMessageToUI(msg.imageUrl, msg.promptUsed || msg.content?.replace('[Image: ', '').replace(']', '') || 'Generated image', msg.modelInfo || null);
            } else {
                addMessageToUI('assistant', msg.content, msg.modelInfo || null);
            }
        }
    });
    
    scrollToBottom(true); // Force scroll on initial render
}

// Current composer mode state
let currentComposerMode = 'default';

// Composer mode configurations
const COMPOSER_MODES = {
    'upload': { label: 'Upload', placeholder: 'Describe what you want to analyze...', icon: '📎' },
    'image': { label: 'Create Image', placeholder: 'Describe the image you want to create...', icon: '🖼️' },
    'deep_research': { label: 'Deep Research', placeholder: 'What would you like me to research in depth?', icon: '🔍' },
    'shopping': { label: 'Shopping', placeholder: 'What product are you looking for?', icon: '🛒' },
    'agent': { label: 'Agent', placeholder: 'What multi-step task should I help with?', icon: '🤖' },
    'study': { label: 'Study', placeholder: 'What would you like to learn about?', icon: '📚' },
    'web_search': { label: 'Web Search', placeholder: 'What do you want to search for?', icon: '🌐' },
    'canvas': { label: 'Canvas', placeholder: 'What would you like to create or edit?', icon: '✏️' }
};

// Handle composer mode selection
function handleComposerMode(action, mode) {
    // Special handling for upload - trigger file picker
    if (mode === 'upload') {
        triggerFilePicker();
        return;
    }
    
    const config = COMPOSER_MODES[mode];
    if (!config) {
        // Fallback to legacy action handling
        handleQuickAction(action);
        return;
    }
    
    // Set the composer mode
    currentComposerMode = mode;
    
    // First, make sure chat interface is loaded
    loadChatInterface();
    
    // Use setTimeout to ensure the chat interface is visible
    setTimeout(() => {
        const chatInput = document.getElementById('chatInput');
        if (chatInput) {
            chatInput.placeholder = config.placeholder;
            chatInput.focus();
        }
        
        // Show mode badge
        showModeBadge(mode, config.label, config.icon);
    }, 150);
}

// Trigger native file picker for upload
function triggerFilePicker() {
    // Create hidden file input if not exists
    let fileInput = document.getElementById('yonooFileInput');
    if (!fileInput) {
        fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.id = 'yonooFileInput';
        fileInput.accept = 'image/*,.pdf,.doc,.docx,.txt,.csv,.xlsx,.xls';
        fileInput.multiple = true;
        fileInput.style.display = 'none';
        document.body.appendChild(fileInput);
        
        // Handle file selection
        fileInput.addEventListener('change', handleFileSelection);
    }
    
    // Trigger click to open file picker
    fileInput.click();
}

// Handle selected files
function handleFileSelection(e) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    // Set composer mode
    currentComposerMode = 'upload';
    
    // Load chat interface
    loadChatInterface();
    
    setTimeout(() => {
        // Show file names in badge
        const fileNames = Array.from(files).map(f => f.name).join(', ');
        const truncatedNames = fileNames.length > 30 ? fileNames.substring(0, 30) + '...' : fileNames;
        showModeBadge('upload', truncatedNames, '📎');
        
        // Update placeholder
        const chatInput = document.getElementById('chatInput');
        if (chatInput) {
            chatInput.placeholder = `Ask about: ${truncatedNames}`;
            chatInput.focus();
        }
        
        // Store files for later use (would be used when sending message)
        window.pendingFiles = files;
    }, 150);
    
    // Reset input so same file can be selected again
    e.target.value = '';
}

// Show mode badge above input
function showModeBadge(mode, label, icon) {
    // Remove existing badge if any
    const existingBadge = document.querySelector('.composer-mode-badge');
    if (existingBadge) existingBadge.remove();
    
    // Create badge
    const badge = document.createElement('div');
    badge.className = 'composer-mode-badge';
    badge.innerHTML = `
        <span class="mode-icon">${icon}</span>
        <span class="mode-label">${label}</span>
        <button class="mode-clear" onclick="clearComposerMode()">×</button>
    `;
    
    // Insert before input wrapper
    const inputArea = document.querySelector('.chat-input-area');
    const inputWrapper = document.querySelector('.input-wrapper-chat');
    if (inputArea && inputWrapper) {
        inputArea.insertBefore(badge, inputWrapper);
    }
}

// Clear composer mode
function clearComposerMode() {
    currentComposerMode = 'default';
    const badge = document.querySelector('.composer-mode-badge');
    if (badge) badge.remove();
    
    const chatInput = document.getElementById('chatInput');
    if (chatInput) {
        chatInput.placeholder = 'Type your message...';
    }
}

// Legacy Quick Action handlers (kept for backwards compatibility)
function handleQuickAction(action) {
    const actionPrompts = {
        'research': { placeholder: 'What would you like me to research in depth?', task: 'ask' },
        'web': { placeholder: 'What do you want to search the web for?', task: 'ask' },
        'analyze': { placeholder: 'What would you like me to analyze?', task: 'fix' },
        'code': { placeholder: 'Describe the code you need help with...', task: 'fix' },
        'creative': { placeholder: 'What creative content should I help with?', task: 'create' },
        'fast': { placeholder: 'Ask anything for a quick response...', task: 'default' }
    };
    
    const config = actionPrompts[action];
    if (!config) return;
    
    loadChatInterface();
    
    setTimeout(() => {
        const chatInput = document.getElementById('chatInput');
        if (chatInput) {
            chatInput.placeholder = config.placeholder;
            chatInput.focus();
            currentTask = config.task;
        }
    }, 150);
}

async function sendMessage(text) {
    if (!text.trim()) return;
    
    if (!isAuthenticated && anonMessageCount >= 50) {
        showSignupModal();
        return;
    }
    
    const userMsgId = 'msg-' + Date.now();
    addMessageToUI('user', text);
    chatHistory.push({ id: userMsgId, role: 'user', type: 'text', content: text });
    saveChatHistory();
    
    if (!isAuthenticated) {
        incrementMessageCount();
    }
    
    const loadingId = showLoading();
    let modeUsed = currentComposerMode;
    
    // Image generation requires explicit mode selection via + menu
    // Auto-detection disabled to prevent false positives on normal text prompts
    
    try {
        let response, data;
        
        // Route image requests to dedicated endpoint
        if (modeUsed === 'image') {
            response = await fetch('/api/image', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    prompt: text,
                    userEmail: userEmail
                })
            });
            data = await response.json();
        } else {
            response = await fetch('/yonoo/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: text,
                    taskType: currentTask,
                    composerMode: modeUsed,
                    conversationHistory: chatHistory.slice(0, -1),
                    model: 'gpt',
                    userEmail: userEmail,
                    userId: userId
                })
            });
            data = await response.json();
        }
        
        // Clear composer mode after sending
        if (modeUsed !== 'default') {
            clearComposerMode();
        }
        
        removeLoading(loadingId);
        
        // Handle typed responses
        if (response.ok) {
            const messageId = 'msg-' + Date.now();
            
            // Update remaining chats from API response
            if (data.messagesRemaining !== undefined) {
                localStorage.setItem('yonoo_chats_remaining', data.messagesRemaining);
                updateMessageCountIndicator();
            }
            
            if (data.type === 'image' && data.imageUrl) {
                // Image response - render as image card
                const modelInfo = {
                    model: data.model || 'DALL-E 3',
                    provider: data.provider || 'openai'
                };
                addImageMessageToUI(data.imageUrl, data.promptUsed, modelInfo);
                chatHistory.push({ 
                    id: messageId,
                    role: 'assistant', 
                    type: 'image',
                    content: `[Image: ${data.promptUsed}]`,
                    promptUsed: data.promptUsed,
                    imageUrl: data.imageUrl,
                    modelInfo 
                });
                saveChatHistory();
            } else if (data.response) {
                // Text response
                const modelInfo = {
                    model: data.model || 'Yonoo AI',
                    provider: data.provider || 'yonoo'
                };
                addMessageToUI('assistant', data.response, modelInfo);
                chatHistory.push({ 
                    id: messageId,
                    role: 'assistant', 
                    type: 'text', 
                    content: data.response, 
                    modelInfo 
                });
                saveChatHistory();
            }
        } else if (data.error === 'signup_required') {
            showSignupModal();
        } else if (data.error === 'limit_reached') {
            // Daily limit reached - show upgrade prompt
            addMessageToUI('assistant', data.message || 'You\'ve reached your daily limit. Upgrade for more chats!');
            localStorage.setItem('yonoo_chats_remaining', '0');
            updateMessageCountIndicator();
        } else if (data.error === 'upgrade_required') {
            addMessageToUI('assistant', data.message || 'This feature requires an upgrade. Check out our plans!');
        } else {
            addMessageToUI('assistant', data.message || 'Sorry, something went wrong. Please try again.');
        }
    } catch (error) {
        console.error('Chat error:', error);
        removeLoading(loadingId);
        addMessageToUI('assistant', 'Connection error. Please check your internet and try again.');
    }
    
    scrollToBottom();
}

function renderMarkdown(text) {
    let html = text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    
    html = html.replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    html = html.replace(/^---$/gm, '<hr>');
    html = html.replace(/\n/g, '<br>');
    
    return html;
}

function extractFollowUpQuestions(content) {
    const lines = content.split('\n');
    const followUps = [];
    const contentLines = [];
    
    for (const line of lines) {
        if (line.trim().startsWith('→ ')) {
            followUps.push(line.trim().substring(2).trim());
        } else {
            contentLines.push(line);
        }
    }
    
    return {
        mainContent: contentLines.join('\n').trim(),
        followUps: followUps
    };
}

function addMessageToUI(role, content, modelInfo = null) {
    const chatContainer = document.getElementById('chatContainer');
    if (!chatContainer) return;
    
    const messageId = 'msg-' + Date.now();
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}-message`;
    messageDiv.id = messageId;
    messageDiv.dataset.content = content;
    if (modelInfo) {
        messageDiv.dataset.model = modelInfo.model || 'unknown';
        messageDiv.dataset.provider = modelInfo.provider || 'unknown';
    }
    
    let displayContent = content;
    let followUpQuestions = [];
    
    if (role === 'assistant') {
        const extracted = extractFollowUpQuestions(content);
        displayContent = extracted.mainContent;
        followUpQuestions = extracted.followUps;
    }
    
    const bubbleDiv = document.createElement('div');
    bubbleDiv.className = 'message-bubble';
    bubbleDiv.innerHTML = renderMarkdown(displayContent);
    
    messageDiv.appendChild(bubbleDiv);
    
    // Add AI attribution badge for assistant messages
    if (role === 'assistant' && modelInfo) {
        const badgeDiv = document.createElement('div');
        badgeDiv.className = 'ai-badge';
        const modelName = modelInfo.model || 'Yonoo AI';
        const providerName = modelInfo.provider || '';
        badgeDiv.innerHTML = `<span class="ai-badge-icon">&#10024;</span> ${modelName}${providerName ? ' · ' + providerName : ''}`;
        messageDiv.appendChild(badgeDiv);
    }
    
    // Add action buttons for assistant messages
    if (role === 'assistant') {
        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'message-actions';
        actionsDiv.innerHTML = `
            <button class="action-btn" data-action="copy" title="Copy">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <rect x="9" y="9" width="13" height="13" rx="2" stroke="currentColor" stroke-width="2"/>
                    <path d="M5 15H4C2.89543 15 2 14.1046 2 13V4C2 2.89543 2.89543 2 4 2H13C14.1046 2 15 2.89543 15 4V5" stroke="currentColor" stroke-width="2"/>
                </svg>
            </button>
            <button class="action-btn" data-action="speak" title="Read aloud">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M11 5L6 9H2V15H6L11 19V5Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M15.54 8.46C16.4774 9.39764 17.0039 10.6692 17.0039 11.995C17.0039 13.3208 16.4774 14.5924 15.54 15.53" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M19.07 4.93C20.9447 6.80528 21.9979 9.34836 21.9979 12C21.9979 14.6516 20.9447 17.1947 19.07 19.07" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </button>
            <button class="action-btn feedback-btn" data-action="thumbsup" title="Good response">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M7 22H4C3.46957 22 2.96086 21.7893 2.58579 21.4142C2.21071 21.0391 2 20.5304 2 20V13C2 12.4696 2.21071 11.9609 2.58579 11.5858C2.96086 11.2107 3.46957 11 4 11H7M14 9V5C14 4.20435 13.6839 3.44129 13.1213 2.87868C12.5587 2.31607 11.7956 2 11 2L7 11V22H18.28C18.7623 22.0055 19.2304 21.8364 19.5979 21.524C19.9654 21.2116 20.2077 20.7769 20.28 20.3L21.66 11.3C21.7035 11.0134 21.6842 10.7207 21.6033 10.4423C21.5225 10.1638 21.3821 9.90629 21.1919 9.68751C21.0016 9.46873 20.7661 9.29393 20.5016 9.17522C20.2371 9.0565 19.9499 8.99672 19.66 9H14Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </button>
            <button class="action-btn feedback-btn" data-action="thumbsdown" title="Poor response">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M17 2H19.67C20.236 1.98999 20.7859 2.18813 21.2154 2.55681C21.6449 2.9255 21.9241 3.43894 22 4V11C21.9241 11.5611 21.6449 12.0745 21.2154 12.4432C20.7859 12.8119 20.236 13.01 19.67 13H17M10 15V19C10 19.7956 10.3161 20.5587 10.8787 21.1213C11.4413 21.6839 12.2044 22 13 22L17 13V2H5.72C5.23767 1.99454 4.76961 2.16359 4.40209 2.47599C4.03457 2.78839 3.79232 3.22309 3.72 3.7L2.34 12.7C2.29651 12.9866 2.31583 13.2793 2.39666 13.5577C2.4775 13.8362 2.61788 14.0937 2.80814 14.3125C2.9984 14.5313 3.23392 14.7061 3.49843 14.8248C3.76294 14.9435 4.05009 15.0033 4.34 15H10Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </button>
            <button class="action-btn" data-action="regenerate" title="Regenerate">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M1 4V10H7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M23 20V14H17" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M20.49 9C19.9828 7.56678 19.1209 6.2854 17.9845 5.27542C16.8482 4.26543 15.4745 3.55976 13.9917 3.22426C12.5089 2.88875 10.9652 2.93434 9.50481 3.35677C8.04437 3.77921 6.71475 4.5645 5.64 5.64L1 10M23 14L18.36 18.36C17.2853 19.4355 15.9556 20.2208 14.4952 20.6432C13.0348 21.0657 11.4911 21.1113 10.0083 20.7757C8.52547 20.4402 7.1518 19.7346 6.01547 18.7246C4.87913 17.7146 4.01717 16.4332 3.51 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </button>
            <button class="action-btn" data-action="share" title="Share">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M4 12V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M16 6L12 2L8 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M12 2V15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </button>
        `;
        messageDiv.appendChild(actionsDiv);
        
        // Add event listeners for action buttons
        actionsDiv.querySelectorAll('.action-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                handleMessageAction(btn.dataset.action, messageId, content, modelInfo);
            });
        });
        
        // Add follow-up questions as clickable chips
        if (followUpQuestions.length > 0) {
            const followUpDiv = document.createElement('div');
            followUpDiv.className = 'follow-up-questions';
            
            followUpQuestions.forEach(question => {
                const chip = document.createElement('button');
                chip.className = 'follow-up-chip';
                chip.textContent = question;
                chip.addEventListener('click', () => {
                    const input = document.getElementById('chatInput');
                    if (input) {
                        input.value = question;
                        input.focus();
                        sendMessage();
                    }
                });
                followUpDiv.appendChild(chip);
            });
            
            messageDiv.appendChild(followUpDiv);
        }
    }
    
    chatContainer.appendChild(messageDiv);
    scrollToBottom();
}

// Add image message to UI (for DALL-E responses)
function addImageMessageToUI(imageUrl, promptUsed, modelInfo = null) {
    const chatContainer = document.getElementById('chatContainer');
    if (!chatContainer) return;
    
    const messageId = 'msg-' + Date.now();
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message assistant-message image-message';
    messageDiv.id = messageId;
    messageDiv.dataset.type = 'image';
    messageDiv.dataset.imageUrl = imageUrl;
    
    const bubbleDiv = document.createElement('div');
    bubbleDiv.className = 'message-bubble image-bubble';
    bubbleDiv.innerHTML = `
        <div class="image-card">
            <img src="${imageUrl}" alt="${promptUsed}" class="generated-image" loading="lazy" />
            <div class="image-caption">${promptUsed}</div>
            <div class="image-actions">
                <a href="${imageUrl}" download="yonoo-image.png" class="image-action-btn" title="Download">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                        <polyline points="7 10 12 15 17 10"/>
                        <line x1="12" y1="15" x2="12" y2="3"/>
                    </svg>
                    Download
                </a>
                <button class="image-action-btn" onclick="window.open('${imageUrl}', '_blank')" title="Open">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                        <polyline points="15 3 21 3 21 9"/>
                        <line x1="10" y1="14" x2="21" y2="3"/>
                    </svg>
                    Open
                </button>
            </div>
        </div>
    `;
    
    messageDiv.appendChild(bubbleDiv);
    
    // Add AI attribution badge
    if (modelInfo) {
        const badgeDiv = document.createElement('div');
        badgeDiv.className = 'ai-badge';
        const modelName = modelInfo.model || 'DALL-E 3';
        const providerName = modelInfo.provider || 'openai';
        badgeDiv.innerHTML = `<span class="ai-badge-icon">&#127912;</span> ${modelName} · ${providerName}`;
        messageDiv.appendChild(badgeDiv);
    }
    
    chatContainer.appendChild(messageDiv);
    scrollToBottom();
}

// Handle message action buttons
let currentSpeechUtterance = null;

async function handleMessageAction(action, messageId, content, modelInfo) {
    const messageEl = document.getElementById(messageId);
    
    switch(action) {
        case 'copy':
            await navigator.clipboard.writeText(content);
            showToast('Copied to clipboard');
            break;
            
        case 'speak':
            if ('speechSynthesis' in window) {
                if (currentSpeechUtterance && window.speechSynthesis.speaking) {
                    window.speechSynthesis.cancel();
                    currentSpeechUtterance = null;
                } else {
                    currentSpeechUtterance = new SpeechSynthesisUtterance(content);
                    currentSpeechUtterance.rate = 0.9;
                    window.speechSynthesis.speak(currentSpeechUtterance);
                }
            } else {
                showToast('Speech not supported in this browser');
            }
            break;
            
        case 'thumbsup':
        case 'thumbsdown':
            const feedbackType = action === 'thumbsup' ? 'positive' : 'negative';
            await saveFeedback(messageId, content, modelInfo, feedbackType);
            
            // Update button state visually
            const feedbackBtns = messageEl.querySelectorAll('.feedback-btn');
            feedbackBtns.forEach(btn => btn.classList.remove('active'));
            const activeBtn = messageEl.querySelector(`[data-action="${action}"]`);
            if (activeBtn) activeBtn.classList.add('active');
            
            showToast(feedbackType === 'positive' ? 'Thanks for the feedback!' : 'Thanks, we\'ll improve');
            break;
            
        case 'regenerate':
            // Find the last user message and resend it
            const lastUserMsg = chatHistory.filter(m => m.role === 'user').pop();
            if (lastUserMsg) {
                sendMessage(lastUserMsg.content);
            }
            break;
            
        case 'share':
            const shareText = `Response from Yonoo AI (${modelInfo?.model || 'AI'}):\n\n${content}\n\nTry Yonoo at https://yonoo.ai`;
            if (navigator.share) {
                await navigator.share({ text: shareText });
            } else {
                await navigator.clipboard.writeText(shareText);
                showToast('Copied to clipboard for sharing');
            }
            break;
    }
}

async function saveFeedback(messageId, content, modelInfo, feedbackType) {
    try {
        await fetch('/api/feedback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                messageId,
                content: content.substring(0, 500), // Limit content size
                model: modelInfo?.model || 'unknown',
                provider: modelInfo?.provider || 'unknown',
                feedbackType,
                userEmail: userEmail,
                userId: userId
            })
        });
    } catch (error) {
        console.error('Error saving feedback:', error);
    }
}

function showToast(message) {
    const existingToast = document.querySelector('.yonoo-toast');
    if (existingToast) existingToast.remove();
    
    const toast = document.createElement('div');
    toast.className = 'yonoo-toast';
    toast.textContent = message;
    document.body.appendChild(toast);
    
    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 2000);
}

function showLoading() {
    const chatContainer = document.getElementById('chatContainer');
    if (!chatContainer) return null;
    
    const loadingId = 'loading-' + Date.now();
    const loadingDiv = document.createElement('div');
    loadingDiv.id = loadingId;
    loadingDiv.className = 'message assistant-message';
    loadingDiv.innerHTML = `
        <div class="message-bubble">
            <div class="loading-dots">
                <span></span>
                <span></span>
                <span></span>
            </div>
        </div>
    `;
    
    chatContainer.appendChild(loadingDiv);
    scrollToBottom();
    
    return loadingId;
}

function removeLoading(loadingId) {
    if (loadingId) {
        const loadingEl = document.getElementById(loadingId);
        if (loadingEl) loadingEl.remove();
    }
}

function scrollToBottom(force = false) {
    const chatContainer = document.getElementById('chatContainer');
    if (chatContainer) {
        setTimeout(() => {
            // Only auto-scroll if user is near the bottom (within 150px) or force is true
            const isNearBottom = chatContainer.scrollHeight - chatContainer.scrollTop - chatContainer.clientHeight < 150;
            if (isNearBottom || force) {
                chatContainer.scrollTop = chatContainer.scrollHeight;
            }
        }, 50);
    }
}

function incrementMessageCount() {
    anonMessageCount++;
    localStorage.setItem('yonoo_anon_messages', anonMessageCount.toString());
    updateMessageCountIndicator();
    
    if (anonMessageCount >= 50) {
        setTimeout(() => {
            showSignupModal();
        }, 1000);
    }
}

function updateMessageCountIndicator() {
    const indicator = document.getElementById('messageCountIndicator');
    if (!indicator) return;
    
    if (isAuthenticated) {
        // Authenticated user - show remaining chats from API (hide until data loaded)
        const remaining = localStorage.getItem('yonoo_chats_remaining');
        
        if (remaining === 'unlimited' || remaining === '-1') {
            indicator.innerHTML = '<span class="indicator-icon">∞</span> Unlimited chats';
            indicator.style.display = 'flex';
            indicator.className = 'message-count-indicator unlimited';
        } else if (remaining !== null && remaining !== '') {
            const num = parseInt(remaining);
            if (num === 0) {
                indicator.innerHTML = '<span class="indicator-icon">⚠️</span> Daily limit reached';
                indicator.style.display = 'flex';
                indicator.className = 'message-count-indicator critical';
            } else {
                const statusClass = num <= 2 ? 'critical' : (num <= 5 ? 'low' : 'normal');
                indicator.innerHTML = `<span class="indicator-icon">💬</span> ${num} chat${num === 1 ? '' : 's'} left today`;
                indicator.style.display = 'flex';
                indicator.className = `message-count-indicator ${statusClass}`;
            }
        } else {
            // No data yet - hide indicator until first API response
            indicator.style.display = 'none';
        }
    } else {
        // Anonymous user
        const remaining = Math.max(0, 50 - anonMessageCount);
        if (remaining === 0) {
            // Quota exhausted - hide indicator (modal handles signup prompt)
            indicator.style.display = 'none';
        } else if (anonMessageCount > 0) {
            // Show countdown after first message
            const statusClass = remaining <= 3 ? 'critical' : (remaining <= 7 ? 'low' : 'normal');
            indicator.innerHTML = `<span class="indicator-icon">💬</span> ${remaining} free chat${remaining === 1 ? '' : 's'} left`;
            indicator.style.display = 'flex';
            indicator.className = `message-count-indicator ${statusClass}`;
        } else {
            // First time anonymous user - hide until they use a message
            indicator.style.display = 'none';
        }
    }
}

function saveChatHistory() {
    localStorage.setItem('yonoo_anon_history', JSON.stringify(chatHistory));
}

function showSignupModal() {
    const modal = document.getElementById('signupModal');
    if (modal) {
        modal.style.display = 'flex';
        const emailInput = document.getElementById('modalEmail');
        if (emailInput) {
            setTimeout(() => emailInput.focus(), 100);
        }
    }
}

function hideSignupModal() {
    const modal = document.getElementById('signupModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

async function handleHeroSignup() {
    const emailInput = document.getElementById('heroEmailInput');
    const signupBtn = document.getElementById('heroSignupBtn');
    
    if (!emailInput || !signupBtn) return;
    
    const email = emailInput.value.trim();
    
    if (!email || !email.includes('@')) {
        alert('Please enter a valid email address');
        return;
    }
    
    signupBtn.disabled = true;
    signupBtn.textContent = 'Creating...';
    
    try {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email })
        });
        
        const data = await response.json();
        
        if (response.ok && data.userId) {
            userId = data.userId;
            userEmail = data.email;
            
            localStorage.setItem('yonoo_user_id', userId);
            localStorage.setItem('yonoo_user_email', userEmail);
            if (data.tier) {
                localStorage.setItem('yonoo_user_tier', data.tier);
            }
            
            isAuthenticated = true;
            
            signupBtn.textContent = 'Success! Redirecting...';
            
            setTimeout(() => {
                window.location.href = '/app';
            }, 800);
        } else {
            alert(data.error || 'Signup failed. Please try again.');
            signupBtn.disabled = false;
            signupBtn.textContent = 'Start Free';
        }
    } catch (error) {
        console.error('Signup error:', error);
        alert('Connection error. Please try again.');
        signupBtn.disabled = false;
        signupBtn.textContent = 'Start Free';
    }
}

async function handleModalSignup() {
    const emailInput = document.getElementById('modalEmail');
    const signupBtn = document.getElementById('modalSignupBtn');
    
    if (!emailInput || !signupBtn) return;
    
    const email = emailInput.value.trim();
    
    if (!email || !email.includes('@')) {
        alert('Please enter a valid email address');
        return;
    }
    
    signupBtn.disabled = true;
    signupBtn.textContent = 'Creating account...';
    
    try {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email })
        });
        
        const data = await response.json();
        
        if (response.ok && data.userId) {
            userId = data.userId;
            userEmail = data.email;
            
            localStorage.setItem('yonoo_user_id', userId);
            localStorage.setItem('yonoo_user_email', userEmail);
            if (data.tier) {
                localStorage.setItem('yonoo_user_tier', data.tier);
            }
            
            isAuthenticated = true;
            
            await transferHistory();
            
            localStorage.removeItem('yonoo_anon_messages');
            localStorage.removeItem('yonoo_anon_history');
            anonMessageCount = 0;
            
            hideSignupModal();
            updateMessageCountIndicator();
            updateUpgradeBarVisibility();
            
            setTimeout(() => {
                window.location.href = '/app';
            }, 1000);
        } else {
            alert(data.error || 'Signup failed. Please try again.');
            signupBtn.disabled = false;
            signupBtn.textContent = 'Continue Free';
        }
    } catch (error) {
        console.error('Signup error:', error);
        alert('Connection error. Please try again.');
        signupBtn.disabled = false;
        signupBtn.textContent = 'Continue Free';
    }
}

async function transferHistory() {
    if (chatHistory.length === 0) return;
    
    try {
        const response = await fetch('/api/transfer-history', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: userId,
                messages: chatHistory,
                taskType: currentTask
            })
        });
        
        if (response.ok) {
            console.log('History transferred successfully');
        } else {
            console.log('History transfer failed, but continuing...');
        }
    } catch (error) {
        console.error('History transfer error:', error);
    }
}

function initThemeToggle() {
    const toggle = document.getElementById('themeToggle');
    const html = document.documentElement;
    
    // Set theme on page load - default to dark
    const savedTheme = localStorage.getItem('yonoo-theme-v2') || 'dark';
    html.setAttribute('data-theme', savedTheme);
    
    if (!toggle) return;
    
    toggle.addEventListener('click', () => {
        const currentTheme = html.getAttribute('data-theme') || 'dark';
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        
        html.setAttribute('data-theme', newTheme);
        localStorage.setItem('yonoo-theme-v2', newTheme);
    });
}

function initCookieConsent() {
    const banner = document.getElementById('cookieBanner');
    const modal = document.getElementById('cookieModal');
    const acceptBtn = document.getElementById('cookieAccept');
    const rejectBtn = document.getElementById('cookieReject');
    const customizeBtn = document.getElementById('cookieCustomize');
    const cookiePrefsLink = document.getElementById('cookiePrefsLink');
    const modalSave = document.getElementById('modalSave');
    const modalReject = document.getElementById('modalReject');
    const analyticsToggle = document.getElementById('analyticsToggle');
    const marketingToggle = document.getElementById('marketingToggle');
    
    if (!banner || !modal) return;
    
    const existingConsent = localStorage.getItem('yonoo_cookie_consent');
    
    if (!existingConsent) {
        banner.classList.add('show');
    } else {
        try {
            const consent = JSON.parse(existingConsent);
            if (analyticsToggle && consent.analytics) analyticsToggle.classList.add('active');
            if (marketingToggle && consent.marketing) marketingToggle.classList.add('active');
        } catch (e) {
            console.error('Error parsing cookie consent:', e);
        }
    }
    
    function saveConsent(analytics, marketing) {
        const consent = {
            essential: true,
            analytics: analytics,
            marketing: marketing,
            timestamp: Date.now()
        };
        localStorage.setItem('yonoo_cookie_consent', JSON.stringify(consent));
    }
    
    if (acceptBtn) {
        acceptBtn.addEventListener('click', () => {
            saveConsent(true, true);
            banner.classList.remove('show');
        });
    }
    
    if (rejectBtn) {
        rejectBtn.addEventListener('click', () => {
            saveConsent(false, false);
            banner.classList.remove('show');
        });
    }
    
    if (customizeBtn) {
        customizeBtn.addEventListener('click', () => {
            banner.classList.remove('show');
            modal.classList.add('show');
        });
    }
    
    if (cookiePrefsLink) {
        cookiePrefsLink.addEventListener('click', (e) => {
            e.preventDefault();
            modal.classList.add('show');
        });
    }
    
    document.querySelectorAll('.cookie-toggle:not(.disabled)').forEach(toggle => {
        toggle.addEventListener('click', () => {
            toggle.classList.toggle('active');
        });
    });
    
    if (modalSave) {
        modalSave.addEventListener('click', () => {
            const analytics = analyticsToggle ? analyticsToggle.classList.contains('active') : false;
            const marketing = marketingToggle ? marketingToggle.classList.contains('active') : false;
            saveConsent(analytics, marketing);
            modal.classList.remove('show');
        });
    }
    
    if (modalReject) {
        modalReject.addEventListener('click', () => {
            if (analyticsToggle) analyticsToggle.classList.remove('active');
            if (marketingToggle) marketingToggle.classList.remove('active');
            saveConsent(false, false);
            modal.classList.remove('show');
        });
    }
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('show');
    });
}
