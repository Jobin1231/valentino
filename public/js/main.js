let siteSettings = {}, allServices = [], selectedSlot = '';

const SERVICE_IMAGES = {
  'Hair Cut': '/images/services/svc_hair_cut.png',
  'Hair Style': '/images/services/svc_hair_style.png',
  'Hair Spa': '/images/services/svc_hair_spa.png',
  'Hair Coloring': '/images/services/svc_hair_coloring.png',
  'Hair Botox': '/images/services/svc_hair_botox.png',
  'Keratin Treatment': '/images/services/svc_keratin.png',
  'Nanoplastia': '/images/services/svc_nanoplastia.png',
  'Thaninoplasty': '/images/services/svc_thaninoplasty.png',
  'Dandruff Treatment': '/images/services/svc_dandruff.png',
  'Anti-Lice Treatment': '/images/services/svc_antilice.png',
  'Manicure': '/images/services/svc_manicure.png',
  'Pedicure': '/images/services/svc_pedicure.png',
  'Skin Whitening': '/images/services/svc_skin_whitening.png',
  'Tan Removing': '/images/services/svc_tan_removing.png',
  'Hydrafacial': '/images/services/svc_hydrafacial.png',
  'Lash Extension': '/images/services/svc_lash_extension.png',
  'Bridal Hair Styling & Makeup': '/images/services/svc_bridal.png',
};

// -- SPLASH --
function enterSite() {
  document.getElementById('splash').classList.add('hide');
  sessionStorage.setItem('splashSeen', '1');
}
window.addEventListener('DOMContentLoaded', () => {
  if (sessionStorage.getItem('splashSeen')) {
    const s = document.getElementById('splash');
    if (s) { s.style.transition = 'none'; s.classList.add('hide'); }
  } else {
    setTimeout(() => enterSite(), 5000);
  }
});

document.addEventListener('DOMContentLoaded', async () => {
  setupNavbar();
  setupMobileMenu();
  setupScrollReveal();
  await loadSettings();
  await loadServices();
  await loadTestimonials();
  loadGallery();
  setupBookingForm();
  setupLightbox();
  setMinDate();
});

// -- NAVBAR --
function setupNavbar() {
  const navbar = document.getElementById('navbar');
  window.addEventListener('scroll', () => navbar.classList.toggle('scrolled', window.scrollY > 60));
}

function setupMobileMenu() {
  const menu = document.getElementById('mobileMenu');
  document.getElementById('hamburger').addEventListener('click', () => menu.classList.add('open'));
  document.getElementById('closeMenu').addEventListener('click', () => menu.classList.remove('open'));
  document.querySelectorAll('.mobile-link').forEach(l => l.addEventListener('click', () => menu.classList.remove('open')));
}

// -- SCROLL REVEAL --
function setupScrollReveal() {
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); } });
  }, { threshold: 0.08 });
  document.querySelectorAll('.reveal, .reveal-l, .reveal-r').forEach(el => obs.observe(el));
}

// -- API --
async function apiFetch(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('API error');
  return res.json();
}

// -- SETTINGS --
async function loadSettings() {
  try {
    siteSettings = await apiFetch('/api/settings');
    applySettings(siteSettings);
  } catch (e) { console.error('Settings error', e); }
}

function applySettings(s) {
  const set = (id, val) => { const el = document.getElementById(id); if (el && val) el.textContent = val; };
  set('heroTagline', s.tagline);
  set('heroYears', s.years_experience);
  set('heroClients', s.happy_clients);
  set('heroTeam', s.team_size);
  set('aboutText', s.about_text);
  set('statYears', s.years_experience);
  set('statClients', s.happy_clients);
  set('statTeam', s.team_size);
  set('bookingAddress', s.address);
  set('bookingPhone', s.phone);
  set('bookingHours', `${s.open_time || '09:00'} - ${s.close_time || '19:00'}`);
  set('bookingDays', s.working_days);
  set('contactAddress', s.address);
  set('contactPhone', s.phone);
  set('contactEmail', s.email);
  set('contactHours', `${s.working_days || 'Mon-Sat'}, ${s.open_time || '9AM'} - ${s.close_time || '7PM'}`);
  if (s.whatsapp) {
    const link = `https://wa.me/${s.whatsapp}`;
    ['whatsappBtn', 'footerWa'].forEach(id => { const el = document.getElementById(id); if (el) el.href = link; });
  }
  if (s.instagram) { const el = document.getElementById('footerInsta'); if (el) el.href = s.instagram; }
  if (s.facebook) { const el = document.getElementById('footerFb'); if (el) el.href = s.facebook; }
  if (s.google_maps_url) {
    const m = document.getElementById('mapWrap');
    if (m) m.innerHTML = `<iframe src="${s.google_maps_url}" allowfullscreen loading="lazy"></iframe>`;
  }
}

