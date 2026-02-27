/**
 * UMS — Dashboard JS
 * Full app logic: navigation, data fetching, DSA structures
 */

'use strict';

// ─────────────────────────────────────────────
// DSA 1: Stack — navigation history
// ─────────────────────────────────────────────
class Stack {
  constructor() { this._d = []; }
  push(v) { this._d.push(v); }
  pop()  { return this._d.length ? this._d.pop() : null; }
  peek() { return this._d[this._d.length - 1]; }
  get size() { return this._d.length; }
}

// ─────────────────────────────────────────────
// DSA 2: Queue — message polling queue
// ─────────────────────────────────────────────
class Queue {
  constructor() { this._d = []; }
  enqueue(v) { this._d.push(v); }
  dequeue()  { return this._d.length ? this._d.shift() : null; }
  peek()     { return this._d[0]; }
  get size() { return this._d.length; }
  isEmpty()  { return this._d.length === 0; }
}

// ─────────────────────────────────────────────
// DSA 3: HashMap — contact message cache
// ─────────────────────────────────────────────
class HashMap {
  constructor() { this._map = {}; }
  set(key, value) { this._map[key] = value; }
  get(key)  { return this._map[key] ?? null; }
  has(key)  { return key in this._map; }
  delete(key) { delete this._map[key]; }
  keys() { return Object.keys(this._map); }
}

// ─────────────────────────────────────────────
// State
// ─────────────────────────────────────────────

const navHistory    = new Stack();
const msgQueue      = new Queue();
const messageCache  = new HashMap();

let currentPage     = 'overview';
let currentContact  = null;
let dashboardData   = null;
let pollingInterval = null;

const token = localStorage.getItem('ums_token');
const user  = JSON.parse(localStorage.getItem('ums_user') || 'null');

// ─────────────────────────────────────────────
// API Helper
// ─────────────────────────────────────────────

async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...(options.headers || {})
    }
  });
  if (res.status === 401) {
    localStorage.clear();
    window.location.href = '/';
    return;
  }
  return res.json();
}

// ─────────────────────────────────────────────
// Boot
// ─────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  if (!token || !user) {
    window.location.href = '/';
    return;
  }
  initClock();
  loadDashboard();
  navHistory.push('overview');
});

async function loadDashboard() {
  dashboardData = await api('/api/dashboard');
  if (!dashboardData) return;

  populateSidebar(dashboardData.user);
  populateOverview(dashboardData);
  populateAcademics(dashboardData.enrollments);
}

// ─────────────────────────────────────────────
// Sidebar / User
// ─────────────────────────────────────────────

function populateSidebar(u) {
  document.getElementById('sidebarAvatar').textContent = u.avatar_initials || '??';
  document.getElementById('sidebarName').textContent   = u.name;
  document.getElementById('sidebarRole').textContent   = u.role;

  if (dashboardData.unreadMessages > 0) {
    const badge = document.getElementById('msgBadge');
    badge.textContent = dashboardData.unreadMessages;
    badge.style.display = 'flex';
    document.getElementById('notifDot').style.display = 'block';
  }
}

// ─────────────────────────────────────────────
// Overview Page
// ─────────────────────────────────────────────

function populateOverview(data) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  document.getElementById('welcomeGreeting').textContent = greeting;
  document.getElementById('welcomeName').textContent = `${data.user.name}`;
  document.getElementById('welcomeSub').textContent  = `${data.user.department}  ·  ID: ${data.user.student_id || '—'}`;

  document.querySelector('#wGPA .w-stat-val').textContent     = data.stats.gpa;
  document.querySelector('#wAtt .w-stat-val').textContent     = data.stats.avgAttendance + '%';
  document.querySelector('#wCourses .w-stat-val').textContent = data.stats.totalCourses;

  // Courses
  const courseList = document.getElementById('overviewCourseList');
  courseList.innerHTML = '';
  data.enrollments.slice(0, 4).forEach(e => {
    courseList.insertAdjacentHTML('beforeend', buildCourseItem(e));
  });

  // Announcements (mini)
  const annList = document.getElementById('overviewAnnList');
  annList.innerHTML = '';
  data.announcements.slice(0, 3).forEach(a => {
    annList.insertAdjacentHTML('beforeend', `
      <div class="ann-mini-item">
        <div class="ann-priority-dot priority-${a.priority}"></div>
        <div>
          <div class="ann-mini-title">${a.title}</div>
          <div class="ann-mini-meta">${a.author} · ${formatDate(a.posted_at)}</div>
        </div>
      </div>
    `);
  });
}

