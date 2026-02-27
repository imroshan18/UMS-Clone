/**
 * UMS System — Backend Server
 * Node.js + Express + SQLite (better-sqlite3)
 * PORT: 5000
 */

const express = require('express');
const path = require('path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const cookieParser = require('cookie-parser');
const Database = require('better-sqlite3');

const app = express();
const PORT = 5000;
const JWT_SECRET = 'ums_secret_key_2025';
const DB_PATH = path.join(__dirname, '..', 'ums.db');

// ─── Middleware ────────────────────────────────────────────────────────────────
app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, '..', 'public')));

// ─── Database Setup ────────────────────────────────────────────────────────────
const db = new Database(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT DEFAULT 'student',
    department TEXT DEFAULT 'Computer Science',
    student_id TEXT,
    avatar_initials TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL,
    title TEXT NOT NULL,
    instructor TEXT NOT NULL,
    credits INTEGER DEFAULT 3,
    schedule TEXT,
    room TEXT,
    enrolled INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS enrollments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    course_id INTEGER,
    grade TEXT DEFAULT 'In Progress',
    attendance INTEGER DEFAULT 0,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(course_id) REFERENCES courses(id)
  );

  CREATE TABLE IF NOT EXISTS fee_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    semester TEXT,
    amount REAL,
    paid REAL DEFAULT 0,
    due_date TEXT,
    status TEXT DEFAULT 'pending',
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER,
    receiver_id INTEGER,
    content TEXT NOT NULL,
    is_read INTEGER DEFAULT 0,
    sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(sender_id) REFERENCES users(id),
    FOREIGN KEY(receiver_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    author TEXT DEFAULT 'Administration',
    priority TEXT DEFAULT 'normal',
    posted_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Seed data if empty
const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
if (userCount === 0) {
  const hash = bcrypt.hashSync('password123', 10);

  // Seed users
  const insertUser = db.prepare(`INSERT INTO users (name, email, password, role, department, student_id, avatar_initials) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  insertUser.run('Alex Carter', 'alex@ums.edu', hash, 'student', 'Computer Science', 'CS-2024-001', 'AC');
  insertUser.run('Dr. Sarah Malik', 'sarah@ums.edu', hash, 'faculty', 'Computer Science', null, 'SM');
  insertUser.run('Admin Office', 'admin@ums.edu', hash, 'admin', 'Administration', null, 'AO');
  insertUser.run('Jordan Lee', 'jordan@ums.edu', hash, 'student', 'Software Engineering', 'SE-2024-047', 'JL');

  // Seed courses
  const insertCourse = db.prepare(`INSERT INTO courses (code, title, instructor, credits, schedule, room) VALUES (?, ?, ?, ?, ?, ?)`);
  insertCourse.run('CS-301', 'Data Structures & Algorithms', 'Dr. Sarah Malik', 3, 'Mon/Wed 10:00 AM', 'Lab-B4');
  insertCourse.run('CS-401', 'Operating Systems', 'Dr. James Osei', 3, 'Tue/Thu 01:00 PM', 'Room-204');
  insertCourse.run('CS-315', 'Database Management', 'Prof. Ana Torres', 3, 'Mon/Fri 03:00 PM', 'Lab-C2');
  insertCourse.run('SE-210', 'Software Engineering Principles', 'Dr. Sarah Malik', 2, 'Wed/Fri 11:00 AM', 'Room-101');

  // Seed enrollments for Alex (user id=1)
  const insertEnroll = db.prepare(`INSERT INTO enrollments (user_id, course_id, grade, attendance) VALUES (?, ?, ?, ?)`);
  insertEnroll.run(1, 1, 'A', 92);
  insertEnroll.run(1, 2, 'B+', 85);
  insertEnroll.run(1, 3, 'A-', 89);
  insertEnroll.run(1, 4, 'B', 78);

  // Seed fees
  const insertFee = db.prepare(`INSERT INTO fee_records (user_id, semester, amount, paid, due_date, status) VALUES (?, ?, ?, ?, ?, ?)`);
  insertFee.run(1, 'Spring 2025', 45000, 45000, '2025-01-31', 'paid');
  insertFee.run(1, 'Fall 2025', 45000, 20000, '2025-08-31', 'partial');

  // Seed announcements
  const insertAnn = db.prepare(`INSERT INTO announcements (title, body, author, priority) VALUES (?, ?, ?, ?)`);
  insertAnn.run('Mid-Term Exam Schedule Released', 'Mid-term examinations are scheduled for the third week of October. Please check the academic portal for your personalized timetable.', 'Examination Cell', 'high');
  insertAnn.run('Library Extended Hours', 'The university library will remain open until midnight from October 1st through the exam period.', 'Library Services', 'normal');
  insertAnn.run('Campus Wi-Fi Maintenance', 'Scheduled maintenance on Sunday 2–6 AM. Internet services will be intermittently unavailable.', 'IT Department', 'low');

  // Seed messages
  const insertMsg = db.prepare(`INSERT INTO messages (sender_id, receiver_id, content, sent_at) VALUES (?, ?, ?, ?)`);
  insertMsg.run(2, 1, 'Hi Alex, your assignment submission for DSA has been graded. Please review the feedback on the portal.', '2025-09-28 09:15:00');
  insertMsg.run(1, 2, 'Thank you, Dr. Malik! I will review it today.', '2025-09-28 10:02:00');
  insertMsg.run(3, 1, 'Reminder: Fee payment deadline is approaching. Please clear your outstanding balance.', '2025-09-27 14:00:00');
}

// ─── Auth Middleware ───────────────────────────────────────────────────────────
function authRequired(req, res, next) {
  const token = req.cookies.token || req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// ─── Auth Routes ───────────────────────────────────────────────────────────────
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 3600 * 1000 });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, department: user.department, student_id: user.student_id, avatar_initials: user.avatar_initials } });
});

app.post('/api/auth/register', (req, res) => {
  const { name, email, password, department } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'All fields are required' });
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return res.status(409).json({ error: 'Email already registered' });
  const hash = bcrypt.hashSync(password, 10);
  const initials = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  const studentId = `CS-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 999) + 100)}`;
  db.prepare(`INSERT INTO users (name, email, password, role, department, student_id, avatar_initials) VALUES (?, ?, ?, 'student', ?, ?, ?)`).run(name, email, hash, department || 'Computer Science', studentId, initials);
  res.json({ success: true, message: 'Registration successful' });
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ success: true });
});

// ─── Dashboard ─────────────────────────────────────────────────────────────────
app.get('/api/dashboard', authRequired, (req, res) => {
  const user = db.prepare('SELECT id, name, email, role, department, student_id, avatar_initials FROM users WHERE id = ?').get(req.user.id);
  const enrollments = db.prepare(`
    SELECT e.*, c.code, c.title, c.instructor, c.schedule, c.room
    FROM enrollments e JOIN courses c ON e.course_id = c.id
    WHERE e.user_id = ?
  `).all(req.user.id);
  const fees = db.prepare('SELECT * FROM fee_records WHERE user_id = ?').all(req.user.id);
  const unreadMessages = db.prepare('SELECT COUNT(*) as c FROM messages WHERE receiver_id = ? AND is_read = 0').get(req.user.id).c;
  const announcements = db.prepare('SELECT * FROM announcements ORDER BY posted_at DESC LIMIT 5').all();

  // Compute GPA (simple map)
  const gradePoints = { 'A': 4.0, 'A-': 3.7, 'B+': 3.3, 'B': 3.0, 'B-': 2.7, 'C+': 2.3, 'C': 2.0, 'In Progress': null };
  const gradedCourses = enrollments.filter(e => gradePoints[e.grade] !== null && gradePoints[e.grade] !== undefined);
  const gpa = gradedCourses.length > 0
    ? (gradedCourses.reduce((s, e) => s + (gradePoints[e.grade] || 0), 0) / gradedCourses.length).toFixed(2)
    : 'N/A';

  const avgAttendance = enrollments.length > 0
    ? Math.round(enrollments.reduce((s, e) => s + e.attendance, 0) / enrollments.length)
    : 0;

  res.json({ user, enrollments, fees, unreadMessages, announcements, stats: { gpa, avgAttendance, totalCourses: enrollments.length } });
});

// ─── Courses ───────────────────────────────────────────────────────────────────
app.get('/api/courses', authRequired, (req, res) => {
  const courses = db.prepare('SELECT * FROM courses').all();
  res.json(courses);
});

// ─── Fees ──────────────────────────────────────────────────────────────────────
app.get('/api/fees', authRequired, (req, res) => {
  const fees = db.prepare('SELECT * FROM fee_records WHERE user_id = ?').all(req.user.id);
  res.json(fees);
});

app.post('/api/fees/pay', authRequired, (req, res) => {
  const { fee_id, amount } = req.body;
  const fee = db.prepare('SELECT * FROM fee_records WHERE id = ? AND user_id = ?').get(fee_id, req.user.id);
  if (!fee) return res.status(404).json({ error: 'Fee record not found' });
  const newPaid = Math.min(fee.paid + amount, fee.amount);
  const newStatus = newPaid >= fee.amount ? 'paid' : 'partial';
  db.prepare('UPDATE fee_records SET paid = ?, status = ? WHERE id = ?').run(newPaid, newStatus, fee_id);
  res.json({ success: true, receipt: { fee_id, amount_paid: amount, total_paid: newPaid, status: newStatus, timestamp: new Date().toISOString() } });
});

// ─── Messages ──────────────────────────────────────────────────────────────────
app.get('/api/messages/contacts', authRequired, (req, res) => {
  // Get unique contacts this user has chatted with
  const contacts = db.prepare(`
    SELECT DISTINCT u.id, u.name, u.role, u.avatar_initials,
      (SELECT content FROM messages WHERE ((sender_id = u.id AND receiver_id = ?) OR (sender_id = ? AND receiver_id = u.id)) ORDER BY sent_at DESC LIMIT 1) as last_message,
      (SELECT COUNT(*) FROM messages WHERE sender_id = u.id AND receiver_id = ? AND is_read = 0) as unread
    FROM users u
    WHERE u.id != ?
    AND (u.role = 'faculty' OR u.role = 'admin')
  `).all(req.user.id, req.user.id, req.user.id, req.user.id);
  res.json(contacts);
});

app.get('/api/messages/:contactId', authRequired, (req, res) => {
  const { contactId } = req.params;
  db.prepare('UPDATE messages SET is_read = 1 WHERE sender_id = ? AND receiver_id = ?').run(contactId, req.user.id);
  const messages = db.prepare(`
    SELECT m.*, u.name as sender_name, u.avatar_initials
    FROM messages m JOIN users u ON m.sender_id = u.id
    WHERE (m.sender_id = ? AND m.receiver_id = ?) OR (m.sender_id = ? AND m.receiver_id = ?)
    ORDER BY m.sent_at ASC
  `).all(req.user.id, contactId, contactId, req.user.id);
  res.json(messages);
});

app.post('/api/messages/send', authRequired, (req, res) => {
  const { receiver_id, content } = req.body;
  if (!content?.trim()) return res.status(400).json({ error: 'Message cannot be empty' });
  const receiver = db.prepare('SELECT id, role FROM users WHERE id = ?').get(receiver_id);
  if (!receiver || (receiver.role !== 'faculty' && receiver.role !== 'admin')) {
    return res.status(403).json({ error: 'Can only message faculty or admin' });
  }
  const result = db.prepare('INSERT INTO messages (sender_id, receiver_id, content) VALUES (?, ?, ?)').run(req.user.id, receiver_id, content.trim());
  res.json({ success: true, message_id: result.lastInsertRowid });
});

// ─── Announcements ─────────────────────────────────────────────────────────────
app.get('/api/announcements', authRequired, (req, res) => {
  const ann = db.prepare('SELECT * FROM announcements ORDER BY posted_at DESC').all();
  res.json(ann);
});

// ─── Catch-all → index.html ────────────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n  ╔══════════════════════════════════════╗`);
  console.log(`  ║   UMS System  — Running on :${PORT}    ║`);
  console.log(`  ╚══════════════════════════════════════╝\n`);
  console.log(`  → http://localhost:${PORT}\n`);
  console.log(`  Test credentials:`);
  console.log(`    Student : alex@ums.edu / password123`);
  console.log(`    Faculty : sarah@ums.edu / password123\n`);
});