// -- SERVICES --
async function loadServices(category = 'All') {
  const grid = document.getElementById('servicesGrid');
  grid.innerHTML = '<div class="spinner-wrap"><div class="spinner"></div></div>';
  try {
    const url = category === 'All' ? '/api/services' : `/api/services?category=${encodeURIComponent(category)}`;
    allServices = await apiFetch(url);
    renderServices(allServices);
    populateServiceDropdown(allServices);
  } catch (e) {
    grid.innerHTML = '<p style="text-align:center;color:var(--muted);padding:2rem;grid-column:1/-1">Could not load services. Please refresh.</p>';
  }
}

function renderServices(services) {
  const grid = document.getElementById('servicesGrid');
  if (!services.length) {
    grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:var(--muted);padding:2rem">No services in this category.</p>';
    return;
  }
  grid.innerHTML = services.map(s => {
    const img = SERVICE_IMAGES[s.name] || '';
    return `
    <div class="service-card reveal">
      ${img ? `<div class="service-img"><img src="${img}" alt="${s.name}" loading="lazy"/><div class="service-img-overlay"></div></div>` : ''}
      <div class="service-body">
        <div class="service-cat">${s.category}</div>
        <h3>${s.name}</h3>
        <p>${s.description || ''}</p>
        <div class="service-foot">
          <span class="service-duration">${s.duration_mins} mins</span>
          <span class="service-price">Rs.${Number(s.price).toLocaleString('en-IN')}</span>
        </div>
        <button class="service-book-btn" onclick="bookService(${s.id})">Book This Service</button>
      </div>
    </div>`;
  }).join('');
  setTimeout(() => {
    document.querySelectorAll('.service-card.reveal:not(.visible)').forEach(el => el.classList.add('visible'));
  }, 50);
}

function bookService(serviceId) {
  document.getElementById('bService').value = serviceId;
  document.getElementById('booking').scrollIntoView({ behavior: 'smooth' });
}

function populateServiceDropdown(services) {
  const sel = document.getElementById('bService');
  if (!sel) return;
  const current = sel.value;
  sel.innerHTML = '<option value="">Select a service...</option>' +
    services.map(s => `<option value="${s.id}" ${s.id == current ? 'selected' : ''}>${s.name} - Rs.${Number(s.price).toLocaleString('en-IN')}</option>`).join('');
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('serviceTabs')?.addEventListener('click', e => {
    const btn = e.target.closest('.filter-tab');
    if (!btn) return;
    document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    loadServices(btn.dataset.cat);
  });
});

// -- GALLERY --
async function loadGallery() {
  try {
    const images = await apiFetch('/api/gallery');
    if (!images.length) return;
    const container = document.getElementById('galleryGrid');
    container.className = 'gallery-grid';
    container.innerHTML = images.map(img => `
      <div class="gallery-item" onclick="openLightbox('/uploads/${img.filename}')">
        <img src="/uploads/${img.filename}" alt="${img.category || 'Beauty'}" loading="lazy"/>
        <div class="gallery-overlay"><span>${img.category || 'Beauty'}</span></div>
      </div>
    `).join('');
  } catch (e) { console.error('Gallery error', e); }
}

// -- LIGHTBOX --
function setupLightbox() {
  document.getElementById('lightboxClose')?.addEventListener('click', () => document.getElementById('lightbox').classList.remove('open'));
  document.getElementById('lightbox')?.addEventListener('click', e => { if (e.target.id === 'lightbox') e.target.classList.remove('open'); });
  // close on Escape key
  document.addEventListener('keydown', e => { if (e.key === 'Escape') document.getElementById('lightbox').classList.remove('open'); });
}

function openLightbox(src) {
  document.getElementById('lightboxImg').src = src;
  document.getElementById('lightbox').classList.add('open');
}

