/* ═══════════════════════════════════════════════
   AttendEase — app.js
   All application logic: Storage, Lectures,
   Attendance, Stats, Router, Charts
═══════════════════════════════════════════════ */

'use strict';

// ──────────────────────────────────────────────
// 1. CONSTANTS
// ──────────────────────────────────────────────
const DAYS  = ['Mon','Tue','Wed','Thu','Fri'];
const SLOTS = [
  { id: 1, label: '8:00 AM – 10:00 AM' },
  { id: 2, label: '10:00 AM – 12:00 PM' },
  { id: 3, label: '1:00 PM – 3:00 PM' },
  { id: 4, label: '3:00 PM – 5:00 PM' },
];
const DAY_ABBR = { Mon:1, Tue:2, Wed:3, Thu:4, Fri:5, Sat:6 }; // JS getDay()=0 is Sun

// ──────────────────────────────────────────────
// 2. STORAGE MODULE
// ──────────────────────────────────────────────
const Storage = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  },

  // Lectures: [{ id, name, day ('Mon'…), slot (1–4) }]
  getLectures() { return this.get('attend_lectures', []); },
  setLectures(arr) { this.set('attend_lectures', arr); },

  // Attendance: { 'YYYY-MM-DD': { lectureId: 'attended'|'not_attended'|null } }
  getAttendance() { return this.get('attend_records', {}); },
  setAttendance(obj) { this.set('attend_records', obj); },
  getDay(dateStr) { return (this.getAttendance())[dateStr] || {}; },
  setDayRecord(dateStr, record) {
    const all = this.getAttendance();
    all[dateStr] = record;
    this.setAttendance(all);
  },
};

// ──────────────────────────────────────────────
// 3. HELPER UTILS
// ──────────────────────────────────────────────
function uuid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function toDateStr(d) {
  // Returns LOCAL date as YYYY-MM-DD (avoids UTC offset issues)
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function slotLabel(slotId) {
  return (SLOTS.find(s => s.id === +slotId) || {}).label || '';
}

function dayOfWeek(dateStr) {
  // Returns 'Mon','Tue'… for a YYYY-MM-DD string
  const d = new Date(dateStr + 'T00:00:00');
  const idx = d.getDay(); // 0=Sun
  const map = [null,'Mon','Tue','Wed','Thu','Fri','Sat'];
  return map[idx] || null;
}

function fmtDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { weekday:'short', year:'numeric', month:'short', day:'numeric' });
}

function pctColor(p) {
  if (p >= 75) return 'good';
  if (p >= 50) return 'warning';
  return 'danger';
}

