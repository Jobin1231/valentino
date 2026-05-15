const express = require('express');
const router = express.Router();
const { getDb } = require('../database');

// GET /api/services - list active services
router.get('/services', (req, res) => {
  try {
    const db = getDb();
    const { category } = req.query;
    let query = 'SELECT * FROM services WHERE is_active = 1';
    const params = [];
    if (category && category !== 'All') {
      query += ' AND category = ?';
      params.push(category);
    }
    query += ' ORDER BY category, name';
    const services = db.prepare(query).all(...params);
    res.json(services);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/testimonials - list visible testimonials
router.get('/testimonials', (req, res) => {
  try {
    const db = getDb();
    const testimonials = db.prepare('SELECT * FROM testimonials WHERE is_visible = 1 ORDER BY created_at DESC').all();
    res.json(testimonials);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/gallery - list gallery images
router.get('/gallery', (req, res) => {
  try {
    const db = getDb();
    const { category } = req.query;
    let query = 'SELECT * FROM gallery';
    const params = [];
    if (category && category !== 'All') {
      query += ' WHERE category = ?';
      params.push(category);
    }
    query += ' ORDER BY uploaded_at DESC';
    const images = db.prepare(query).all(...params);
    res.json(images);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/settings - get public settings
router.get('/settings', (req, res) => {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT key, value FROM settings').all();
    const settings = {};
    rows.forEach(r => { settings[r.key] = r.value; });
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/appointments - submit new booking
router.post('/appointments', (req, res) => {
  try {
    const db = getDb();
    const { customer_name, phone, email, service_id, appointment_date, time_slot, notes } = req.body;

    if (!customer_name || !phone || !service_id || !appointment_date || !time_slot) {
      return res.status(400).json({ error: 'Please fill all required fields.' });
    }

    if (!/^\d{10}$/.test(phone.replace(/\D/g, '').slice(-10))) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit phone number.' });
    }

    const service = db.prepare('SELECT id FROM services WHERE id = ? AND is_active = 1').get(service_id);
    if (!service) {
      return res.status(400).json({ error: 'Selected service is not available.' });
    }

    const conflict = db.prepare(
      "SELECT id FROM appointments WHERE appointment_date = ? AND time_slot = ? AND status NOT IN ('Cancelled')"
    ).get(appointment_date, time_slot);
    if (conflict) {
      return res.status(409).json({ error: 'This time slot is already booked. Please choose another time.' });
    }

    const result = db.prepare(`
      INSERT INTO appointments (customer_name, phone, email, service_id, appointment_date, time_slot, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'Pending')
    `).run(customer_name, phone, email || null, service_id, appointment_date, time_slot, notes || null);

    res.status(201).json({ 
      success: true, 
      message: 'Appointment booked successfully! We will confirm shortly.',
      id: result.lastInsertRowid 
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/slots - get available time slots
router.get('/slots', (req, res) => {
  try {
    const db = getDb();
    const { date } = req.query;

    if (!date) {
      return res.status(400).json({ error: 'Date is required.' });
    }

    const allSlots = [
      '09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM',
      '01:00 PM', '02:00 PM', '03:00 PM', '04:00 PM',
      '05:00 PM', '06:00 PM', '07:00 PM'
    ];

    const bookedSlots = db.prepare(
      "SELECT time_slot FROM appointments WHERE appointment_date = ? AND status NOT IN ('Cancelled')"
    ).all(date).map(r => r.time_slot);

    const available = allSlots.map(slot => ({
      slot,
      available: !bookedSlots.includes(slot)
    }));

    res.json(available);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
