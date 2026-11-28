// ===== ПРОВЕРКА АВТОРИЗАЦИИ =====
if (sessionStorage.getItem('gs_admin') !== '1') {
  window.location.href = 'login.html';
}

// ===== ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК =====
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    const panel = document.getElementById('tab-' + btn.dataset.tab);
    if (panel) panel.classList.add('active');
    if (btn.dataset.tab === 'schedule') loadSlots();
    if (btn.dataset.tab === 'students') loadStudents();
    if (btn.dataset.tab === 'settings') loadSettings();
  });
});

// ===== ЗАГРУЗКА ВСЕХ ДАННЫХ =====
async function loadData() {
  await Promise.all([loadSettings(), loadSlots(), loadStudents(), loadApps()]);
}

// Порядок дней недели
const DAY_ORDER = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

function sortSlots(slots) {
  if (!slots) return [];
  return slots.sort((a, b) => {
    const aIdx = DAY_ORDER.indexOf(a.day);
    const bIdx = DAY_ORDER.indexOf(b.day);
    if (aIdx !== bIdx) return aIdx - bIdx;
    return (a.time_text || '').localeCompare(b.time_text || '');
  });
}

async function loadSlots() {
  const { data, error } = await window.supabase.from('time_slots').select('*').order('id');
  window._slots = sortSlots(data || []);
  renderSchedule();
}

function renderSchedule() {
  const tbody = document.getElementById('scheduleBody');
  const badge = document.getElementById('newAppsBadge');
  tbody.innerHTML = '';
  if (!window._slots || window._slots.length === 0) {
    if (badge) badge.textContent = 0;
    return;
  }
  let currentDay = null;
  (window._slots || []).forEach(slot => {
    const dayChanged = currentDay !== slot.day;
    if (dayChanged) {
      const separatorTr = document.createElement('tr');
      separatorTr.style.borderTop = '2px solid #D5C5B3';
      separatorTr.style.margin = '8px 0';
      separatorTr.style.background = 'var(--card)';
      tbody.appendChild(separatorTr);
    }
    currentDay = slot.day;
    const tr = document.createElement('tr');
    tr.setAttribute('data-slot-id', slot.id);
    tr.innerHTML = `
      <td>${slot.day}</td>
      <td><input type="text" class="slot-time" value="${slot.time_text || ''}"></td>
      <td><select class="slot-status">
        <option value="free" ${slot.status === 'free' ? 'selected' : ''}>Свободно для пробного</option>
        <option value="trial_request" ${slot.status === 'trial_request' ? 'selected' : ''}>Пробное (заявка)</option>
        <option value="permanent_student" ${slot.status === 'permanent_student' ? 'selected' : ''}>Постоянный ученик</option>
        <option value="transfer" ${slot.status === 'transfer' ? 'selected' : ''}>Перенос</option>
      </select></td>
      <td><input type="text" class="slot-student" placeholder="Имя ученика" value="${slot.student_id || ''}"></td>
      <td><input type="checkbox" class="slot-hidden" ${slot.hidden ? 'checked' : ''}></td>
      <td>
        <button class="btn btn-small btn-save-slot" onclick="saveSlot(${slot.id})">Сохранить</button>
        <button class="btn btn-small btn-danger btn-delete-slot" onclick="deleteSlot(${slot.id})">Удалить</button>
      </td>`;
    tbody.appendChild(tr);
  });
  if (badge) badge.textContent = (window._apps && window._apps.filter(a => a.status === 'new').length) || 0;
}

async function saveSlot(slotId) {
  const row = document.querySelector(`tr[data-slot-id="${slotId}"]`);
  if (!row) return;
  const day = row.querySelector('td:first-child').textContent.trim();
  const timeText = row.querySelector('.slot-time').value;
  const status = row.querySelector('.slot-status').value;
  const studentIdRaw = row.querySelector('.slot-student').value.trim();
  const hidden = row.querySelector('.slot-hidden').checked ? 1 : 0;
  const stId = studentIdRaw ? parseInt(studentIdRaw) : null;
  try {
    if (slotId) {
      await window.supabase.from('time_slots').update({ day, time_text: timeText, status, student_id: stId, hidden }).eq('id', slotId);
    }
    loadSlots();
  } catch (e) { alert('Ошибка сохранения слота'); }
}

async function deleteSlot(slotId) {
  if (!confirm('Удалить этот слот?')) return;
  try {
    await window.supabase.from('time_slots').delete().eq('id', slotId);
    loadSlots();
  } catch (e) { alert('Ошибка удаления слота'); }
}

