let anonMessageCount = parseInt(localStorage.getItem('yonoo_anon_messages') || '0');
let chatHistory = JSON.parse(localStorage.getItem('yonoo_anon_history') || '[]');
let currentTask = 'default';
let isAuthenticated = false;
let userId = null;
let userEmail = null;

document.addEventListener('DOMContentLoaded', function() {
    checkAuthStatus();
    initializeEventListeners();
    updateMessageCountIndicator();
    
    if (chatHistory.length > 0 && !isAuthenticated) {
        loadChatInterface();
        renderChatHistory();
    }
});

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
                loadChatInterface();
                sendMessage(message);
                searchInput.value = '';
            }
        });
    }
    
    if (searchInput) {
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const message = searchInput.value.trim();
                if (message) {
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
    
    // Quick Actions Menu
    const plusBtn = document.getElementById('plusBtn');
    const quickActionsMenu = document.getElementById('quickActionsMenu');
    const quickActionsClose = document.getElementById('quickActionsClose');
    const quickActionItems = document.querySelectorAll('.quick-action-item');
    
    if (plusBtn && quickActionsMenu) {
        plusBtn.addEventListener('click', () => {
            const isOpen = quickActionsMenu.classList.contains('open');
            quickActionsMenu.classList.toggle('open');
            plusBtn.classList.toggle('active');
        });
    }
    
    if (quickActionsClose) {
        quickActionsClose.addEventListener('click', () => {
            quickActionsMenu.classList.remove('open');
            plusBtn.classList.remove('active');
        });
    }
    
    quickActionItems.forEach(item => {
        item.addEventListener('click', () => {
            const action = item.dataset.action;
            handleQuickAction(action);
            quickActionsMenu.classList.remove('open');
            plusBtn.classList.remove('active');
        });
    });
    
    // Close menu when clicking outside
    document.addEventListener('click', (e) => {
        if (quickActionsMenu && plusBtn) {
            if (!quickActionsMenu.contains(e.target) && !plusBtn.contains(e.target)) {
                quickActionsMenu.classList.remove('open');
                plusBtn.classList.remove('active');
            }
        }
    });
    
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

function loadChatInterface() {
    const heroSection = document.getElementById('heroSection');
    const chatSection = document.getElementById('chatSection');
    
    if (heroSection && chatSection) {
        heroSection.style.display = 'none';
        chatSection.style.display = 'flex';
        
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
    
    chatHistory.forEach(msg => {
        if (msg.role === 'user') {
            addMessageToUI('user', msg.content);
        } else if (msg.role === 'assistant') {
            addMessageToUI('assistant', msg.content);
        }
    });
    
    scrollToBottom();
}

// Quick Action handlers - routes to specific AI models
function handleQuickAction(action) {
    const chatInput = document.getElementById('chatInput');
    
    const actionPrompts = {
        'research': {
            placeholder: 'What would you like me to research in depth?',
            prefix: '[Deep Research] ',
            task: 'ask'
        },
        'websearch': {
            placeholder: 'What do you want to search the web for?',
            prefix: '[Web Search] ',
            task: 'ask'
        },
        'analyze': {
            placeholder: 'What would you like me to analyze?',
            prefix: '[Analyze] ',
            task: 'fix'
        },
        'code': {
            placeholder: 'Describe the code you need help with...',
            prefix: '[Code] ',
            task: 'fix'
        },
        'creative': {
            placeholder: 'What creative content should I help with?',
            prefix: '[Creative] ',
            task: 'create'
        },
        'fast': {
            placeholder: 'Ask anything for a quick response...',
            prefix: '[Fast] ',
            task: 'default'
        }
    };
    
    const config = actionPrompts[action];
    if (config && chatInput) {
        chatInput.placeholder = config.placeholder;
        chatInput.value = config.prefix;
        chatInput.focus();
        
        // Update the current task to route to appropriate AI
        currentTask = config.task;
        
        // Update task tile selection visually
        const taskTiles = document.querySelectorAll('.task-tile');
        taskTiles.forEach(t => t.classList.remove('active'));
        const matchingTile = document.querySelector(`[data-task="${config.task}"]`);
        if (matchingTile) matchingTile.classList.add('active');
    }
}

async function sendMessage(text) {
    if (!text.trim()) return;
    
    if (!isAuthenticated && anonMessageCount >= 25) {
        showSignupModal();
        return;
    }
    
    addMessageToUI('user', text);
    chatHistory.push({ role: 'user', content: text });
    saveChatHistory();
    
    if (!isAuthenticated) {
        incrementMessageCount();
    }
    
    const loadingId = showLoading();
    
    try {
        const response = await fetch('/yonoo/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: text,
                taskType: currentTask,
                conversationHistory: chatHistory.slice(0, -1), // Send history BEFORE current message
                model: 'gpt',
                userEmail: userEmail,
                userId: userId
            })
        });
        
        const data = await response.json();
        
        removeLoading(loadingId);
        
        if (response.ok && data.response) {
            addMessageToUI('assistant', data.response);
            chatHistory.push({ role: 'assistant', content: data.response });
            saveChatHistory();
        } else if (data.error === 'signup_required') {
            showSignupModal();
        } else {
            addMessageToUI('assistant', 'Sorry, something went wrong. Please try again.');
        }
    } catch (error) {
        console.error('Chat error:', error);
        removeLoading(loadingId);
        addMessageToUI('assistant', 'Connection error. Please check your internet and try again.');
    }
    
    scrollToBottom();
}

function addMessageToUI(role, content) {
    const chatContainer = document.getElementById('chatContainer');
    if (!chatContainer) return;
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}-message`;
    
    const bubbleDiv = document.createElement('div');
    bubbleDiv.className = 'message-bubble';
    bubbleDiv.textContent = content;
    
    messageDiv.appendChild(bubbleDiv);
    chatContainer.appendChild(messageDiv);
    
    scrollToBottom();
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

function scrollToBottom() {
    const chatContainer = document.getElementById('chatContainer');
    if (chatContainer) {
        setTimeout(() => {
            chatContainer.scrollTop = chatContainer.scrollHeight;
        }, 50);
    }
}

function incrementMessageCount() {
    anonMessageCount++;
    localStorage.setItem('yonoo_anon_messages', anonMessageCount.toString());
    updateMessageCountIndicator();
    
    if (anonMessageCount >= 25) {
        setTimeout(() => {
            showSignupModal();
        }, 1000);
    }
}

function updateMessageCountIndicator() {
    const indicator = document.getElementById('messageCountIndicator');
    if (!indicator) return;
    
    if (!isAuthenticated && anonMessageCount > 0) {
        const remaining = Math.max(0, 25 - anonMessageCount);
        if (remaining > 0 && remaining <= 10) {
            // Only show countdown when close to limit (10 or fewer remaining)
            indicator.textContent = `${remaining} free message${remaining === 1 ? '' : 's'} remaining`;
            indicator.style.display = 'block';
        } else {
            indicator.textContent = '';
            indicator.style.display = 'none';
        }
    } else {
        indicator.textContent = '';
        indicator.style.display = 'none';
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
