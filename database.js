const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'valentino.db');

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
  }
  return db;
}

function initializeDatabase() {
  const database = getDb();

  // Create tables
  database.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT,
      duration_mins INTEGER NOT NULL,
      price REAL NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      service_id INTEGER,
      appointment_date TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      notes TEXT,
      status TEXT DEFAULT 'Pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (service_id) REFERENCES services(id)
    );

    CREATE TABLE IF NOT EXISTS gallery (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      category TEXT,
      uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS testimonials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      review TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      is_visible INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);

  // Seed admin
  const adminExists = database.prepare('SELECT id FROM admins WHERE email = ?').get('admin@valentino.com');
  if (!adminExists) {
    const hash = bcrypt.hashSync('admin123', 10);
    database.prepare('INSERT INTO admins (email, password_hash) VALUES (?, ?)').run('admin@valentino.com', hash);
  }

  // Seed services
  const serviceCount = database.prepare('SELECT COUNT(*) as count FROM services').get();
  if (serviceCount.count === 0) {
    const insertService = database.prepare(`
      INSERT INTO services (name, category, description, duration_mins, price, is_active)
      VALUES (?, ?, ?, ?, ?, 1)
    `);
    const services = [
      // -- Hair --
      ['Hair Cut', 'Hair', 'Precision haircut customised to your face shape and style preference by our expert stylists.', 45, 400],
      ['Hair Style', 'Hair', 'Professional blow-dry, curling, straightening or updo - perfect for any occasion or event.', 45, 600],
      ['Hair Spa', 'Hair', 'Deep-nourishing hair spa with steam therapy to repair damage and restore lustrous shine.', 60, 1200],
      ['Hair Coloring', 'Hair', 'Full color, balayage, highlights or ombre using premium ammonia-free shades for vibrant results.', 120, 2500],
      ['Hair Botox', 'Hair', 'Intensive botox treatment that fills hair fibres, eliminates frizz and restores silky smoothness.', 90, 3500],
      ['Keratin Treatment', 'Hair', 'Long-lasting keratin smoothing treatment for frizz-free, glossy and manageable hair for months.', 120, 4000],
      ['Nanoplastia', 'Hair', 'Organic nano-protein treatment that straightens, conditions and deeply nourishes every strand.', 150, 5000],
      ['Thaninoplasty', 'Hair', 'Advanced tannin-based treatment for natural straightening and extreme shine without harsh chemicals.', 150, 5500],
      ['Dandruff Treatment', 'Hair', 'Targeted scalp treatment using medicated products to eliminate dandruff and soothe irritation.', 60, 1000],
      ['Anti-Lice Treatment', 'Hair', 'Safe and effective anti-lice treatment with professional-grade products for complete removal.', 60, 800],
      // -- Nails --
      ['Manicure', 'Nails', 'Luxurious manicure with nail shaping, cuticle care, scrub, hand massage and polish application.', 45, 500],
      ['Pedicure', 'Nails', 'Relaxing pedicure with foot soak, scrub, nail care, callus removal, massage and polish.', 60, 700],
      // -- Skin --
      ['Skin Whitening', 'Skin', 'Advanced brightening treatment using premium serums and masks to even skin tone and boost radiance.', 60, 1500],
      ['Tan Removing', 'Skin', 'Deep tan removal treatment with exfoliation and de-pigmentation to reveal fresh, glowing skin.', 45, 1000],
      ['Hydrafacial', 'Skin', 'Multi-step hydrafacial that cleanses, exfoliates, extracts and hydrates for instantly glowing skin.', 75, 2500],
      ['Lash Extension', 'Skin', 'Professional semi-permanent lash extensions for fuller, longer lashes - no mascara needed.', 90, 2000],
      // -- Bridal --
      ['Bridal Hair Styling & Makeup', 'Bridal', 'Complete bridal transformation - stunning makeup, elegant hairstyling, and finishing touches for your big day.', 240, 15000],
    ];
    services.forEach(s => insertService.run(...s));
  }

  // Seed testimonials
  const testCount = database.prepare('SELECT COUNT(*) as count FROM testimonials').get();
  if (testCount.count === 0) {
    const insertTest = database.prepare(`
      INSERT INTO testimonials (customer_name, review, rating, is_visible)
      VALUES (?, ?, ?, 1)
    `);
    const testimonials = [
      ['Priya Sharma', 'Absolutely loved my bridal makeover! The team at Valentino is incredibly talented and made me look stunning on my special day. Worth every penny!', 5],
      ['Ananya Krishnan', 'Been coming here for hair treatments for 2 years now. The quality is consistently excellent and the staff always makes me feel pampered and special.', 5],
      ['Deepa Menon', 'The keratin treatment was amazing - exactly what my frizzy hair needed. Clean, hygienic salon with top-notch service. Highly recommended!', 4],
      ['Sneha Patel', 'Got my first gel manicure here and I am obsessed! They lasted over 3 weeks with no chipping. The nail artist is so skilled and creative.', 5],
      ['Lakshmi Iyer', 'Very professional ladies and kids salon. I feel safe and comfortable here. The hydrafacial transformed my skin in just one session. Will definitely be back!', 5],
    ];
    testimonials.forEach(t => insertTest.run(...t));
  }

  // Seed appointments
  const apptCount = database.prepare('SELECT COUNT(*) as count FROM appointments').get();
  if (apptCount.count === 0) {
    const insertAppt = database.prepare(`
      INSERT INTO appointments (customer_name, phone, email, service_id, appointment_date, time_slot, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const today = new Date();
    const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
    const dayAfter = new Date(today); dayAfter.setDate(today.getDate() + 2);
    const fmt = d => d.toISOString().split('T')[0];
    insertAppt.run('Riya Kapoor', '9876543210', 'riya@email.com', 1, fmt(today), '10:00 AM', 'Please use ammonia-free products', 'Confirmed');
    insertAppt.run('Meera Nair', '9812345678', 'meera@email.com', 3, fmt(tomorrow), '11:00 AM', 'Bridal consultation required', 'Pending');
    insertAppt.run('Kavya Reddy', '9988776655', 'kavya@email.com', 5, fmt(dayAfter), '02:00 PM', '', 'Completed');
  }

  // Seed settings
  const settingCount = database.prepare('SELECT COUNT(*) as count FROM settings').get();
  if (settingCount.count === 0) {
    const insertSetting = database.prepare('INSERT INTO settings (key, value) VALUES (?, ?)');
    const defaults = [
      ['parlour_name', 'VALENTINO BEAUTI CLINIC'],
      ['tagline', 'Where Beauty Meets Elegance'],
      ['phone', '+91 98765 43210'],
      ['email', 'hello@valentinobeuticlinic.com'],
      ['address', '42, Rose Garden Complex, MG Road, Bangalore - 560001'],
      ['whatsapp', '919876543210'],
      ['open_time', '09:00'],
      ['close_time', '19:00'],
      ['working_days', 'Monday - Saturday'],
      ['instagram', 'https://instagram.com/valentinobeuticlinic'],
      ['facebook', 'https://facebook.com/valentinobeuticlinic'],
      ['about_text', 'Valentino Beauti Clinic is a premium beauty parlour for ladies and kids, dedicated to making every client feel their most beautiful. With over a decade of expertise, our certified professionals deliver the latest beauty treatments in a safe, hygienic, and luxurious environment.'],
      ['years_experience', '10+'],
      ['happy_clients', '5000+'],
      ['team_size', '15+'],
      ['google_maps_url', ''],
    ];
    defaults.forEach(([k, v]) => insertSetting.run(k, v));
  }

  console.log('Database initialized successfully');
  return database;
}

module.exports = { getDb, initializeDatabase };
