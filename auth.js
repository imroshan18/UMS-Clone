/**
 * UMS — Auth Page JS
 * Handles login, registration, tab switching
 */

// ── DSA: Stack for tracking auth attempt history ──
class Stack {
  constructor() { this._data = []; }
  push(item) { this._data.push(item); }
  pop() { return this._data.pop(); }
  peek() { return this._data[this._data.length - 1]; }
  get size() { return this._data.length; }
}

const authHistory = new Stack(); // tracks last auth action

// ── Tab switching ──────────────────────────────────

function switchTab(tab) {
  const isLogin = tab === 'login';

  document.getElementById('tabLogin').classList.toggle('active', isLogin);
  document.getElementById('tabRegister').classList.toggle('active', !isLogin);
  document.getElementById('tabIndicator').classList.toggle('right', !isLogin);

  document.getElementById('loginForm').classList.toggle('hidden', !isLogin);
  document.getElementById('registerForm').classList.toggle('hidden', isLogin);

  clearErrors();
  authHistory.push(tab);
}

function clearErrors() {
  ['loginError', 'registerError', 'registerSuccess'].forEach(id => {
    const el = document.getElementById(id);
    el.textContent = '';
    el.classList.remove('visible');
  });
}

function showError(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.classList.add('visible');
}

function showSuccess(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.classList.add('visible');
}

// ── Password toggle ────────────────────────────────

function togglePassword(id) {
  const input = document.getElementById(id);
  input.type = input.type === 'password' ? 'text' : 'password';
}

// ── Login ──────────────────────────────────────────

async function handleLogin(e) {
  e.preventDefault();
  clearErrors();

  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const btn = document.getElementById('loginBtn');

  btn.disabled = true;
  btn.querySelector('span').textContent = 'Signing in...';

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();

    if (!res.ok) {
      showError('loginError', data.error || 'Invalid credentials. Please try again.');
      return;
    }

    // Store token + user
    localStorage.setItem('ums_token', data.token);
    localStorage.setItem('ums_user', JSON.stringify(data.user));

    authHistory.push({ action: 'login', email, timestamp: Date.now() });

    // Redirect to dashboard
    window.location.href = '/pages/dashboard.html';

  } catch (err) {
    showError('loginError', 'Network error. Please check your connection.');
  } finally {
    btn.disabled = false;
    btn.querySelector('span').textContent = 'Sign In';
  }
}

// ── Register ───────────────────────────────────────

async function handleRegister(e) {
  e.preventDefault();
  clearErrors();

  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  const department = document.getElementById('regDept').value;
  const btn = document.getElementById('registerBtn');

  if (password.length < 6) {
    showError('registerError', 'Password must be at least 6 characters.');
    return;
  }

  btn.disabled = true;
  btn.querySelector('span').textContent = 'Creating account...';

  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, department })
    });

    const data = await res.json();

    if (!res.ok) {
      showError('registerError', data.error || 'Registration failed. Please try again.');
      return;
    }

    showSuccess('registerSuccess', '✓ Account created! You can now sign in.');
    document.getElementById('registerForm').reset();
    authHistory.push({ action: 'register', email, timestamp: Date.now() });

    setTimeout(() => switchTab('login'), 1800);

  } catch (err) {
    showError('registerError', 'Network error. Please try again.');
  } finally {
    btn.disabled = false;
    btn.querySelector('span').textContent = 'Create Account';
  }
}

// ── Auto-redirect if already logged in ────────────

(function checkAuth() {
  const token = localStorage.getItem('ums_token');
  if (token) {
    window.location.href = '/pages/dashboard.html';
  }
})();