// -- TESTIMONIALS --
async function loadTestimonials() {
  const track = document.getElementById('testimonialsTrack');
  try {
    const items = await apiFetch('/api/testimonials');
    if (!items.length) { track.innerHTML = '<p style="color:rgba(255,255,255,.5)">No reviews yet.</p>'; return; }
    track.innerHTML = items.map(t => `
      <div class="testimonial-card reveal">
        <div class="stars">${'*'.repeat(t.rating)}</div>
        <blockquote>"${t.review}"</blockquote>
        <div class="reviewer">
          <div class="reviewer-avatar">${t.customer_name.charAt(0)}</div>
          <div>
            <div class="reviewer-name">${t.customer_name}</div>
            <div class="reviewer-date">${formatDate(t.created_at)}</div>
          </div>
        </div>
      </div>
    `).join('');
    setTimeout(() => {
      document.querySelectorAll('.testimonial-card.reveal:not(.visible)').forEach(el => el.classList.add('visible'));
    }, 50);
  } catch (e) { track.innerHTML = '<p style="color:rgba(255,255,255,.5)">Could not load reviews.</p>'; }
}

// -- BOOKING --
function setupBookingForm() {
  document.getElementById('bDate')?.addEventListener('change', loadSlots);
  document.getElementById('bookingForm')?.addEventListener('submit', async e => { e.preventDefault(); await submitBooking(); });
}

function setMinDate() {
  const d = document.getElementById('bDate');
  if (d) { const today = new Date().toISOString().split('T')[0]; d.min = today; d.value = today; loadSlots(); }
}

async function loadSlots() {
  const date = document.getElementById('bDate').value;
  const grid = document.getElementById('slotsGrid');
  selectedSlot = ''; document.getElementById('bSlot').value = '';
  if (!date) { grid.innerHTML = '<p style="color:var(--muted);font-size:.8rem;grid-column:1/-1">Select a date first</p>'; return; }
  grid.innerHTML = '<div class="spinner" style="margin:.5rem auto;grid-column:1/-1"></div>';
  try {
    const slots = await apiFetch(`/api/slots?date=${date}`);
    grid.innerHTML = slots.map(s => `
      <button type="button" class="slot-btn ${s.available ? '' : 'unavailable'}" ${!s.available ? 'disabled' : ''}
        onclick="${s.available ? `selectSlot(this,'${s.slot}')` : ''}" data-slot="${s.slot}">
        ${s.slot}${!s.available ? '<br><small>Booked</small>' : ''}
      </button>
    `).join('');
  } catch (e) { grid.innerHTML = '<p style="color:#f87171;font-size:.8rem;grid-column:1/-1">Could not load slots.</p>'; }
}

function selectSlot(btn, slot) {
  document.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
  selectedSlot = slot;
  document.getElementById('bSlot').value = slot;
}

async function submitBooking() {
  const errEl = document.getElementById('bookingError');
  const submitBtn = document.getElementById('bookingSubmit');
  errEl.style.display = 'none';
  const data = {
    customer_name: document.getElementById('bName').value.trim(),
    phone: document.getElementById('bPhone').value.trim(),
    email: document.getElementById('bEmail').value.trim(),
    service_id: document.getElementById('bService').value,
    appointment_date: document.getElementById('bDate').value,
    time_slot: selectedSlot,
    notes: document.getElementById('bNotes').value.trim()
  };
  if (!data.customer_name || !data.phone || !data.service_id || !data.appointment_date || !data.time_slot) {
    errEl.textContent = 'Please fill all required fields and select a time slot.';
    errEl.style.display = 'block'; return;
  }
  submitBtn.textContent = 'Booking...'; submitBtn.disabled = true;
  try {
    const res = await fetch('/api/appointments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Booking failed');
    document.getElementById('bookingFormWrap').style.display = 'none';
    document.getElementById('successMsg').style.display = 'block';
  } catch (e) {
    errEl.textContent = e.message; errEl.style.display = 'block';
    submitBtn.textContent = 'Confirm Appointment'; submitBtn.disabled = false;
  }
}

function resetBookingForm() {
  document.getElementById('bookingForm').reset();
  document.getElementById('bookingFormWrap').style.display = 'block';
  document.getElementById('successMsg').style.display = 'none';
  document.getElementById('bookingError').style.display = 'none';
  selectedSlot = ''; setMinDate();
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