async function addNewSlot() {
  const day = document.getElementById('newSlotDay').value;
  const timeText = document.getElementById('newSlotTime').value;
  const status = document.getElementById('newSlotStatus').value;
  if (!timeText) return alert('Введите время');
  try {
    await window.supabase.from('time_slots').insert({ day, time_text: timeText, status, student_id: null, hidden: 0 });
    document.getElementById('newSlotTime').value = '';
    loadSlots();
  } catch (e) { alert('Ошибка добавления слота'); }
}

// ===== НОВЫЕ ЗАЯВКИ =====
async function loadApps() {
  const { data, error } = await window.supabase.from('applications').select('*, time_slots(day, time_text)').eq('status', 'new').order('created_at', { ascending: false });
  window._apps = data || [];
  renderApps();
}

function renderApps() {
  const tbody = document.getElementById('appsBody');
  const empty = document.getElementById('appsEmpty');
  const badge = document.getElementById('newAppsCount');
  const badge2 = document.getElementById('newAppsBadge');
  const count = window._apps.length;
  if (badge) badge.textContent = count;
  if (badge2) badge2.textContent = count;
  tbody.innerHTML = '';
  if (count === 0) { if (empty) empty.style.display = 'block'; return; }
  if (empty) empty.style.display = 'none';
  window._apps.forEach(app => {
    const tr = document.createElement('tr');
    tr.setAttribute('data-app-id', app.id);
    const dayTime = (app.time_slots && app.time_slots.day ? app.time_slots.day + ' ' : '') + (app.time_slots && app.time_slots.time_text ? app.time_slots.time_text : '');
    tr.innerHTML = `
      <td>${app.name}</td>
      <td>${app.phone || ''}</td>
      <td>${app.messenger_link || '-'}</td>
      <td>${dayTime || '-'}</td>
      <td><span style="color:#9e472a; font-weight:700;">Новая</span></td>
      <td>
        <button class="btn btn-small btn-confirm-app" data-app-id="${app.id}">Подтвердить</button>
        <button class="btn btn-small btn-danger btn-delete-app" data-app-id="${app.id}">Удалить</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

document.body.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-app-id]');
  if (!btn) return;
  const appId = parseInt(btn.dataset.appId);
  if (btn.classList.contains('btn-confirm-app')) confirmApp(appId);
  else if (btn.classList.contains('btn-delete-app')) deleteApp(appId);
});

async function confirmApp(appId) {
  if (!confirm('Подтвердить заявку и добавить ученика в картотеку?')) return;
  try {
    const { data: app, error } = await window.supabase.from('applications').select('*, time_slots(day, time_text)').eq('id', appId).single();
    if (error || !app) throw new Error('Заявка не найдена');
    const day = (app.time_slots && app.time_slots.day) || '';
    const timeText = (app.time_slots && app.time_slots.time_text) || '';
    const role = app.role || 'student';
    const parent_pays = role === 'parent' ? 1 : 0;
    const contact = ((app.phone || '') + ' ' + (app.messenger_link || '')).trim();
    const notes = 'Пробный урок: ' + day + ' ' + timeText;
    await window.supabase.from('students').insert({
      name: app.name, age: app.age ? parseInt(app.age) : null, parent_pays, price: 600,
      contact_max: contact, contact_telegram: '', notes
    });
    await window.supabase.from('time_slots').update({ status: 'permanent_student' }).eq('id', app.slot_id);
    await window.supabase.from('applications').delete().eq('id', appId);
    loadApps();
    loadSlots();
    loadStudents();
  } catch (e) { console.error(e); alert('Ошибка подтверждения заявки'); }
}

async function deleteApp(appId) {
  if (!confirm('Удалить эту заявку?')) return;
  try {
    await window.supabase.from('applications').delete().eq('id', appId);
    loadApps();
  } catch (e) { alert('Ошибка удаления заявки'); }
}

async function clearAllApps() {
  if (!confirm('Очистить все новые заявки?')) return;
  try {
    await window.supabase.from('applications').delete().eq('status', 'new');
    loadApps();
  } catch (e) { alert('Ошибка очистки'); }
}

// ===== УЧЕНИКИ =====
async function loadStudents() {
  const { data, error } = await window.supabase.from('students').select('*').order('id');
  window._students = data || [];
  renderStudents();
}

function renderStudents() {
  const tbody = document.getElementById('studentsBody');
  tbody.innerHTML = '';
  (window._students || []).forEach(s => {
    const tr = document.createElement('tr');
    tr.setAttribute('data-student-id', s.id);
    tr.innerHTML = `
      <td>${s.name}</td>
      <td>${s.age || '-'}</td>
      <td>${s.parent_pays ? 'Родитель' : 'Сам'}</td>
      <td>${s.price || 600} ₽</td>
      <td style="max-width: 240px; word-break: break-all;">${s.contact_max || s.contact_telegram || '-'}</td>
      <td>${s.notes || '-'}</td>
      <td>
        <button class="btn btn-small" onclick="editStudent(${s.id})">Редактировать</button>
        <button class="btn btn-small btn-danger" onclick="deleteStudent(${s.id})">Удалить</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

function openStudentModal() {
  document.getElementById('studentModal').style.display = 'flex';
  document.getElementById('studentModalTitle').textContent = 'Новый ученик';
  document.getElementById('studentForm').reset();
  document.getElementById('studentId').value = '';
  document.getElementById('stuParent').value = '0';
  document.getElementById('stuPrice').value = '600';
}

function closeStudentModal() {
  document.getElementById('studentModal').style.display = 'none';
}

async function editStudent(id) {
  const s = (window._students || []).find(x => x.id === id);
  if (!s) return;
  document.getElementById('studentModal').style.display = 'flex';
  document.getElementById('studentModalTitle').textContent = 'Редактировать ученика';
  document.getElementById('studentId').value = s.id;
  document.getElementById('stuName').value = s.name;
  document.getElementById('stuAge').value = s.age || '';
  document.getElementById('stuParent').value = s.parent_pays ? '1' : '0';
  document.getElementById('stuPrice').value = s.price || 600;
  document.getElementById('stuContact').value = s.contact_max || s.contact_telegram || '';
  document.getElementById('stuNotes').value = s.notes || '';
}

const studentForm = document.getElementById('studentForm');
if (studentForm) {
  studentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('studentId').value;
    const payload = {
      name: document.getElementById('stuName').value,
      age: document.getElementById('stuAge').value ? parseInt(document.getElementById('stuAge').value) : null,
      parent_pays: document.getElementById('stuParent').value === '1' ? 1 : 0,
      price: document.getElementById('stuPrice').value ? parseInt(document.getElementById('stuPrice').value) : 600,
      contact_max: document.getElementById('stuContact').value,
      contact_telegram: '',
      notes: document.getElementById('stuNotes').value
    };
    try {
      if (id) {
        await window.supabase.from('students').update(payload).eq('id', parseInt(id));
      } else {
        await window.supabase.from('students').insert(payload);
      }
      closeStudentModal();
      loadStudents();
    } catch (err) { alert('Ошибка сохранения ученика'); }
  });
}

async function deleteStudent(id) {
  if (!confirm('Удалить ученика?')) return;
  try {
    await window.supabase.from('students').delete().eq('id', id);
    loadStudents();
  } catch (e) { alert('Ошибка удаления ученика'); }
}

// ===== НАСТРОЙКИ =====
async function loadSettings() {
  try {
    const { data, error } = await window.supabase.from('site_settings').select('*').eq('id', 1).single();
    if (error || !data) throw error;
    window._settings = data;
    const f = document.getElementById('settingsForm');
    if (!f) return;
    f.phone.value = data.phone || '';
    f.max_link.value = data.max_link || '';
    f.vk_link.value = data.vk_link || '';
    f.telegram_link.value = data.telegram_link || '';
    f.webhook_url.value = data.webhook_url || '';
    f.main_photo_url.value = data.main_photo_url || '';
    f.title.value = data.title || '';
    f.card1_text.value = data.card1_text || '';
    f.card2_text.value = data.card2_text || '';
    f.card3_text.value = data.card3_text || '';
    f.password.value = data.password || '';
    f.main_photo_format.value = data.main_photo_format || 'rect';
    renderServices(data.services || []);
    loadGallery();
  } catch (e) { console.error(e); }
}

function cleanLink(v) {
  if (!v) return '';
  const m = v.match(/https?:\/\/[^\s]+/);
  return m ? m[0] : '';
}

function showSettingsMsg(text, ok) {
  const el = document.getElementById('settingsMessage');
  if (!el) return;
  el.textContent = text;
  el.style.color = ok ? '#1d4a30' : '#721c24';
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3000);
}