// ──────────────────────────────────────────────
// 4. TOAST
// ──────────────────────────────────────────────
function toast(msg, type = 'info') {
  const icons = { success:'✅', error:'❌', info:'ℹ️' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${icons[type]||'•'}</span><span>${msg}</span>`;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => {
    el.style.animation = 'toastOut 0.3s ease forwards';
    el.addEventListener('animationend', () => el.remove());
  }, 3000);
}

// ──────────────────────────────────────────────
// 5. ROUTER
// ──────────────────────────────────────────────
const Router = {
  current: 'dashboard',
  go(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    const pageEl = document.getElementById(`page-${page}`);
    const navEl  = document.getElementById(`nav-${page}`);
    if (pageEl) pageEl.classList.add('active');
    if (navEl)  navEl.classList.add('active');
    this.current = page;
    Pages[page] && Pages[page].render();
    // Close mobile sidebar
    document.getElementById('sidebar').classList.remove('open');
  }
};

// ──────────────────────────────────────────────
// 6. PAGE STATE
// ──────────────────────────────────────────────
let dashMonth  = new Date(); dashMonth.setDate(1);
let markDate   = new Date();
let histFilter = 'month';
let histMonth  = new Date();

// ──────────────────────────────────────────────
// 7. CHART INSTANCES
// ──────────────────────────────────────────────
let overallChartInst = null;
let lectureChartInst = null;

// ──────────────────────────────────────────────
// 8. PAGES
// ──────────────────────────────────────────────
const Pages = {

  // ── DASHBOARD ──────────────────────────────
  dashboard: {
    render() {
      // Display month label
      el('dash-month-label').textContent = dashMonth.toLocaleDateString('en-IN', { month:'long', year:'numeric' });

      const year  = dashMonth.getFullYear();
      const month = dashMonth.getMonth(); // 0-indexed

      const lectures = Storage.getLectures();
      const attendance = Storage.getAttendance();

      // Filter attendance keys to this month
      const monthKeys = Object.keys(attendance).filter(d => {
        const dt = new Date(d + 'T00:00:00');
        return dt.getFullYear() === year && dt.getMonth() === month;
      });

      // Aggregate
      let totalConducted = 0, totalAttended = 0;
      const lecMap = {}; // id -> {name, slot, conducted, attended}
      lectures.forEach(l => { lecMap[l.id] = { name: l.name, slot: l.slot, conducted: 0, attended: 0, day: l.day }; });

      monthKeys.forEach(dateStr => {
        const dayAbbr = dayOfWeek(dateStr);
        const dayRecord = attendance[dateStr];
        lectures.forEach(l => {
          if (l.day !== dayAbbr) return;
          const status = dayRecord[l.id];
          if (status === 'attended' || status === 'not_attended') {
            lecMap[l.id].conducted++;
            totalConducted++;
            if (status === 'attended') { lecMap[l.id].attended++; totalAttended++; }
          }
        });
      });

      const totalMissed = totalConducted - totalAttended;
      const pct = totalConducted > 0 ? Math.round((totalAttended / totalConducted) * 100) : 0;

      el('stat-total').textContent = totalConducted;
      el('stat-attended').textContent = totalAttended;
      el('stat-missed').textContent = totalMissed;
      el('stat-percent').textContent = pct + '%';
      el('doughnut-center-text').textContent = pct + '%';

      // Overall doughnut
      const ctx1 = document.getElementById('overallChart').getContext('2d');
      if (overallChartInst) overallChartInst.destroy();
      overallChartInst = new Chart(ctx1, {
        type: 'doughnut',
        data: {
          datasets: [{
            data: totalConducted > 0 ? [totalAttended, totalMissed] : [1, 0],
            backgroundColor: ['rgba(124,94,247,0.85)', 'rgba(255,255,255,0.07)'],
            borderColor: ['transparent','transparent'],
            borderRadius: 6,
            hoverOffset: 4,
          }]
        },
        options: {
          responsive: false,
          width: 220,
          height: 220,
          cutout: '72%',
          plugins: { legend: { display: false }, tooltip: { enabled: totalConducted > 0 } },
          animation: { animateRotate: true, duration: 900 }
        }
      });

      // Lecture bar chart
      const lecKeys = Object.keys(lecMap).filter(id => lecMap[id].conducted > 0);
      const ctx2 = document.getElementById('lectureChart').getContext('2d');
      if (lectureChartInst) lectureChartInst.destroy();

      const barLabels = lecKeys.map(id => lecMap[id].name);
      const barData   = lecKeys.map(id => Math.round((lecMap[id].attended / lecMap[id].conducted) * 100));
      const barColors = barData.map(p => p >= 75 ? 'rgba(52,211,153,0.8)' : p >= 50 ? 'rgba(251,146,60,0.8)' : 'rgba(248,113,113,0.8)');

      lectureChartInst = new Chart(ctx2, {
        type: 'bar',
        data: {
          labels: barLabels.length ? barLabels : ['No Data'],
          datasets: [{
            label: 'Attendance %',
            data: barLabels.length ? barData : [0],
            backgroundColor: barColors,
            borderRadius: 8,
            borderSkipped: false,
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: false,
          maintainAspectRatio: false,
          scales: {
            x: { min:0, max:100, grid:{ color:'rgba(255,255,255,0.05)' }, ticks:{ color:'#8890b0', font:{size:11} } },
            y: { grid:{ display:false }, ticks:{ color:'#f0f4ff', font:{size:12,weight:'600'} } }
          },
          plugins: { legend:{display:false}, tooltip:{
            callbacks:{ label: ctx => ` ${ctx.raw}%` }
          }},
          animation: { duration: 800 }
        }
      });

      // Progress bars
      const list = el('lecture-bars-list');
      const emptyEl = el('dash-empty');
      list.innerHTML = '';
      const hasBars = lecKeys.length > 0;
      emptyEl.style.display = hasBars ? 'none' : 'block';

      lecKeys.forEach(id => {
        const l = lecMap[id];
        const p = Math.round((l.attended / l.conducted) * 100);
        const cls = pctColor(p);
        const div = document.createElement('div');
        div.className = 'lecture-bar-item';
        div.innerHTML = `
          <div class="lecture-bar-header">
            <span class="lecture-bar-name">${l.name} <span style="color:var(--text-muted);font-weight:400;font-size:.78rem;">(${slotLabel(l.slot)} · ${l.day})</span></span>
            <span class="lecture-bar-pct">${p}% <span style="color:var(--text-muted);font-weight:400;">(${l.attended}/${l.conducted})</span></span>
          </div>
          <div class="progress-track"><div class="progress-fill ${cls}" style="width:${p}%"></div></div>`;
        list.appendChild(div);
      });
    }
  },

  // ── TIMETABLE ──────────────────────────────
  timetable: {
    render() {
      const lectures = Storage.getLectures();
      const tbody = el('timetable-body');
      tbody.innerHTML = '';

      SLOTS.forEach(slot => {
        const tr = document.createElement('tr');
        let html = `<td>${slot.label}</td>`;
        DAYS.forEach(day => {
          const lec = lectures.find(l => l.day === day && +l.slot === slot.id);
          if (lec) {
            html += `<td class="has-lecture" data-day="${day}" data-slot="${slot.id}" data-id="${lec.id}">
              <div class="cell-name">${lec.name}</div>
              <button class="cell-remove" data-id="${lec.id}" title="Remove lecture">✕ remove</button>
            </td>`;
          } else {
            html += `<td data-day="${day}" data-slot="${slot.id}"><span class="empty-cell">+ Add</span></td>`;
          }
        });
        tr.innerHTML = html;
        tbody.appendChild(tr);
      });

      // Cell click → open modal
      tbody.querySelectorAll('td[data-day]').forEach(td => {
        td.addEventListener('click', (e) => {
          if (e.target.classList.contains('cell-remove')) return;
          if (td.classList.contains('has-lecture')) return;
          openCellModal(td.dataset.day, td.dataset.slot);
        });
      });

      // Remove buttons
      tbody.querySelectorAll('.cell-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          removeLecture(btn.dataset.id);
        });
      });
    }
  },

  // ── MARK ATTENDANCE ────────────────────────
  mark: {
    render() {
      const dateStr = toDateStr(markDate);
      const dayAbbr = dayOfWeek(dateStr);
      el('mark-date-label').textContent = fmtDate(dateStr);

      const lectures = Storage.getLectures().filter(l => l.day === dayAbbr);
      const record   = Storage.getDay(dateStr);
      const list     = el('mark-lectures-list');
      const emptyEl  = el('mark-empty');
      list.innerHTML  = '';

      if (!dayAbbr || lectures.length === 0) {
        emptyEl.style.display = 'block';
        list.style.display = 'none';
        return;
      }
      emptyEl.style.display = 'none';
      list.style.display = 'block';

      lectures.sort((a,b) => a.slot - b.slot).forEach(l => {
        const status = record[l.id] || null;
        const item = document.createElement('div');
        item.className = `mark-lecture-item${status === 'attended' ? ' attended' : status === 'not_attended' ? ' missed' : ''}`;
        item.dataset.id = l.id;
        item.innerHTML = `
          <div class="mark-lec-info">
            <span class="mark-lec-name">${l.name}</span>
            <span class="mark-lec-slot">${slotLabel(l.slot)}</span>
          </div>
          <div class="mark-toggle-group">
            <button class="toggle-btn present${status==='attended'?' active':''}" data-id="${l.id}" data-status="attended">✅ Attended</button>
            <button class="toggle-btn absent${status==='not_attended'?' active':''}" data-id="${l.id}" data-status="not_attended">❌ Missed</button>
          </div>`;
        list.appendChild(item);
      });

      list.querySelectorAll('.toggle-btn').forEach(btn => {
        btn.addEventListener('click', () => toggleAttendance(dateStr, btn.dataset.id, btn.dataset.status));
      });
    }
  },

  // ── HISTORY ────────────────────────────────
  history: {
    render() {
      const filter = histFilter;
      const attendance = Storage.getAttendance();
      const lectures   = Storage.getLectures();
      let keys = Object.keys(attendance).sort((a,b) => b.localeCompare(a));

      if (filter === 'week') {
        const now = new Date();
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay() + (now.getDay() === 0 ? -6 : 1));
        startOfWeek.setHours(0,0,0,0);
        keys = keys.filter(d => new Date(d + 'T00:00:00') >= startOfWeek);
      } else if (filter === 'month') {
        const y = histMonth.getFullYear(), m = histMonth.getMonth();
        keys = keys.filter(d => { const dt = new Date(d+'T00:00:00'); return dt.getFullYear()===y && dt.getMonth()===m; });
      }

      const list = el('history-list');
      const emptyEl = el('history-empty');
      list.innerHTML = '';

      const validKeys = keys.filter(k => Object.keys(attendance[k]).length > 0);
      emptyEl.style.display = validKeys.length ? 'none' : 'block';

      validKeys.forEach(dateStr => {
        const dayAbbr = dayOfWeek(dateStr);
        const dayRecord = attendance[dateStr];
        const dayLecs = lectures.filter(l => l.day === dayAbbr);
        let att = 0, tot = 0;
        dayLecs.forEach(l => {
          const s = dayRecord[l.id];
          if (s === 'attended' || s === 'not_attended') {
            tot++;
            if (s === 'attended') att++;
          }
        });
        if (tot === 0) return;
        const dayPct = Math.round((att/tot)*100);
        const cls = pctColor(dayPct);

        const div = document.createElement('div');
        div.className = 'history-day';
        div.innerHTML = `
          <div class="history-day-header">
            <span class="history-day-date">${fmtDate(dateStr)}</span>
            <span class="history-day-badge ${cls==='danger'?'danger':cls==='warning'?'warn':''}">${dayPct}% (${att}/${tot})</span>
          </div>
          <div class="history-day-body">
            ${dayLecs.sort((a,b)=>a.slot-b.slot).map(l => {
              const s = dayRecord[l.id];
              if (!s) return '';
              const icon = s==='attended' ? '✅' : '❌';
              return `<div class="history-lec-row">
                <span class="history-status">${icon}</span>
                <span class="history-lec-name">${l.name}</span>
                <span class="history-lec-slot">${slotLabel(l.slot)}</span>
              </div>`;
            }).join('')}
          </div>`;

        div.querySelector('.history-day-header').addEventListener('click', () => div.classList.toggle('open'));
        list.appendChild(div);
      });
    }
  },

  // ── SETTINGS ───────────────────────────────
  settings: {
    render() {
      const lectures = Storage.getLectures();
      const list = el('existing-lectures-list');
      const emptyEl = el('settings-empty');
      list.innerHTML = '';
      emptyEl.style.display = lectures.length ? 'none' : 'block';

      lectures.forEach(l => {
        const div = document.createElement('div');
        div.className = 'existing-lec-item';
        div.innerHTML = `
          <span class="existing-lec-name">${l.name}</span>
          <span class="existing-lec-meta">${l.day} · ${slotLabel(l.slot)}</span>
          <button class="del-btn" data-id="${l.id}">🗑️ Delete</button>`;
        div.querySelector('.del-btn').addEventListener('click', () => removeLecture(l.id));
        list.appendChild(div);
      });
    }
  }
};

// ──────────────────────────────────────────────
// 9. LECTURE CRUD
// ──────────────────────────────────────────────
function addLecture(name, day, slot, silent = false) {
  const lectures = Storage.getLectures();
  // Check slot conflict
  if (lectures.some(l => l.day === day && +l.slot === +slot)) {
    if (!silent) toast('That day/slot already has a lecture!', 'error');
    return false;
  }
  // Max 4 per day (implied by 4 slots)
  const newLec = { id: uuid(), name: name.trim(), day, slot: +slot };
  lectures.push(newLec);
  Storage.setLectures(lectures);
  if (!silent) toast(`"${name}" added to ${day} ${slotLabel(slot)}`, 'success');
  return true;
}

function removeLecture(id) {
  const lectures = Storage.getLectures().filter(l => l.id !== id);
  Storage.setLectures(lectures);
  // Also clean up attendance for this lecture
  const att = Storage.getAttendance();
  Object.keys(att).forEach(d => { delete att[d][id]; });
  Storage.setAttendance(att);
  toast('Lecture removed.', 'info');
  Pages[Router.current].render();
}

// ──────────────────────────────────────────────
// 10. ATTENDANCE MARKING
// ──────────────────────────────────────────────
function toggleAttendance(dateStr, lectureId, status) {
  const record = Storage.getDay(dateStr);
  record[lectureId] = record[lectureId] === status ? null : status;
  Storage.setDayRecord(dateStr, record);
  Pages.mark.render();
}

function markAll(dateStr, status) {
  const dayAbbr  = dayOfWeek(dateStr);
  const lectures = Storage.getLectures().filter(l => l.day === dayAbbr);
  if (!lectures.length) { toast('No lectures for this day.', 'error'); return; }
  const record = Storage.getDay(dateStr);
  lectures.forEach(l => { record[l.id] = status; });
  Storage.setDayRecord(dateStr, record);
  Pages.mark.render();
  toast(status === 'attended' ? 'All marked as attended!' : 'All marked as missed.', status === 'attended' ? 'success' : 'info');
}

// ──────────────────────────────────────────────
// 11. CELL MODAL (Timetable assign)
// ──────────────────────────────────────────────
let pendingCellDay = null, pendingCellSlot = null;

function openCellModal(day, slot) {
  pendingCellDay  = day;
  pendingCellSlot = slot;
  el('modal-sub').textContent = `${day} · ${slotLabel(slot)}`;

  const lectures = Storage.getLectures();
  // All lectures not already placed in a slot
  const sel = el('modal-lec-select');
  sel.innerHTML = '<option value="">— Type a name below or leave to add new —</option>';

  // Let user type a new name OR pick existing
  // We'll just let them type in a text input:
  sel.innerHTML = '';
  // Re-purpose: show a simple text input in modal
  // Actually use a select for existing+ new option approach
  sel.innerHTML = `<option value="__new__">➕ New lecture…</option>` +
    lectures.map(l => `<option value="${l.id}">${l.name} (${l.day} · ${slotLabel(l.slot)})</option>`).join('');

  el('cell-modal').removeAttribute('hidden');
}

el('modal-cancel').addEventListener('click', () => el('cell-modal').setAttribute('hidden',''));
el('cell-modal').addEventListener('click', (e) => { if (e.target === el('cell-modal')) el('cell-modal').setAttribute('hidden',''); });

el('modal-confirm').addEventListener('click', () => {
  const val = el('modal-lec-select').value;
  if (!val) { toast('Please select an option.', 'error'); return; }

  if (val === '__new__') {
    // Prompt for name
    const name = prompt('Enter lecture name:');
    if (!name || !name.trim()) return;
    addLecture(name.trim(), pendingCellDay, pendingCellSlot);
  } else {
    // Move an existing lecture? Actually assign a NEW lecture named same to this slot
    // Per spec: each cell just holds one lecture; best UX is to add a new lecture entry for this slot
    const existing = Storage.getLectures().find(l => l.id === val);
    if (!existing) return;
    addLecture(existing.name, pendingCellDay, pendingCellSlot);
  }

  el('cell-modal').setAttribute('hidden','');
  Pages.timetable.render();
});

// ──────────────────────────────────────────────
// 12. SETTINGS FORM
// ──────────────────────────────────────────────
el('add-lecture-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = el('lec-name').value.trim();
  const day  = el('lec-day').value;
  const slot = el('lec-slot').value;
  if (!name) { toast('Please enter a lecture name.', 'error'); return; }
  if (addLecture(name, day, slot)) {
    el('lec-name').value = '';
    Pages.settings.render();
  }
});

// ──────────────────────────────────────────────
// 13. DASHBOARD CONTROLS
// ──────────────────────────────────────────────
el('dash-prev-month').addEventListener('click', () => {
  dashMonth.setMonth(dashMonth.getMonth() - 1);
  Pages.dashboard.render();
});
el('dash-next-month').addEventListener('click', () => {
  dashMonth.setMonth(dashMonth.getMonth() + 1);
  Pages.dashboard.render();
});

// ──────────────────────────────────────────────
// 14. MARK DAY CONTROLS
// ──────────────────────────────────────────────
el('mark-prev-day').addEventListener('click', () => {
  markDate.setDate(markDate.getDate() - 1);
  Pages.mark.render();
});
el('mark-next-day').addEventListener('click', () => {
  markDate.setDate(markDate.getDate() + 1);
  Pages.mark.render();
});
el('mark-all-attended').addEventListener('click', () => markAll(toDateStr(markDate), 'attended'));
el('mark-all-missed').addEventListener('click', () => markAll(toDateStr(markDate), 'not_attended'));

// ──────────────────────────────────────────────
// 15. HISTORY CONTROLS
// ──────────────────────────────────────────────
el('history-filter').addEventListener('change', (e) => {
  histFilter = e.target.value;
  el('history-month-pick').style.display = histFilter === 'month' ? 'inline-block' : 'none';
  Pages.history.render();
});
el('history-month-pick').addEventListener('change', (e) => {
  if (e.target.value) { histMonth = new Date(e.target.value + '-01T00:00:00'); Pages.history.render(); }
});

// ──────────────────────────────────────────────
// 16. CLEAR TIMETABLE
// ──────────────────────────────────────────────
el('clear-timetable-btn').addEventListener('click', () => {
  if (!confirm('Clear the entire timetable? This will also remove all attendance records.')) return;
  Storage.setLectures([]);
  Storage.setAttendance({});
  Pages.timetable.render();
  toast('Timetable cleared.', 'info');
});

// ──────────────────────────────────────────────
// 17. NAV ROUTING
// ──────────────────────────────────────────────
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => Router.go(btn.dataset.page));
});

// Mobile hamburger
el('hamburger').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});

// ──────────────────────────────────────────────
// 18. TODAY BADGE
// ──────────────────────────────────────────────
function renderTodayBadge() {
  const now = new Date();
  el('today-badge').textContent = now.toLocaleDateString('en-IN', { weekday:'long', month:'short', day:'numeric' });
}

// ──────────────────────────────────────────────
// 19. HISTORY MONTH PICKER INIT
// ──────────────────────────────────────────────
function initHistoryPicker() {
  const now = new Date();
  const val = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  el('history-month-pick').value = val;
  el('history-month-pick').style.display = 'none'; // hidden until 'month' selected
}

// ──────────────────────────────────────────────
// 20. DEMO DATA (first launch)
// ──────────────────────────────────────────────
function seedDemoData() {
  if (Storage.getLectures().length > 0) return; // already has data
  const demos = [
    { name: 'Mathematics',      day: 'Mon', slot: 1 },
    { name: 'Physics',          day: 'Mon', slot: 2 },
    { name: 'Chemistry',        day: 'Tue', slot: 1 },
    { name: 'Computer Science', day: 'Tue', slot: 3 },
    { name: 'English',          day: 'Wed', slot: 2 },
    { name: 'Mathematics',      day: 'Thu', slot: 1 },
    { name: 'Physics',          day: 'Thu', slot: 4 },
    { name: 'Computer Science', day: 'Fri', slot: 3 },
  ];
  // Silent add — no per-lecture toasts
  demos.forEach(d => addLecture(d.name, d.day, d.slot, true));

  // Seed attendance history for this month (up to yesterday)
  const now = new Date();
  const year = now.getFullYear(), month = now.getMonth();
  const lectures = Storage.getLectures();
  for (let dayNum = 1; dayNum <= now.getDate() - 1; dayNum++) {
    const d = new Date(year, month, dayNum);
    const abbr = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()];
    const dateStr = toDateStr(d);
    const dayLecs = lectures.filter(l => l.day === abbr);
    if (!dayLecs.length) continue;
    const record = {};
    dayLecs.forEach(l => {
      record[l.id] = Math.random() > 0.18 ? 'attended' : 'not_attended';
    });
    Storage.setDayRecord(dateStr, record);
  }
  // Single welcome toast
  setTimeout(() => toast('👋 Welcome! Demo data loaded — explore the app!', 'success'), 200);
}

// ──────────────────────────────────────────────
// HELPER: el()
// ──────────────────────────────────────────────
function el(id) { return document.getElementById(id); }

// ──────────────────────────────────────────────
// 21. INIT
// ──────────────────────────────────────────────
function init() {
  renderTodayBadge();
  initHistoryPicker();

  // Set history filter select + month picker
  el('history-filter').value = 'month';

  seedDemoData();
  Router.go('dashboard');
}

document.addEventListener('DOMContentLoaded', init);
