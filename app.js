// ── Config ──────────────────────────────────────────────────────────────────
const SUPABASE_URL  = 'https://mezayharkjyvnnhvdlww.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1lemF5aGFya2p5dm5uaHZkbHd3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYwOTE2ODQsImV4cCI6MjA5MTY2NzY4NH0.GlyIlgobMa0lVjEhH59-Zu1mt3f_usAipFNsg0bJSqE';

const MEMBERS  = ['Wolfgang', 'Susanne'];
const COLORS   = { Wolfgang: '#2563eb', Susanne: '#9333ea' };
const INITIALS = { Wolfgang: 'W', Susanne: 'S' };

// ── Supabase ─────────────────────────────────────────────────────────────────
const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_ANON);

// ── State ────────────────────────────────────────────────────────────────────
let currentUser    = localStorage.getItem('bday_user') || null;
let birthdays      = [];
let bdayAcks       = new Set();
let remindSelected = new Set(currentUser ? [currentUser] : []);

// ── DOM refs ─────────────────────────────────────────────────────────────────
const bdayListEl  = document.getElementById('bday-list');
const bdayNameIn  = document.getElementById('bday-name-input');
const bdayDayIn   = document.getElementById('bday-day-input');
const bdayMonthIn = document.getElementById('bday-month-input');
const bdayNotesIn = document.getElementById('bday-notes-input');
const bdayAddBtn  = document.getElementById('bday-add-btn');
const bdayPillsEl = document.getElementById('bday-remind-pills');
const userBadge   = document.getElementById('user-badge');
const userModal   = document.getElementById('user-modal');
const userNameEl  = document.getElementById('user-name-input');
const userSaveBtn = document.getElementById('user-save-btn');
const modalNames  = document.getElementById('modal-names');

// ── Populate day dropdown 1–31 ────────────────────────────────────────────────
for (let d = 1; d <= 31; d++) {
  const opt = document.createElement('option');
  opt.value = String(d).padStart(2, '0');
  opt.textContent = d;
  bdayDayIn.appendChild(opt);
}

// ── Build modal name buttons + remind pills ───────────────────────────────────
MEMBERS.forEach(name => {
  const mb = document.createElement('button');
  mb.className = 'modal-name-btn';
  mb.style.borderColor = COLORS[name];
  mb.innerHTML = `<span class="modal-initial" style="background:${COLORS[name]}">${INITIALS[name]}</span>${name}`;
  mb.addEventListener('click', () => { userNameEl.value = name; userSaveBtn.click(); });
  modalNames.appendChild(mb);

  const pill = document.createElement('button');
  pill.className = 'bday-pill' + (remindSelected.has(name) ? ' on' : '');
  pill.style.background = COLORS[name];
  pill.textContent = name;
  pill.addEventListener('click', () => {
    remindSelected.has(name) ? remindSelected.delete(name) : remindSelected.add(name);
    pill.classList.toggle('on', remindSelected.has(name));
  });
  bdayPillsEl.appendChild(pill);
});

// ── User setup ────────────────────────────────────────────────────────────────
function showUserModal() { userModal.classList.remove('hidden'); }
function saveUser() {
  const val = userNameEl.value.trim();
  if (!val) return;
  currentUser = val;
  localStorage.setItem('bday_user', val);
  userModal.classList.add('hidden');
  userBadge.textContent = val;
  remindSelected = new Set([val]);
  document.querySelectorAll('.bday-pill').forEach(p => {
    p.classList.toggle('on', remindSelected.has(p.textContent));
  });
  loadBirthdays();
}
userSaveBtn.addEventListener('click', saveUser);
userNameEl.addEventListener('keydown', e => e.key === 'Enter' && saveUser());
userBadge.addEventListener('click', () => { userNameEl.value = currentUser || ''; showUserModal(); });

if (currentUser) userBadge.textContent = currentUser;
else showUserModal();

// ── Birthday helpers ──────────────────────────────────────────────────────────
function bdayNextDate(mmdd) {
  const [m, d] = mmdd.split('-').map(Number);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const thisYear = new Date(today.getFullYear(), m - 1, d);
  return thisYear >= today ? thisYear : new Date(today.getFullYear() + 1, m - 1, d);
}

function bdayDaysUntil(mmdd) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const next = bdayNextDate(mmdd); next.setHours(0, 0, 0, 0);
  return Math.round((next - today) / 86400000);
}

