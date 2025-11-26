const form = document.getElementById('waitlistForm');
const emailInput = document.getElementById('emailInput');
const nameInput = document.getElementById('nameInput');
const submitBtn = document.getElementById('submitBtn');
const messageDiv = document.getElementById('message');
const counterEl = document.getElementById('signupCounter');
const socialProofEl = document.getElementById('socialProof');

const MINIMUM_THRESHOLD = 20;

function showMessage(text, type) {
  messageDiv.textContent = text;
  messageDiv.className = `message ${type} show`;
  
  setTimeout(() => {
    messageDiv.classList.remove('show');
  }, 5000);
}

function validateEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

async function loadSignupCount() {
  try {
    const response = await fetch('/api/waitlist/count');
    const data = await response.json();
    
    if (data.count !== undefined) {
      if (data.count >= MINIMUM_THRESHOLD) {
        counterEl.textContent = data.count.toLocaleString();
        socialProofEl.style.display = 'block';
      } else {
        socialProofEl.style.display = 'none';
      }
    }
  } catch (error) {
    console.error('Failed to load signup count:', error);
    socialProofEl.style.display = 'none';
  }
}

async function handleSubmit(e) {
  e.preventDefault();
  
  const email = emailInput.value.trim();
  const name = nameInput.value.trim();
  
  if (!email) {
    showMessage('Please enter your email address', 'error');
    return;
  }
  
  if (!validateEmail(email)) {
    showMessage('Please enter a valid email address', 'error');
    return;
  }
  
  submitBtn.disabled = true;
  submitBtn.textContent = 'Joining...';
  
  try {
    const response = await fetch('/api/waitlist/signup', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, name: name || undefined }),
    });
    
    const data = await response.json();
    
    if (response.ok) {
      showMessage("You're in! Check your email for confirmation.", 'success');
      emailInput.value = '';
      nameInput.value = '';
      loadSignupCount();
    } else {
      showMessage(data.error || 'Something went wrong. Please try again.', 'error');
    }
  } catch (error) {
    console.error('Signup error:', error);
    showMessage('Network error. Please check your connection and try again.', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Join Free Forever';
  }
}

form.addEventListener('submit', handleSubmit);

loadSignupCount();