function renderServices(services) {
  const container = document.getElementById('servicesList');
  if (!container) return;
  container.innerHTML = '';
  (services || []).forEach((svc, i) => {
    const row = document.createElement('div');
    row.className = 'service-row';
    row.innerHTML = `<input type="text" class="svc-title" placeholder="Название услуги" value="${escapeHtml(svc.title || '')}">
      <input type="text" class="svc-price" placeholder="Цена" value="${escapeHtml(svc.price || '')}">
      <button type="button" class="btn-remove" onclick="removeServiceRow(this)">Удалить</button>`;
    container.appendChild(row);
  });
}

function escapeHtml(text) {
  const d = document.createElement('div');
  d.textContent = text == null ? '' : text;
  return d.innerHTML;
}

function addServiceRow() {
  const container = document.getElementById('servicesList');
  if (!container) return;
  const row = document.createElement('div');
  row.className = 'service-row';
  row.innerHTML = `<input type="text" class="svc-title" placeholder="Название услуги">
    <input type="text" class="svc-price" placeholder="Цена">
    <button type="button" class="btn-remove" onclick="removeServiceRow(this)">Удалить</button>`;
  container.appendChild(row);
}

function removeServiceRow(btn) { btn.closest('.service-row').remove(); }

function collectServicesJson() {
  const rows = document.querySelectorAll('#servicesList .service-row');
  const services = [];
  rows.forEach(row => {
    const title = row.querySelector('.svc-title').value.trim();
    const price = row.querySelector('.svc-price').value.trim();
    if (title || price) services.push({ title, price });
  });
  return JSON.stringify(services);
}

