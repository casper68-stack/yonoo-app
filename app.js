let currentTaskType = 'default';

const chatContainer = document.getElementById('chatContainer');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const taskButtons = document.querySelectorAll('.task-btn');

taskButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        taskButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentTaskType = btn.dataset.task;
        
        const welcomeMsg = document.querySelector('.welcome-message');
        if (welcomeMsg) {
            welcomeMsg.remove();
        }
    });
});

sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

async function sendMessage() {
    const message = messageInput.value.trim();
    
    if (!message) return;
    
    const welcomeMsg = document.querySelector('.welcome-message');
    if (welcomeMsg) {
        welcomeMsg.remove();
    }
    
    addMessage('user', message);
    messageInput.value = '';
    sendBtn.disabled = true;
    
    const loadingDiv = showLoading();
    
    try {
        const response = await fetch('http://localhost:3000/yonoo/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                message: message,
                taskType: currentTaskType
            })
        });
        
        if (!response.ok) {
            throw new Error('Failed to get response from Yonoo');
        }
        
        const data = await response.json();
        
        loadingDiv.remove();
        addMessage('assistant', data.reply);
        
    } catch (error) {
        loadingDiv.remove();
        addMessage('assistant', 'Sorry, I encountered an error. Please make sure the backend is running and try again.');
        console.error('Error:', error);
    } finally {
        sendBtn.disabled = false;
        messageInput.focus();
    }
}

function addMessage(role, content) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    contentDiv.textContent = content;
    
    messageDiv.appendChild(contentDiv);
    chatContainer.appendChild(messageDiv);
    
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

function showLoading() {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message assistant';
    
    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'message-content loading';
    loadingDiv.innerHTML = `
        <div class="loading-dot"></div>
        <div class="loading-dot"></div>
        <div class="loading-dot"></div>
    `;
    
    messageDiv.appendChild(loadingDiv);
    chatContainer.appendChild(messageDiv);
    
    chatContainer.scrollTop = chatContainer.scrollHeight;
    
    return messageDiv;
}