function buildCourseItem(e) {
  const gradeCls = gradeClass(e.grade);
  return `
    <div class="course-item">
      <div class="course-item-left">
        <div class="course-code">${e.code}</div>
        <div class="course-title">${e.title}</div>
        <div class="course-meta">${e.instructor} · ${e.schedule || '—'}</div>
      </div>
      <span class="grade-pill ${gradeCls}">${e.grade}</span>
    </div>
  `;
}

function gradeClass(grade) {
  if (!grade || grade === 'In Progress') return 'grade-ip';
  if (grade.startsWith('A')) return 'grade-a';
  if (grade.startsWith('B')) return 'grade-b';
  return 'grade-c';
}

// ─────────────────────────────────────────────
// Academics Page
// ─────────────────────────────────────────────

function populateAcademics(enrollments) {
  const tbody = document.getElementById('academicsBody');
  if (!enrollments.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="loading-cell">No courses enrolled.</td></tr>';
    return;
  }

  tbody.innerHTML = enrollments.map(e => {
    const attPct = e.attendance;
    const attCls = attPct >= 75 ? '' : attPct >= 60 ? 'warn' : 'danger';
    return `
      <tr>
        <td><strong style="color:var(--teal-300)">${e.code}</strong></td>
        <td style="color:var(--ivory)">${e.title}</td>
        <td>${e.instructor}</td>
        <td>${e.schedule || '—'}</td>
        <td>
          <div class="att-bar">
            <div class="att-bar-track">
              <div class="att-bar-fill ${attCls}" style="width:${attPct}%"></div>
            </div>
            <span style="font-size:0.78rem;color:var(--silver-300)">${attPct}%</span>
          </div>
        </td>
        <td><span class="grade-pill ${gradeClass(e.grade)}">${e.grade}</span></td>
      </tr>
    `;
  }).join('');
}

// ─────────────────────────────────────────────
// Finance Page
// ─────────────────────────────────────────────

