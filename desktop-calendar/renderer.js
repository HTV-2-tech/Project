const grid = document.getElementById('calendar-grid');
const monthLabel = document.getElementById('month-label');
const editorPanel = document.getElementById('editor-panel');
const editorDate = document.getElementById('editor-date');
const planItems = document.getElementById('plan-items');
const btnLock = document.getElementById('btn-lock');
const opacitySlider = document.getElementById('opacity-slider');
const btnDelete = document.getElementById('btn-delete');
const lockOverlay = document.getElementById('lock-overlay');

let currentYear, currentMonth, selectedDate;
let plans = {};
let locked = false;

window.electronAPI.loadPlans().then(data => {
  plans = data;
  migratePlans();
  render();
});

function migratePlans() {
  for (const key of Object.keys(plans)) {
    const v = plans[key];
    if (typeof v === 'string') {
      plans[key] = [{ text: v, done: false }];
    } else if (!Array.isArray(v)) {
      // old {text, done} format
      plans[key] = [{ text: v.text || '', done: !!v.done }];
    }
    // filter out empty items
    plans[key] = plans[key].filter(it => it.text.trim());
    if (plans[key].length === 0) delete plans[key];
  }
}

function getItems(dateStr) {
  const v = plans[dateStr];
  if (!v) return null;
  if (Array.isArray(v)) return v;
  // legacy compat
  if (typeof v === 'string') return [{ text: v, done: false }];
  return [{ text: v.text || '', done: !!v.done }];
}

// ---- navigation ----
document.getElementById('btn-prev').onclick = () => changeMonth(-1);
document.getElementById('btn-next').onclick = () => changeMonth(1);
document.getElementById('btn-today').onclick = () => {
  const now = new Date();
  currentYear = now.getFullYear();
  currentMonth = now.getMonth();
  render();
};

// ---- window controls ----
document.getElementById('btn-min').onclick = () => window.electronAPI.minimize();
document.getElementById('btn-close').onclick = () => window.electronAPI.close();
btnLock.onclick = () => {
  locked = !locked;
  btnLock.textContent = locked ? '🔒' : '🔓';
  btnLock.title = locked ? '解锁界面' : '锁定界面';
  btnLock.classList.toggle('locked', locked);
  lockOverlay.classList.toggle('hidden', !locked);
  if (locked) closeEditor();
  window.electronAPI.toggleLock(locked);
};

opacitySlider.oninput = () => {
  window.electronAPI.setOpacity(opacitySlider.value / 100);
};

// ---- editor ----
document.getElementById('btn-close-editor').onclick = closeEditor;
document.getElementById('btn-save').onclick = savePlan;
btnDelete.onclick = deletePlan;
document.getElementById('btn-add-item').onclick = () => addItemRow('', false);

const now = new Date();
currentYear = now.getFullYear();
currentMonth = now.getMonth();

function changeMonth(delta) {
  currentMonth += delta;
  if (currentMonth < 0) { currentMonth = 11; currentYear--; }
  if (currentMonth > 11) { currentMonth = 0; currentYear++; }
  render();
}

function render() {
  monthLabel.textContent = `${currentYear}年 ${currentMonth + 1}月`;
  grid.innerHTML = '';

  const firstDay = new Date(currentYear, currentMonth, 1).getDay();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const daysInPrev = new Date(currentYear, currentMonth, 0).getDate();

  const today = new Date();
  const todayStr = fmt(today.getFullYear(), today.getMonth(), today.getDate());

  const cells = [];

  for (let i = firstDay - 1; i >= 0; i--) {
    const d = daysInPrev - i;
    const m = currentMonth === 0 ? 11 : currentMonth - 1;
    const y = currentMonth === 0 ? currentYear - 1 : currentYear;
    cells.push({ day: d, month: m, year: y, other: true });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, month: currentMonth, year: currentYear, other: false });
  }

  const remaining = 42 - cells.length;
  for (let d = 1; d <= remaining; d++) {
    const m = currentMonth === 11 ? 0 : currentMonth + 1;
    const y = currentMonth === 11 ? currentYear + 1 : currentYear;
    cells.push({ day: d, month: m, year: y, other: true });
  }

  cells.forEach(c => {
    const div = document.createElement('div');
    div.className = 'day-cell';
    if (c.other) div.classList.add('other-month');
    const dateStr = fmt(c.year, c.month, c.day);
    if (dateStr === todayStr) div.classList.add('today');
    if (selectedDate === dateStr) div.classList.add('selected');

    const num = document.createElement('span');
    num.className = 'day-num';
    num.textContent = c.day;
    div.appendChild(num);

    const items = getItems(dateStr);
    if (items) {
      items.forEach(item => {
        const line = document.createElement('span');
        line.className = 'plan-preview';
        if (item.done) line.classList.add('done');
        line.textContent = item.text;
        div.appendChild(line);
      });
    }

    div.onclick = () => openEditor(c.year, c.month, c.day, dateStr);
    grid.appendChild(div);
  });
}

// ---- editor item rows ----
function addItemRow(text, done) {
  const row = document.createElement('div');
  row.className = 'plan-item';

  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = done;

  const input = document.createElement('input');
  input.type = 'text';
  input.value = text;
  input.placeholder = '输入任务...';

  const del = document.createElement('button');
  del.className = 'btn-del-item';
  del.textContent = '×';
  del.onclick = () => {
    row.remove();
    if (planItems.children.length === 0) addItemRow('', false);
  };

  // Enter to add new item below
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addItemRow('', false);
      const rows = planItems.querySelectorAll('.plan-item');
      const last = rows[rows.length - 1];
      last.querySelector('input[type="text"]').focus();
    } else if (e.key === 'Escape') {
      closeEditor();
    }
  });

  row.appendChild(cb);
  row.appendChild(input);
  row.appendChild(del);
  planItems.appendChild(row);

  if (text === '') input.focus();
}

function openEditor(year, month, day, dateStr) {
  selectedDate = dateStr;
  editorDate.textContent = `${year}年 ${month + 1}月 ${day}日`;
  planItems.innerHTML = '';

  const items = getItems(dateStr);
  if (items && items.length > 0) {
    items.forEach(item => addItemRow(item.text, item.done));
  } else {
    addItemRow('', false);
  }

  btnDelete.style.display = items && items.length > 0 ? 'block' : 'none';
  editorPanel.classList.remove('hidden');
  render();
}

function closeEditor() {
  editorPanel.classList.add('hidden');
  selectedDate = null;
  render();
}

function collectItems() {
  const items = [];
  planItems.querySelectorAll('.plan-item').forEach(row => {
    const cb = row.querySelector('input[type="checkbox"]');
    const input = row.querySelector('input[type="text"]');
    const text = input.value.trim();
    if (text) {
      items.push({ text, done: cb.checked });
    }
  });
  return items;
}

async function savePlan() {
  if (!selectedDate) return;
  const items = collectItems();
  if (items.length > 0) {
    plans[selectedDate] = items;
  } else {
    delete plans[selectedDate];
  }
  await window.electronAPI.savePlans(plans);
  closeEditor();
}

async function deletePlan() {
  if (!selectedDate) return;
  delete plans[selectedDate];
  await window.electronAPI.savePlans(plans);
  closeEditor();
}

function fmt(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
