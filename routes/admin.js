const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { getDb } = require('../database');
const { authenticateToken, generateToken } = require('../middleware/auth');

// Multer setup for gallery uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '..', 'uploads');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    if (allowed.test(path.extname(file.originalname).toLowerCase()) && allowed.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// ─── AUTH ───────────────────────────────────────────────────────────────────

router.post('/login', (req, res) => {
  try {
    const db = getDb();
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const admin = db.prepare('SELECT * FROM admins WHERE email = ?').get(email);
    if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const token = generateToken({ id: admin.id, email: admin.email });
    res.json({ token, email: admin.email });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── DASHBOARD ──────────────────────────────────────────────────────────────

router.get('/dashboard/stats', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const today = new Date().toISOString().split('T')[0];
    const weekStart = new Date(); weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    const monthStart = new Date(); monthStart.setDate(1);
    const fmt = d => d.toISOString().split('T')[0];

    const todayCount = db.prepare("SELECT COUNT(*) as c FROM appointments WHERE appointment_date = ? AND status != 'Cancelled'").get(today);
    const weekCount = db.prepare("SELECT COUNT(*) as c FROM appointments WHERE appointment_date >= ? AND status != 'Cancelled'").get(fmt(weekStart));
    const monthCount = db.prepare("SELECT COUNT(*) as c FROM appointments WHERE appointment_date >= ? AND status != 'Cancelled'").get(fmt(monthStart));
    
    const revenue = db.prepare(`
      SELECT COALESCE(SUM(s.price), 0) as total 
      FROM appointments a 
      JOIN services s ON a.service_id = s.id 
      WHERE a.status = 'Completed'
    `).get();

    const upcoming = db.prepare(`
      SELECT a.*, s.name as service_name, s.price
      FROM appointments a
      LEFT JOIN services s ON a.service_id = s.id
      WHERE a.appointment_date >= ? AND a.status IN ('Pending','Confirmed')
      ORDER BY a.appointment_date ASC, a.time_slot ASC
      LIMIT 5
    `).all(today);

    const recent = db.prepare(`
      SELECT a.*, s.name as service_name
      FROM appointments a
      LEFT JOIN services s ON a.service_id = s.id
      ORDER BY a.created_at DESC
      LIMIT 10
    `).all();

    res.json({ stats: { today: todayCount.c, week: weekCount.c, month: monthCount.c, revenue: revenue.total }, upcoming, recent });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── APPOINTMENTS ────────────────────────────────────────────────────────────

router.get('/appointments', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const { date, status, service_id } = req.query;
    let query = `SELECT a.*, s.name as service_name, s.price FROM appointments a LEFT JOIN services s ON a.service_id = s.id WHERE 1=1`;
    const params = [];
    if (date) { query += ' AND a.appointment_date = ?'; params.push(date); }
    if (status) { query += ' AND a.status = ?'; params.push(status); }
    if (service_id) { query += ' AND a.service_id = ?'; params.push(service_id); }
    query += ' ORDER BY a.appointment_date DESC, a.time_slot ASC';
    res.json(db.prepare(query).all(...params));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/appointments/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const { status } = req.body;
    const validStatuses = ['Pending', 'Confirmed', 'Completed', 'Cancelled'];
    if (!validStatuses.includes(status)) return res.status(400).json({ error: 'Invalid status.' });
    db.prepare('UPDATE appointments SET status = ? WHERE id = ?').run(status, req.params.id);
    res.json({ success: true, message: 'Appointment status updated.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/appointments/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM appointments WHERE id = ?').run(req.params.id);
    res.json({ success: true, message: 'Appointment deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── SERVICES ────────────────────────────────────────────────────────────────

router.get('/services', authenticateToken, (req, res) => {
  try {
    res.json(getDb().prepare('SELECT * FROM services ORDER BY category, name').all());
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/services', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const { name, category, description, duration_mins, price, is_active } = req.body;
    if (!name || !category || !duration_mins || !price) return res.status(400).json({ error: 'Name, category, duration and price are required.' });
    const result = db.prepare(`INSERT INTO services (name, category, description, duration_mins, price, is_active) VALUES (?, ?, ?, ?, ?, ?)`).run(name, category, description || '', duration_mins, price, is_active ? 1 : 0);
    res.status(201).json({ success: true, id: result.lastInsertRowid });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/services/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const { name, category, description, duration_mins, price, is_active } = req.body;
    db.prepare(`UPDATE services SET name=?, category=?, description=?, duration_mins=?, price=?, is_active=? WHERE id=?`).run(name, category, description || '', duration_mins, price, is_active ? 1 : 0, req.params.id);
    res.json({ success: true, message: 'Service updated.' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/services/:id', authenticateToken, (req, res) => {
  try {
    getDb().prepare('UPDATE services SET is_active = 0 WHERE id = ?').run(req.params.id);
    res.json({ success: true, message: 'Service deactivated.' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── GALLERY ─────────────────────────────────────────────────────────────────

router.get('/gallery', authenticateToken, (req, res) => {
  try { res.json(getDb().prepare('SELECT * FROM gallery ORDER BY uploaded_at DESC').all()); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/gallery', authenticateToken, upload.single('image'), (req, res) => {
  try {
    const db = getDb();
    if (!req.file) return res.status(400).json({ error: 'No image file uploaded.' });
    const { category } = req.body;
    const result = db.prepare('INSERT INTO gallery (filename, category) VALUES (?, ?)').run(req.file.filename, category || 'General');
    res.status(201).json({ success: true, id: result.lastInsertRowid, filename: req.file.filename });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/gallery/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const image = db.prepare('SELECT filename FROM gallery WHERE id = ?').get(req.params.id);
    if (!image) return res.status(404).json({ error: 'Image not found.' });
    const filePath = path.join(__dirname, '..', 'uploads', image.filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    db.prepare('DELETE FROM gallery WHERE id = ?').run(req.params.id);
    res.json({ success: true, message: 'Image deleted.' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── TESTIMONIALS ────────────────────────────────────────────────────────────

router.get('/testimonials', authenticateToken, (req, res) => {
  try { res.json(getDb().prepare('SELECT * FROM testimonials ORDER BY created_at DESC').all()); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/testimonials', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const { customer_name, review, rating, is_visible } = req.body;
    if (!customer_name || !review || !rating) return res.status(400).json({ error: 'Name, review, and rating are required.' });
    if (rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
    const result = db.prepare(`INSERT INTO testimonials (customer_name, review, rating, is_visible) VALUES (?, ?, ?, ?)`).run(customer_name, review, rating, is_visible ? 1 : 1);
    res.status(201).json({ success: true, id: result.lastInsertRowid });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/testimonials/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const { customer_name, review, rating, is_visible } = req.body;
    db.prepare(`UPDATE testimonials SET customer_name=?, review=?, rating=?, is_visible=? WHERE id=?`).run(customer_name, review, rating, is_visible ? 1 : 0, req.params.id);
    res.json({ success: true, message: 'Testimonial updated.' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/testimonials/:id', authenticateToken, (req, res) => {
  try {
    getDb().prepare('DELETE FROM testimonials WHERE id = ?').run(req.params.id);
    res.json({ success: true, message: 'Testimonial deleted.' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── SETTINGS ────────────────────────────────────────────────────────────────

router.get('/settings', authenticateToken, (req, res) => {
  try {
    const rows = getDb().prepare('SELECT key, value FROM settings').all();
    const settings = {};
    rows.forEach(r => { settings[r.key] = r.value; });
    res.json(settings);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/settings', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const upsert = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
    const updateMany = db.transaction((settings) => {
      Object.entries(settings).forEach(([k, v]) => upsert.run(k, v));
    });
    updateMany(req.body);
    res.json({ success: true, message: 'Settings saved successfully.' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/change-password', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const { current_password, new_password } = req.body;
    if (!current_password || !new_password) return res.status(400).json({ error: 'Both current and new passwords are required.' });
    if (new_password.length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    const admin = db.prepare('SELECT * FROM admins WHERE id = ?').get(req.admin.id);
    if (!bcrypt.compareSync(current_password, admin.password_hash)) return res.status(401).json({ error: 'Current password is incorrect.' });
    const newHash = bcrypt.hashSync(new_password, 10);
    db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(newHash, req.admin.id);
    res.json({ success: true, message: 'Password changed successfully.' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