// --- Главное фото: загрузка в Storage ---
const mainPhotoFileEl = document.getElementById('mainPhotoFile');
if (mainPhotoFileEl) {
  mainPhotoFileEl.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const url = await uploadToStorage(file);
    if (!url) return alert('Ошибка загрузки фото');
    const preview = document.getElementById('mainPhotoPreview');
    if (preview) preview.innerHTML = `<img src="${url}" style="max-width:200px;margin-top:8px;border-radius:8px;">`;
    const urlInput = document.querySelector('input[name="main_photo_url"]');
    if (urlInput) urlInput.value = url;
    showSettingsMsg('Главное фото загружено ✓', true);
  });
}

window.galleryCells = [];

async function loadGallery() {
  try {
    const { data, error } = await window.supabase.from('gallery_photos').select('*').order('sort_order', { ascending: true }).order('id', { ascending: true });
    window.galleryCells = (data || []).map((d, i) => ({ id: d.id, photo_url: d.photo_url, format: d.format || 'rect', sort_order: i }));
    while (window.galleryCells.length < 6) window.galleryCells.push(null);
    renderGalleryAdmin();
  } catch (e) { console.error(e); }
}

function renderGalleryAdmin() {
  const container = document.getElementById('galleryAdmin');
  if (!container) return;
  container.innerHTML = '';
  for (let i = 0; i < 6; i++) {
    const cell = window.galleryCells[i] || null;
    const cellDiv = document.createElement('div');
    cellDiv.className = 'gallery-cell';
    const fmt = cell ? cell.format : 'rect';
    const isSquare = fmt === 'square';
    let previewHtml = '';
    if (cell) {
      previewHtml = `<img src="${escapeHtml(cell.photo_url)}" alt="Галерея" class="cell-preview" style="aspect-ratio:${isSquare ? '1' : '4/3'}">`;
    } else {
      previewHtml = `<div class="cell-preview cell-empty" style="aspect-ratio:1; display:flex; align-items:center; justify-content:center; color:var(--text-muted); font-size:0.8rem;">Пусто</div>`;
    }
    cellDiv.innerHTML = `${previewHtml}<div class="cell-tools">
      ${cell ? `<button type="button" class="btn-delete-cell" onclick="deleteGalleryCell(${cell.id}, ${i})">Удалить</button>
        <label class="upload-btn upload-btn-small" style="flex:1;">Заменить <input type="file" accept="image/*" onchange="replaceGalleryFile(${cell.id}, this)"></label>
        <select class="cell-format" onchange="changeGalleryFormat(${cell.id}, this.value)">
          <option value="rect" ${fmt === 'rect' ? 'selected' : ''}>Прямоугольник</option>
          <option value="square" ${fmt === 'square' ? 'selected' : ''}>Квадрат</option>
        </select>` :
        `<label class="upload-btn upload-btn-small" style="flex:1;">Добавить фото <input type="file" accept="image/*" onchange="addGalleryFile(this, ${i})"></label>
        <select class="cell-format" onchange="setAddFormat(${i}, this.value)">
          <option value="rect" ${fmt === 'rect' ? 'selected' : ''}>Прямоугольник</option>
          <option value="square" ${fmt === 'square' ? 'selected' : ''}>Квадрат</option>
        </select>`}
      </div>
      <div class="cell-hint">${cell ? 'Ячейка #' + (i + 1) : 'Свободная ячейка #' + (i + 1)}</div>`;
    container.appendChild(cellDiv);
  }
}