async function loadFinance() {
  const fees = await api('/api/fees');
  if (!fees) return;

  const total    = fees.reduce((s, f) => s + f.amount, 0);
  const paid     = fees.reduce((s, f) => s + f.paid, 0);
  const pending  = total - paid;

  document.getElementById('financeSummary').innerHTML = `
    <div class="fin-stat">
      <div class="fin-stat-label">Total Fees</div>
      <div class="fin-stat-value">PKR ${total.toLocaleString()}</div>
    </div>
    <div class="fin-stat">
      <div class="fin-stat-label">Amount Paid</div>
      <div class="fin-stat-value positive">PKR ${paid.toLocaleString()}</div>
    </div>
    <div class="fin-stat">
      <div class="fin-stat-label">Outstanding</div>
      <div class="fin-stat-value ${pending > 0 ? 'warning' : 'positive'}">PKR ${pending.toLocaleString()}</div>
    </div>
  `;

  const feeList = document.getElementById('feeList');
  feeList.innerHTML = fees.map(f => {
    const pct = Math.round((f.paid / f.amount) * 100);
    const remaining = f.amount - f.paid;
    return `
      <div class="fee-record">
        <div class="fee-record-left">
          <div class="fee-semester">${f.semester}</div>
          <div class="fee-detail">
            PKR ${f.paid.toLocaleString()} / ${f.amount.toLocaleString()} paid
            · Due: ${formatDate(f.due_date)}
          </div>
          <div style="margin-top:8px">
            <div class="fee-progress-bar">
              <div class="fee-progress-fill ${f.status}" style="width:${pct}%"></div>
            </div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px">
          <span class="status-badge status-${f.status}">${f.status}</span>
          ${remaining > 0 ? `<button class="pay-btn" onclick="openPayModal(${f.id}, ${remaining})">Pay Now</button>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function openPayModal(feeId, remaining) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal-box">
      <div class="modal-title">Process Payment</div>
      <div class="modal-row">
        <span class="modal-row-label">Outstanding Balance</span>
        <span class="modal-row-value">PKR ${remaining.toLocaleString()}</span>
      </div>
      <div style="margin-top:16px">
        <div class="form-group">
          <label>Amount to Pay (PKR)</label>
          <input type="number" id="payAmount" value="${remaining}" min="1" max="${remaining}"
            style="background:rgba(10,31,31,0.6);border:1px solid rgba(42,168,168,0.2);border-radius:6px;padding:9px 12px;color:var(--ivory);font-size:0.9rem;outline:none;width:100%;font-family:inherit" />
        </div>
      </div>
      <div class="modal-btns">
        <button class="modal-btn-secondary" onclick="this.closest('.modal-overlay').remove()">Cancel</button>
        <button class="btn-primary" style="flex:1" onclick="processPayment(${feeId}, this.closest('.modal-overlay'))">
          <span>Confirm Payment</span>
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
}

async function processPayment(feeId, overlay) {
  const amount = parseFloat(document.getElementById('payAmount').value);
  if (!amount || amount <= 0) return;

  const data = await api('/api/fees/pay', {
    method: 'POST',
    body: JSON.stringify({ fee_id: feeId, amount })
  });

  if (data?.success) {
    overlay.remove();
    showReceiptModal(data.receipt);
    await loadFinance();
  }
}

function showReceiptModal(r) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal-box">
      <div style="text-align:center;margin-bottom:16px">
        <div style="width:48px;height:48px;background:rgba(26,122,74,0.15);border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 10px">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#66bb6a" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <div class="modal-title" style="margin-bottom:0">Payment Successful</div>
      </div>
      <div class="modal-row"><span class="modal-row-label">Amount Paid</span><span class="modal-row-value" style="color:#66bb6a">PKR ${r.amount_paid.toLocaleString()}</span></div>
      <div class="modal-row"><span class="modal-row-label">Total Paid</span><span class="modal-row-value">PKR ${r.total_paid.toLocaleString()}</span></div>
      <div class="modal-row"><span class="modal-row-label">Status</span><span class="status-badge status-${r.status}">${r.status}</span></div>
      <div class="modal-row"><span class="modal-row-label">Timestamp</span><span class="modal-row-value">${new Date(r.timestamp).toLocaleString()}</span></div>
      <div class="modal-btns">
        <button class="btn-primary" style="width:100%" onclick="this.closest('.modal-overlay').remove()">
          <span>Done</span>
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
}

// ─────────────────────────────────────────────
// Messages Page
// ─────────────────────────────────────────────

async function loadMessages() {
  const contacts = await api('/api/messages/contacts');
  if (!contacts) return;

  // DSA: use Stack to sort — recently contacted appear first
  const recentStack = new Stack();
  [...contacts].reverse().forEach(c => recentStack.push(c));

  const contactList = document.getElementById('contactList');
  contactList.innerHTML = '';

  // Pop from stack to maintain recency order
  const ordered = [];
  while (recentStack.size > 0) ordered.push(recentStack.pop());

  ordered.forEach(c => {
    contactList.insertAdjacentHTML('beforeend', buildContactItem(c));
  });
}

function buildContactItem(c) {
  return `
    <div class="contact-item" id="contact-${c.id}" onclick="openChat(${c.id}, '${c.name}', '${c.role}', '${c.avatar_initials || '??'}')">
      <div class="contact-avatar">${c.avatar_initials || '??'}</div>
      <div class="contact-info">
        <div class="contact-name">${c.name}</div>
        <div class="contact-role">${c.role}</div>
        ${c.last_message ? `<div class="contact-preview">${c.last_message.slice(0, 35)}...</div>` : ''}
      </div>
      ${c.unread > 0 ? `<div class="contact-unread">${c.unread}</div>` : ''}
    </div>
  `;
}

async function openChat(contactId, name, role, initials) {
  currentContact = contactId;

  // Highlight active contact
  document.querySelectorAll('.contact-item').forEach(el => el.classList.remove('active'));
  const contactEl = document.getElementById(`contact-${contactId}`);
  if (contactEl) {
    contactEl.classList.add('active');
    // Remove unread badge
    const badge = contactEl.querySelector('.contact-unread');
    if (badge) badge.remove();
  }

  // Load messages (use cache if available)
  let messages;
  if (messageCache.has(contactId)) {
    messages = messageCache.get(contactId);
  } else {
    messages = await api(`/api/messages/${contactId}`);
    if (!messages) return;
    messageCache.set(contactId, messages);
  }

  renderChat(contactId, name, role, initials, messages);

  // Start polling for new messages
  if (pollingInterval) clearInterval(pollingInterval);
  pollingInterval = setInterval(() => pollMessages(contactId), 4000);
}

function renderChat(contactId, name, role, initials, messages) {
  const chatPanel = document.getElementById('chatPanel');
  const currentUserId = user.id;

  chatPanel.innerHTML = `
    <div class="chat-header">
      <div class="contact-avatar" style="width:36px;height:36px;font-size:0.7rem;border-radius:10px">${initials}</div>
      <div>
        <div class="chat-header-name">${name}</div>
        <div class="chat-header-role">${role}</div>
      </div>
    </div>
    <div class="chat-messages" id="chatMessages">
      ${messages.map(m => buildBubble(m, currentUserId)).join('')}
    </div>
    <div class="chat-input-bar">
      <input class="chat-input" id="chatInput" placeholder="Type a message..." 
        onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();sendMessage(${contactId})}" />
      <button class="chat-send-btn" onclick="sendMessage(${contactId})">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
      </button>
    </div>
  `;

  scrollChatToBottom();
}

function buildBubble(m, userId) {
  const isSent = m.sender_id === userId;
  const time = new Date(m.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `
    <div class="msg-bubble ${isSent ? 'sent' : 'received'}">
      ${m.content}
      <span class="msg-time">${time}</span>
    </div>
  `;
}

async function sendMessage(contactId) {
  const input = document.getElementById('chatInput');
  const content = input.value.trim();
  if (!content) return;

  input.value = '';

  // DSA: enqueue the outgoing message for optimistic render
  msgQueue.enqueue({ content, sent_at: new Date().toISOString(), sender_id: user.id });

  // Optimistic render
  const messagesDiv = document.getElementById('chatMessages');
  if (messagesDiv) {
    while (!msgQueue.isEmpty()) {
      const msg = msgQueue.dequeue();
      messagesDiv.insertAdjacentHTML('beforeend', buildBubble({ ...msg }, user.id));
    }
    scrollChatToBottom();
  }

  const data = await api('/api/messages/send', {
    method: 'POST',
    body: JSON.stringify({ receiver_id: contactId, content })
  });

  if (data?.success) {
    messageCache.delete(contactId); // invalidate cache
    await refreshMessages(contactId);
  }
}

async function pollMessages(contactId) {
  if (contactId !== currentContact) return;
  await refreshMessages(contactId);
}

async function refreshMessages(contactId) {
  const messages = await api(`/api/messages/${contactId}`);
  if (!messages) return;

  messageCache.set(contactId, messages);

  const contact = document.getElementById(`contact-${contactId}`);
  const name     = contact?.querySelector('.contact-name')?.textContent || '';
  const role     = contact?.querySelector('.contact-role')?.textContent || '';
  const initials = contact?.querySelector('.contact-avatar')?.textContent || '??';

  const panel = document.getElementById('chatMessages');
  if (panel) {
    const wasAtBottom = panel.scrollHeight - panel.scrollTop - panel.clientHeight < 60;
    panel.innerHTML = messages.map(m => buildBubble(m, user.id)).join('');
    if (wasAtBottom) scrollChatToBottom();
  }
}

function scrollChatToBottom() {
  const panel = document.getElementById('chatMessages');
  if (panel) panel.scrollTop = panel.scrollHeight;
}

// ─────────────────────────────────────────────
// Announcements Page
// ─────────────────────────────────────────────

async function loadAnnouncements() {
  const anns = await api('/api/announcements');
  if (!anns) return;

  const annList = document.getElementById('annList');
  annList.innerHTML = anns.map(a => `
    <div class="ann-item">
      <div class="ann-priority-dot priority-${a.priority}"></div>
      <div>
        <div class="ann-title">${a.title}</div>
        <div class="ann-body">${a.body}</div>
        <div class="ann-meta">${a.author} · ${formatDate(a.posted_at)}</div>
      </div>
    </div>
  `).join('');
}

// ─────────────────────────────────────────────
// Navigation
// ─────────────────────────────────────────────

function navigateTo(page, linkEl) {
  if (currentPage === page) return;

  // Update nav
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  if (linkEl) linkEl.classList.add('active');

  // Update pages
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(`page-${page}`)?.classList.add('active');

  // Update breadcrumb
  const titles = { overview: 'Overview', academics: 'Academics', finance: 'Finance', messages: 'Messages', announcements: 'Notices' };
  document.getElementById('pageTitle').textContent = titles[page] || page;
  document.getElementById('pageBreadcrumb').textContent = `Dashboard / ${titles[page] || page}`;

  // Push to nav stack
  navHistory.push(page);
  currentPage = page;

  // Lazy-load page data
  if (page === 'finance') loadFinance();
  if (page === 'messages') loadMessages();
  if (page === 'announcements') loadAnnouncements();

  // Stop message polling when leaving messages
  if (page !== 'messages' && pollingInterval) {
    clearInterval(pollingInterval);
    pollingInterval = null;
  }

  return false;
}

// ─────────────────────────────────────────────
// Sidebar toggle
// ─────────────────────────────────────────────

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('collapsed');
}

// ─────────────────────────────────────────────
// Logout
// ─────────────────────────────────────────────

async function handleLogout() {
  await fetch('/api/auth/logout', { method: 'POST' });
  localStorage.clear();
  window.location.href = '/';
}

// ─────────────────────────────────────────────
// Clock
// ─────────────────────────────────────────────

function initClock() {
  const el = document.getElementById('topbarTime');
  function tick() {
    el.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
  tick();
  setInterval(tick, 1000);
}

// ─────────────────────────────────────────────
// Utils
// ─────────────────────────────────────────────

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