const MONTHS_DE = ['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
function formatBdayDate(mmdd) {
  const [m, d] = mmdd.split('-').map(Number);
  return `${d}. ${MONTHS_DE[m - 1]}.`;
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── Load & render ─────────────────────────────────────────────────────────────
async function loadBirthdays() {
  const todayISO = new Date().toISOString().slice(0, 10);
  const [bRes, aRes] = await Promise.all([
    db.from('w_birthdays').select('*').order('birth_date'),
    db.from('w_birthday_acks')
      .select('birthday_id')
      .eq('ack_date', todayISO)
      .eq('acked_by', currentUser || 'unknown'),
  ]);
  birthdays = bRes.data || [];
  bdayAcks  = new Set((aRes.data || []).map(r => r.birthday_id));
  renderBirthdays();
}

function renderBirthdays() {
  bdayListEl.innerHTML = '';
  if (!birthdays.length) {
    bdayListEl.innerHTML = '<div class="bday-empty">Noch keine Geburtstage eingetragen.</div>';
    return;
  }
  const sorted = [...birthdays].sort((a, b) => bdayDaysUntil(a.birth_date) - bdayDaysUntil(b.birth_date));
  sorted.forEach(b => {
    const days       = bdayDaysUntil(b.birth_date);
    const isToday    = days === 0;
    const isTomorrow = days === 1;
    const acked      = bdayAcks.has(b.id);

    const countdownClass = isToday ? 'today' : days <= 7 ? 'soon' : 'normal';
    const countdownText  = isToday ? '🎂 HEUTE' : isTomorrow ? 'Morgen' : `In ${days} Tagen`;
    const cardClass      = isToday ? 'today' : isTomorrow ? 'tomorrow' : '';

    const card = document.createElement('div');
    card.className = `bday-card ${cardClass}`;
    card.innerHTML = `
      <div class="bday-info">
        <div class="bday-name">${escapeHtml(b.name)}</div>
        <div class="bday-meta">${formatBdayDate(b.birth_date)}${b.notes ? ' · ' + escapeHtml(b.notes) : ''}</div>
      </div>
      <span class="bday-countdown ${countdownClass}">${countdownText}</span>
      ${(isToday || isTomorrow) ? `<button class="bday-ack-btn${acked ? ' acked' : ''}" data-id="${b.id}">${acked ? 'Erledigt ✓' : 'Erledigt'}</button>` : ''}
      <button class="bday-del-btn" data-id="${b.id}" title="Löschen">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    `;
    bdayListEl.appendChild(card);
  });

  bdayListEl.querySelectorAll('.bday-ack-btn:not(.acked)').forEach(btn => {
    btn.addEventListener('click', async () => {
      const todayISO = new Date().toISOString().slice(0, 10);
      const by = currentUser || 'unknown';
      await db.from('w_birthday_acks').upsert(
        { birthday_id: Number(btn.dataset.id), ack_date: todayISO, acked_by: by },
        { onConflict: 'birthday_id,ack_date,acked_by' }
      );
    });
  });

  bdayListEl.querySelectorAll('.bday-del-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Geburtstag wirklich löschen?')) return;
      await db.from('w_birthdays').delete().eq('id', btn.dataset.id);
    });
  });
}

// ── Add birthday ──────────────────────────────────────────────────────────────
bdayAddBtn.addEventListener('click', async () => {
  if (!currentUser) { showUserModal(); return; }
  const name  = bdayNameIn.value.trim();
  const month = bdayMonthIn.value;
  const day   = bdayDayIn.value;
  if (!name || !month || !day) { bdayNameIn.focus(); return; }
  const date = `${month}-${day}`;
  const { data, error } = await db
    .from('w_birthdays')
    .insert({ name, birth_date: date, notes: bdayNotesIn.value.trim() || null, created_by: currentUser })
    .select().single();
  if (error || !data) return;
  if (remindSelected.size) {
    const rows = [...remindSelected].map(p => ({ birthday_id: data.id, person_name: p }));
    await db.from('w_birthday_reminders').insert(rows);
  }
  bdayNameIn.value = '';
  bdayDayIn.value = '';
  bdayMonthIn.value = '';
  bdayNotesIn.value = '';
  bdayNameIn.focus();
});

bdayNameIn.addEventListener('keydown', e => { if (e.key === 'Enter') bdayDayIn.focus(); });

// ── Real-time subscriptions ───────────────────────────────────────────────────
db.channel('w-birthdays-rt')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'w_birthdays' }, loadBirthdays)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'w_birthday_acks' }, loadBirthdays)
  .subscribe();

// ── Service worker ────────────────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js');
}

// ── Initial load ──────────────────────────────────────────────────────────────
loadBirthdays();