function cellFormatForIndex(i) {
  const sels = document.getElementById('galleryAdmin').querySelectorAll('.cell-format');
  return sels[i] ? sels[i].value : 'rect';
}

function setAddFormat(i, val) {
  if (!window.galleryCells[i]) window.galleryCells[i] = { id: null, photo_url: null, format: val, sort_order: i };
  else window.galleryCells[i].format = val;
}

async function addGalleryFile(input, cellIndex) {
  const file = input.files[0];
  if (!file) return;
  const fmt = cellFormatForIndex(cellIndex);
  const url = await uploadToStorage(file);
  if (!url) return alert('Ошибка загрузки фото');
  try {
    await window.supabase.from('gallery_photos').insert({ photo_url: url, sort_order: cellIndex, format: fmt });
    input.value = '';
    loadGallery();
  } catch (e) { alert('Ошибка сохранения галереи'); }
}

async function replaceGalleryFile(photoId, input) {
  const file = input.files[0];
  if (!file) return;
  const url = await uploadToStorage(file);
  if (!url) return alert('Ошибка загрузки фото');
  const cell = window.galleryCells.find(c => c && c.id === photoId);
  const fmt = cell ? cell.format : 'rect';
  try {
    await window.supabase.from('gallery_photos').update({ photo_url: url, format: fmt }).eq('id', photoId);
    input.value = '';
    loadGallery();
  } catch (e) { alert('Ошибка замены фото'); }
}

async function changeGalleryFormat(photoId, fmt) {
  try {
    await window.supabase.from('gallery_photos').update({ format: fmt }).eq('id', photoId);
    const cell = window.galleryCells.find(c => c && c.id === photoId);
    if (cell) cell.format = fmt;
  } catch (e) { alert('Ошибка сохранения формата'); }
}

async function deleteGalleryCell(photoId, cellIndex) {
  if (!confirm('Удалить фото из ячейки?')) return;
  try {
    const { data } = await window.supabase.from('gallery_photos').select('photo_url').eq('id', photoId).single();
    if (data && data.photo_url) {
      const fileName = data.photo_url.split('/').pop();
      await window.supabase.storage.from('media').remove([fileName]);
    }
    await window.supabase.from('gallery_photos').delete().eq('id', photoId);
    window.galleryCells[cellIndex] = null;
    renderGalleryAdmin();
  } catch (e) { alert('Ошибка удаления фото'); }
}

async function uploadToStorage(file) {
  try {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext || 'jpg'}`;
    const { error } = await window.supabase.storage.from('media').upload(fileName, file, { cacheControl: '3600', upsert: false });
    if (error) throw error;
    return window.supabase.storage.from('media').getPublicUrl(fileName).data.publicUrl;
  } catch (e) { console.error(e); return null; }
}

// ===== СОХРАНЕНИЕ ВСЕХ НАСТРОЕК =====
const settingsForm = document.getElementById('settingsForm');
if (settingsForm) {
  settingsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(settingsForm);
    const services = collectServicesJson();
    fd.set('services', services);
    const updates = {};
    for (const [key, value] of fd.entries()) {
      if (key === 'services') continue;
      if (key === 'main_photo_url' || key === 'max_link' || key === 'vk_link' || key === 'telegram_link' || key === 'webhook_url') {
        updates[key] = cleanLink(value);
      } else {
        updates[key] = value;
      }
    }
    updates['services'] = JSON.parse(services || '[]');
    try {
      await window.supabase.from('site_settings').update(updates).eq('id', 1);
      showSettingsMsg('Настройки сохранены ✓', true);
      setTimeout(() => location.reload(), 1200);
    } catch (err) { showSettingsMsg('Ошибка сохранения настроек', false); }
  });
}

// ===== ГЛАЗИК АДМИН-ПАРОЛЯ =====
const toggleAdminPwd = document.getElementById('toggleAdminPwd');
const adminPwd = document.getElementById('adminPasswordInput');
if (toggleAdminPwd && adminPwd) {
  toggleAdminPwd.addEventListener('click', () => {
    const isPwd = adminPwd.type === 'password';
    adminPwd.type = isPwd ? 'text' : 'password';
    toggleAdminPwd.textContent = isPwd ? '👁️' : '🙈';
  });
}

// ===== СТАРТ =====
loadData();