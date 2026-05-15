let token = localStorage.getItem('adminToken');
const api = (url, opts = {}) => fetch(url, { ...opts, headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}`, ...(opts.headers || {}) } });

// ── LOGIN ──
async function doLogin() {
  const email = document.getElementById('loginEmail').value.trim();
  const pass = document.getElementById('loginPass').value;
  const err = document.getElementById('loginErr');
  err.style.display = 'none';
  try {
    const res = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pass }) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    token = data.token;
    localStorage.setItem('adminToken', token);
    document.getElementById('adminEmail').textContent = data.email;
    document.getElementById('loginPage').style.display = 'none';
    document.getElementById('adminPage').style.display = 'block';
    loadDashboard();
  } catch (e) { err.textContent = e.message; err.style.display = 'block'; }
}

function logout() { localStorage.removeItem('adminToken'); token = null; location.reload(); }

// Auto-login if token exists
window.addEventListener('DOMContentLoaded', () => {
  if (token) {
    document.getElementById('loginPage').style.display = 'none';
    document.getElementById('adminPage').style.display = 'block';
    loadDashboard();
  }
  document.getElementById('loginPass').addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });
});

// ── TABS ──
function showTab(name) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`tab-${name}`).classList.add('active');
  event.currentTarget.classList.add('active');
  document.getElementById('pageTitle').textContent = name.charAt(0).toUpperCase() + name.slice(1);
  const loaders = { dashboard: loadDashboard, appointments: loadAppointments, services: loadServices, gallery: loadGallery, testimonials: loadTestimonials, settings: loadSettings };
  loaders[name]?.();
}

function showMsg(id, text, type = 'success') {
  const el = document.getElementById(id);
  el.textContent = text; el.className = `msg ${type}`; el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 4000);
}

function statusBadge(s) {
  const cls = { Pending: 'badge-pending', Confirmed: 'badge-confirmed', Completed: 'badge-completed', Cancelled: 'badge-cancelled' };
  return `<span class="badge ${cls[s] || ''}">${s}</span>`;
}

function fmtDate(d) { return d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : ''; }
function fmtINR(n) { return '₹' + Number(n).toLocaleString('en-IN'); }

// ── DASHBOARD ──
async function loadDashboard() {
  try {
    const res = await api('/api/admin/dashboard/stats');
    if (res.status === 401) { logout(); return; }
    const data = await res.json();
    document.getElementById('statToday').textContent = data.stats.today;
    document.getElementById('statWeek').textContent = data.stats.week;
    document.getElementById('statMonth').textContent = data.stats.month;
    document.getElementById('statRevenue').textContent = fmtINR(data.stats.revenue);
    document.getElementById('upcomingBody').innerHTML = data.upcoming.map(a => `
      <tr><td>${a.customer_name}</td><td>${a.service_name || '—'}</td><td>${fmtDate(a.appointment_date)}</td><td>${a.time_slot}</td><td>${statusBadge(a.status)}</td></tr>
    `).join('') || '<tr><td colspan="5" style="text-align:center;color:#aaa;padding:1rem">No upcoming appointments</td></tr>';
    document.getElementById('recentBody').innerHTML = data.recent.map(a => `
      <tr><td>${a.customer_name}</td><td>${a.service_name || '—'}</td><td>${fmtDate(a.appointment_date)}</td><td>${statusBadge(a.status)}</td></tr>
    `).join('') || '<tr><td colspan="4" style="text-align:center;color:#aaa;padding:1rem">No data</td></tr>';
  } catch (e) { console.error(e); }
}

// ── APPOINTMENTS ──
async function loadAppointments() {
  const date = document.getElementById('filterDate')?.value || '';
  const status = document.getElementById('filterStatus')?.value || '';
  let url = '/api/admin/appointments?';
  if (date) url += `date=${date}&`;
  if (status) url += `status=${status}`;
  try {
    const res = await api(url);
    const appts = await res.json();
    document.getElementById('apptBody').innerHTML = appts.map(a => `
      <tr>
        <td><strong>${a.customer_name}</strong>${a.notes ? `<br><small style="color:#aaa">${a.notes}</small>` : ''}</td>
        <td>${a.phone}</td><td>${a.service_name || '—'}</td>
        <td>${fmtDate(a.appointment_date)}</td><td>${a.time_slot}</td>
        <td>${statusBadge(a.status)}</td>
        <td>
          <select onchange="updateApptStatus(${a.id},this.value)" style="font-size:.75rem;padding:.3rem;border-radius:.3rem;border:1px solid #ddd">
            ${['Pending','Confirmed','Completed','Cancelled'].map(s => `<option ${s===a.status?'selected':''}>${s}</option>`).join('')}
          </select>
          <button class="btn-sm btn-danger" style="margin-top:4px;padding:.3rem .7rem;font-size:.7rem" onclick="deleteAppt(${a.id})">Del</button>
        </td>
      </tr>
    `).join('') || '<tr><td colspan="7" style="text-align:center;color:#aaa;padding:1rem">No appointments found</td></tr>';
  } catch (e) { console.error(e); }
}

async function updateApptStatus(id, status) {
  await api(`/api/admin/appointments/${id}`, { method: 'PUT', body: JSON.stringify({ status }) });
}

async function deleteAppt(id) {
  if (!confirm('Delete this appointment?')) return;
  await api(`/api/admin/appointments/${id}`, { method: 'DELETE' });
  loadAppointments();
}

// ── SERVICES ──
async function loadServices() {
  const res = await api('/api/admin/services');
  const svcs = await res.json();
  document.getElementById('svcBody').innerHTML = svcs.map(s => `
    <tr>
      <td><strong>${s.name}</strong><br><small style="color:#aaa">${s.description?.slice(0,60)}...</small></td>
      <td>${s.category}</td><td>${s.duration_mins}m</td>
      <td>${fmtINR(s.price)}</td>
      <td><span class="badge ${s.is_active ? 'badge-completed' : 'badge-cancelled'}">${s.is_active ? 'Active' : 'Inactive'}</span></td>
      <td><button class="btn-sm btn-danger" style="padding:.3rem .7rem;font-size:.7rem" onclick="deleteService(${s.id})">Remove</button></td>
    </tr>
  `).join('');
}

async function addService() {
  const name = document.getElementById('svcName').value.trim();
  const category = document.getElementById('svcCat').value;
  const duration_mins = document.getElementById('svcDur').value;
  const price = document.getElementById('svcPrice').value;
  const description = document.getElementById('svcDesc').value.trim();
  if (!name || !duration_mins || !price) return showMsg('svcMsg', 'Please fill all required fields.', 'error');
  const res = await api('/api/admin/services', { method: 'POST', body: JSON.stringify({ name, category, description, duration_mins: +duration_mins, price: +price, is_active: 1 }) });
  const data = await res.json();
  if (!res.ok) return showMsg('svcMsg', data.error, 'error');
  showMsg('svcMsg', 'Service added successfully!');
  ['svcName','svcDur','svcPrice','svcDesc'].forEach(id => document.getElementById(id).value = '');
  loadServices();
}

async function deleteService(id) {
  if (!confirm('Deactivate this service?')) return;
  await api(`/api/admin/services/${id}`, { method: 'DELETE' });
  loadServices();
}

// ── GALLERY ──
async function loadGallery() {
  const res = await api('/api/admin/gallery');
  const imgs = await res.json();
  document.getElementById('galGrid').innerHTML = imgs.map(img => `
    <div class="gallery-admin-item">
      <img src="/uploads/${img.filename}" alt="${img.category}"/>
      <button class="del-btn" onclick="deleteImage(${img.id})">✕</button>
    </div>
  `).join('') || '<p style="color:#aaa;font-size:.85rem">No images uploaded yet.</p>';
}

async function uploadImage() {
  const file = document.getElementById('galFile').files[0];
  const category = document.getElementById('galCat').value;
  if (!file) return showMsg('galMsg', 'Please select an image file.', 'error');
  const fd = new FormData();
  fd.append('image', file); fd.append('category', category);
  const res = await fetch('/api/admin/gallery', { method: 'POST', headers: { 'Authorization': `Bearer ${token}` }, body: fd });
  const data = await res.json();
  if (!res.ok) return showMsg('galMsg', data.error, 'error');
  showMsg('galMsg', 'Image uploaded!');
  document.getElementById('galFile').value = '';
  loadGallery();
}

async function deleteImage(id) {
  if (!confirm('Delete this image?')) return;
  await api(`/api/admin/gallery/${id}`, { method: 'DELETE' });
  loadGallery();
}

// ── TESTIMONIALS ──
async function loadTestimonials() {
  const res = await api('/api/admin/testimonials');
  const tests = await res.json();
  document.getElementById('testBody').innerHTML = tests.map(t => `
    <tr>
      <td><strong>${t.customer_name}</strong></td>
      <td>${'★'.repeat(t.rating)}</td>
      <td style="max-width:300px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${t.review}</td>
      <td><span class="badge ${t.is_visible ? 'badge-completed' : 'badge-cancelled'}">${t.is_visible ? 'Visible' : 'Hidden'}</span></td>
      <td>
        <button class="btn-sm btn-outline" style="padding:.3rem .6rem;font-size:.7rem" onclick="toggleTestimonial(${t.id},${t.is_visible})">
          ${t.is_visible ? 'Hide' : 'Show'}
        </button>
        <button class="btn-sm btn-danger" style="padding:.3rem .6rem;font-size:.7rem" onclick="deleteTestimonial(${t.id})">Del</button>
      </td>
    </tr>
  `).join('');
}

async function addTestimonial() {
  const customer_name = document.getElementById('testName').value.trim();
  const review = document.getElementById('testReview').value.trim();
  const rating = +document.getElementById('testRating').value;
  if (!customer_name || !review) return showMsg('testMsg', 'Name and review are required.', 'error');
  const res = await api('/api/admin/testimonials', { method: 'POST', body: JSON.stringify({ customer_name, review, rating, is_visible: 1 }) });
  const data = await res.json();
  if (!res.ok) return showMsg('testMsg', data.error, 'error');
  showMsg('testMsg', 'Review added!');
  document.getElementById('testName').value = ''; document.getElementById('testReview').value = '';
  loadTestimonials();
}

async function toggleTestimonial(id, current) {
  await api(`/api/admin/testimonials/${id}`, { method: 'PUT', body: JSON.stringify({ is_visible: current ? 0 : 1 }) });
  loadTestimonials();
}

async function deleteTestimonial(id) {
  if (!confirm('Delete this review?')) return;
  await api(`/api/admin/testimonials/${id}`, { method: 'DELETE' });
  loadTestimonials();
}

// ── SETTINGS ──
async function loadSettings() {
  const res = await api('/api/admin/settings');
  const s = await res.json();
  const map = {
    setParlourName: 'parlour_name', setTagline: 'tagline', setPhone: 'phone', setEmail: 'email',
    setWhatsapp: 'whatsapp', setWorkingDays: 'working_days', setOpenTime: 'open_time', setCloseTime: 'close_time',
    setYears: 'years_experience', setClients: 'happy_clients', setTeam: 'team_size',
    setInsta: 'instagram', setFb: 'facebook', setAddress: 'address', setAbout: 'about_text', setMaps: 'google_maps_url'
  };
  Object.entries(map).forEach(([id, key]) => { const el = document.getElementById(id); if (el) el.value = s[key] || ''; });
}

async function saveSettings() {
  const map = {
    setParlourName: 'parlour_name', setTagline: 'tagline', setPhone: 'phone', setEmail: 'email',
    setWhatsapp: 'whatsapp', setWorkingDays: 'working_days', setOpenTime: 'open_time', setCloseTime: 'close_time',
    setYears: 'years_experience', setClients: 'happy_clients', setTeam: 'team_size',
    setInsta: 'instagram', setFb: 'facebook', setAddress: 'address', setAbout: 'about_text', setMaps: 'google_maps_url'
  };
  const body = {};
  Object.entries(map).forEach(([id, key]) => { const el = document.getElementById(id); if (el) body[key] = el.value; });
  const res = await api('/api/admin/settings', { method: 'PUT', body: JSON.stringify(body) });
  const data = await res.json();
  showMsg('settMsg', res.ok ? 'Settings saved!' : data.error, res.ok ? 'success' : 'error');
}

async function changePassword() {
  const current_password = document.getElementById('pwCurrent').value;
  const new_password = document.getElementById('pwNew').value;
  if (!current_password || !new_password) return showMsg('pwMsg', 'Both fields required.', 'error');
  const res = await api('/api/admin/change-password', { method: 'PUT', body: JSON.stringify({ current_password, new_password }) });
  const data = await res.json();
  showMsg('pwMsg', res.ok ? 'Password updated!' : data.error, res.ok ? 'success' : 'error');
  if (res.ok) { document.getElementById('pwCurrent').value = ''; document.getElementById('pwNew').value = ''; }
}
