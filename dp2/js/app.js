/* Daynest — Application Bootstrap & Event Orchestration */

import { audio } from './audio.js';
import { CalendarView } from './calendar.js';
import { DayWrapController } from './daywrap.js';
import {
  askKitty,
  generateMagicFill,
  generateSubtasks,
  testGeminiConnection,
} from './gemini.js';
import { mascot } from './mascot.js';
import {
  CATEGORIES,
  addDays,
  computeDayStats,
  computeStreak,
  createEmptyDay,
  ensureDay,
  exportBackupJSON,
  formatReadableDate,
  hasCompletedOnDate,
  loadState,
  parseDateKey,
  parseImportJSON,
  saveState,
  toDateKey,
  uid,
} from './storage.js';
import { ACCENT_SWATCHES, THEMES, applyTheme } from './themes.js';
import { FocusTimer } from './timer.js';

const CHECK_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
const WAND_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.6 4.8L18.5 9.5l-4.9 1.7L12 16l-1.6-4.8L5.5 9.5l4.9-1.7L12 3Z"/></svg>`;
const TRASH_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>`;
const SOUND_ON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/></svg>`;
const SOUND_OFF_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;

let state = loadState();
let selectedDate = toDateKey();
let activeTab = 'today';
let pendingMagicPlan = null;
let undoHandler = null;
let toastTimer = null;

// Elements
const $ = (id) => document.getElementById(id);

function showToast(msg, actionLabel = '', onAction = null) {
  const toast = $('toast');
  const textEl = $('toastText');
  const actionBtn = $('toastAction');
  textEl.textContent = msg;
  if (actionLabel && typeof onAction === 'function') {
    actionBtn.textContent = actionLabel;
    actionBtn.hidden = false;
    undoHandler = onAction;
  } else {
    actionBtn.hidden = true;
    undoHandler = null;
  }
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3600);
}

$('toastAction').addEventListener('click', () => {
  if (undoHandler) {
    const fn = undoHandler;
    undoHandler = null;
    fn();
  }
  $('toast').classList.remove('is-visible');
});

function openOverlay(id) {
  const el = $(id);
  if (!el) return;
  el.classList.add('is-open');
  el.setAttribute('aria-hidden', 'false');
}

function closeOverlay(id) {
  const el = $(id);
  if (!el) return;
  el.classList.remove('is-open');
  el.setAttribute('aria-hidden', 'true');
}

function persist(reRender = true) {
  saveState(state);
  if (reRender) renderAll();
}

function syncSoundUI() {
  audio.setEnabled(state.settings.soundEnabled);
  $('soundToggleBtn').innerHTML = state.settings.soundEnabled ? SOUND_ON_SVG : SOUND_OFF_SVG;
  $('soundToggleBtn').classList.toggle('is-active', !state.settings.soundEnabled);
  const sw = $('settingSoundToggle');
  sw.classList.toggle('is-on', state.settings.soundEnabled);
  sw.setAttribute('aria-checked', String(state.settings.soundEnabled));
}

function syncSplashUI() {
  const sw = $('settingSplashToggle');
  sw.classList.toggle('is-on', state.settings.showSplash);
  sw.setAttribute('aria-checked', String(state.settings.showSplash));
}

function renderDateStrip() {
  const strip = $('dateStrip');
  const todayKey = toDateKey();
  const keys = [];
  for (let i = -7; i <= 7; i++) {
    keys.push(addDays(todayKey, i));
  }
  strip.innerHTML = keys
    .map((key) => {
      const dt = parseDateKey(key);
      const dayName = dt.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3);
      const cls = [
        'date-pill',
        key === todayKey ? 'is-today' : '',
        key === selectedDate ? 'is-active' : '',
        hasCompletedOnDate(state, key) ? 'has-done' : '',
      ]
        .filter(Boolean)
        .join(' ');
      return `
        <button type="button" class="${cls}" data-date="${key}" role="tab" aria-selected="${key === selectedDate}">
          <span class="dp-day">${dayName}</span>
          <span class="dp-num">${dt.getDate()}</span>
          <span class="dp-dot"></span>
        </button>
      `;
    })
    .join('');

  strip.querySelectorAll('.date-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedDate = btn.dataset.date;
      renderAll();
    });
  });

  const activePill = strip.querySelector('.date-pill.is-active');
  if (activePill) {
    activePill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderTaskCard(item, listKey, slotNumber = null) {
  const cat = CATEGORIES[item.category] || CATEGORIES.personal;
  const subtasksHtml =
    Array.isArray(item.subtasks) && item.subtasks.length
      ? `<ul class="subtask-list">
          ${item.subtasks
            .map(
              (st) => `
                <li class="subtask-item ${st.done ? 'is-done' : ''}">
                  <button type="button" class="check-box ${st.done ? 'is-checked' : ''}" data-action="toggle-sub" data-list="${listKey}" data-id="${item.id}" data-sub="${st.id}" aria-label="Toggle subtask">
                    ${CHECK_SVG}
                  </button>
                  <span class="task-text">${escapeHtml(st.text)}</span>
                </li>
              `
            )
            .join('')}
         </ul>`
      : '';

  return `
    <li class="task-item ${item.done ? 'is-done' : ''}">
      <div class="task-row">
        ${slotNumber !== null ? `<span class="priority-slot">${slotNumber}</span>` : ''}
        <button type="button" class="check-box ${item.done ? 'is-checked' : ''}" data-action="toggle" data-list="${listKey}" data-id="${item.id}" aria-label="Toggle ${escapeHtml(item.text)}">
          ${CHECK_SVG}
        </button>
        <div class="task-content">
          <button type="button" class="task-title-btn" data-action="toggle" data-list="${listKey}" data-id="${item.id}">
            <span class="task-text">${escapeHtml(item.text)}</span>
          </button>
          <div><span class="cat-tag ${cat.className}">${cat.label}</span></div>
        </div>
        <div class="task-actions">
          <button type="button" class="mini-action" data-action="breakdown" data-list="${listKey}" data-id="${item.id}" title="Break down into subtasks" aria-label="Break down task">${WAND_SVG}</button>
          <button type="button" class="mini-action" data-action="delete" data-list="${listKey}" data-id="${item.id}" title="Delete task" aria-label="Delete task">${TRASH_SVG}</button>
        </div>
      </div>
      ${subtasksHtml}
    </li>
  `;
}

function renderToday() {
  const todayKey = toDateKey();
  const day = ensureDay(state, selectedDate);
  const stats = computeDayStats(state, selectedDate);

  $('todayTitle').textContent =
    selectedDate === todayKey ? 'Today' : selectedDate === addDays(todayKey, 1) ? 'Tomorrow' : formatReadableDate(selectedDate);
  $('todaySubtitle').textContent = parseDateKey(selectedDate).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  // Starter notice banner
  $('starterBanner').classList.toggle('is-hidden', !state.hasStarterData || selectedDate !== todayKey);

  // Streak badge
  const streak = computeStreak(state);
  $('streakBadge').textContent = `🔥 ${streak}d`;

  // Progress bar
  $('progressFill').style.width = `${stats.checklistPct}%`;
  $('progressLabel').textContent = `${stats.checklistPct}% done`;

  // Rule of 3
  $('priorityCount').textContent = `${stats.prioritiesHit}/${Math.max(3, day.topPriorities.length)}`;
  const pList = $('priorityList');
  if (!day.topPriorities.length) {
    pList.innerHTML = `<li class="empty-hint">Pick up to 3 things that will make today feel complete.</li>`;
  } else {
    pList.innerHTML = day.topPriorities.map((item, idx) => renderTaskCard(item, 'topPriorities', idx + 1)).join('');
  }
  const pFull = day.topPriorities.length >= 3;
  $('priorityInput').disabled = pFull;
  $('priorityAddBtn').disabled = pFull;
  $('priorityInput').placeholder = pFull ? 'All 3 priority slots filled!' : 'Add a top priority (max 3)...';

  // To Do Checklist
  $('todoCount').textContent = `${stats.tasksDone}/${stats.tasksTotal}`;
  const tList = $('todoList');
  if (!day.tasks.length) {
    tList.innerHTML = `<li class="empty-hint">No extra errands yet. Keep things light!</li>`;
  } else {
    tList.innerHTML = day.tasks.map((item) => renderTaskCard(item, 'tasks')).join('');
  }

  // Time Blocks
  const tl = $('timelineList');
  const sortedBlocks = day.blocks.slice().sort((a, b) => a.start.localeCompare(b.start));
  if (!sortedBlocks.length) {
    tl.innerHTML = `<p class="empty-hint">No time blocks scheduled. Tap “+ Block” or try Magic Fill.</p>`;
  } else {
    tl.innerHTML = sortedBlocks
      .map((b) => {
        const cat = CATEGORIES[b.category] || CATEGORIES.personal;
        return `
          <div class="timeline-item">
            <div class="tl-times"><span>${b.start}</span><span>${b.end}</span></div>
            <div class="tl-rail"><span class="tl-dot"></span></div>
            <div class="tl-card ${cat.className} ${b.done ? 'is-done' : ''}" data-block-toggle="${b.id}" role="button" tabindex="0">
              <div class="tl-info">
                <span class="tl-title">${escapeHtml(b.title)}</span>
                <span class="tl-cat">${cat.label}${b.done ? ' · Done' : ''}</span>
              </div>
              <div class="tl-controls">
                <button type="button" class="mini-action" data-block-delete="${b.id}" aria-label="Delete block">${TRASH_SVG}</button>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  // Note input (avoid interrupting cursor when actively typing)
  const noteEl = $('dayNoteInput');
  if (document.activeElement !== noteEl) {
    noteEl.value = day.note || '';
  }

  // End Day button gentle glow after 8 PM or when all active tasks done
  const hour = new Date().getHours();
  const shouldGlow = hour >= 20 || (stats.totalItems > 0 && stats.totalDone === stats.totalItems);
  $('endDayBtn').classList.toggle('is-glowing', shouldGlow);

  // Move unfinished button state
  const unfinishedCount = day.tasks.filter((t) => !t.done).length + day.topPriorities.filter((p) => !p.done).length;
  $('moveTomorrowBtn').disabled = unfinishedCount === 0;
  $('moveTomorrowBtn').style.opacity = unfinishedCount === 0 ? '0.55' : '1';
}

function renderThemeStudio() {
  const grid = $('themeGrid');
  grid.innerHTML = THEMES.map(
    (t) => `
      <button type="button" class="theme-card ${state.settings.theme === t.id ? 'is-selected' : ''}" data-theme-id="${t.id}">
        <div class="theme-swatches">
          ${t.swatches.map((hex) => `<span class="theme-swatch" style="background:${hex};"></span>`).join('')}
        </div>
        <strong>${t.name}</strong>
        <span>${t.desc}</span>
      </button>
    `
  ).join('');

  grid.querySelectorAll('.theme-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settings.theme = btn.dataset.themeId;
      state.settings.customAccent = '';
      applyTheme(state.settings);
      persist(false);
      renderThemeStudio();
    });
  });

  const swatches = $('accentSwatches');
  swatches.innerHTML = ACCENT_SWATCHES.map(
    (hex) => `<button type="button" class="accent-dot" style="background:${hex};" data-accent="${hex}" aria-label="Accent ${hex}"></button>`
  ).join('');
  swatches.querySelectorAll('.accent-dot').forEach((dot) => {
    dot.addEventListener('click', () => {
      state.settings.customAccent = dot.dataset.accent;
      $('accentPicker').value = dot.dataset.accent;
      applyTheme(state.settings);
      persist(false);
    });
  });

  $('accentPicker').value =
    state.settings.customAccent ||
    getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() ||
    '#E68A4C';

  $('fontSansBtn').classList.toggle('is-active', state.settings.headingFont !== 'serif');
  $('fontSerifBtn').classList.toggle('is-active', state.settings.headingFont === 'serif');
}

function renderChat() {
  const hasKey = Boolean(state.settings.geminiApiKey?.trim());
  $('kittyOfflineBanner').style.display = hasKey ? 'none' : 'flex';

  const box = $('chatMessages');
  if (!state.chatHistory.length) {
    state.chatHistory = [
      {
        role: 'kitty',
        text: 'Meow! I’m Kitty, your cozy planning buddy. Need help sorting your Rule of 3, splitting a big task, or shaking off a lazy afternoon?',
      },
    ];
  }
  box.innerHTML = state.chatHistory
    .map(
      (m) =>
        `<div class="chat-bubble ${m.role === 'user' ? 'is-user' : 'is-kitty'}">${escapeHtml(m.text)}</div>`
    )
    .join('');
  box.scrollTop = box.scrollHeight;
}

function switchTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.view-panel').forEach((p) => p.classList.remove('is-active'));
  if (tab === 'today') $('viewToday').classList.add('is-active');
  if (tab === 'calendar') {
    $('viewCalendar').classList.add('is-active');
    calendarView.render(selectedDate);
  }
  if (tab === 'focus') {
    $('viewFocus').classList.add('is-active');
    focusTimer.render(ensureDay(state, toDateKey()).focusMinutes);
  }

  document.querySelectorAll('.nav-btn[data-tab]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.tab === tab);
  });
}

function renderAll() {
  renderDateStrip();
  renderToday();
  if (activeTab === 'calendar') calendarView.render(selectedDate);
  focusTimer.render(ensureDay(state, toDateKey()).focusMinutes);
}

// Initialize Controllers
const calendarView = new CalendarView(
  {
    title: $('calTitle'),
    grid: $('calGrid'),
    weekBtn: $('calWeekBtn'),
    monthBtn: $('calMonthBtn'),
    agendaIllustration: $('calAgendaIllustration'),
    agendaTitle: $('calAgendaTitle'),
    agendaMeta: $('calAgendaMeta'),
    agendaList: $('calAgendaList'),
    openTodayBtn: $('calOpenTodayBtn'),
  },
  () => state,
  (newDate) => {
    selectedDate = newDate;
    renderDateStrip();
    renderToday();
  },
  (jumpDate) => {
    selectedDate = jumpDate;
    switchTab('today');
    renderAll();
  }
);

const focusTimer = new FocusTimer(
  {
    digits: $('timerDigits'),
    phase: $('timerPhase'),
    progress: $('timerProgress'),
    playBtn: $('timerPlayBtn'),
    focusTotal: $('timerFocusTotal'),
    sessionsEl: $('timerSessions'),
    mascotHint: $('focusMascotHint'),
    presetBtns: document.querySelectorAll('[data-preset]'),
    ambientBtns: document.querySelectorAll('[data-ambient]'),
  },
  (mins) => {
    const todayDay = ensureDay(state, toDateKey());
    todayDay.focusMinutes = (todayDay.focusMinutes || 0) + mins;
    persist(false);
    focusTimer.render(todayDay.focusMinutes);
  },
  (msg) => showToast(msg)
);

const dayWrap = new DayWrapController(
  {
    overlay: $('dayWrapOverlay'),
    date: $('dwDate'),
    ring: $('dwRingFill'),
    scoreText: $('dwScoreText'),
    badge: $('dwBadge'),
    priorities: $('dwPriorities'),
    blocks: $('dwBlocks'),
    focus: $('dwFocus'),
    category: $('dwCategory'),
    quote: $('dwQuote'),
    insight: $('dwInsight'),
    stamp: $('dwStamp'),
    aiBtn: $('dwAiBtn'),
    archive: $('dwArchive'),
  },
  () => state,
  (reRender) => persist(reRender)
);

// Event Delegation for Priorities & To Do Lists
async function handleListClick(e) {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const { action, list, id, sub } = btn.dataset;
  const day = ensureDay(state, selectedDate);
  const arr = day[list];
  if (!Array.isArray(arr)) return;
  const item = arr.find((i) => i.id === id);
  if (!item) return;

  if (action === 'toggle') {
    item.done = !item.done;
    if (item.done) {
      audio.playScratch();
      mascot.trigger('celebrate', 'Nice paw-work! One more checked off ✨', 2400);
    }
    persist();
  } else if (action === 'toggle-sub') {
    const st = (item.subtasks || []).find((s) => s.id === sub);
    if (st) {
      st.done = !st.done;
      if (st.done) audio.playScratch();
      persist();
    }
  } else if (action === 'delete') {
    const snapshot = JSON.parse(JSON.stringify(day));
    day[list] = arr.filter((i) => i.id !== id);
    persist();
    showToast('Task removed', 'Undo', () => {
      state.days[selectedDate] = snapshot;
      persist();
    });
  } else if (action === 'breakdown') {
    btn.classList.add('is-spinning');
    try {
      const res = await generateSubtasks(state, item.text);
      item.subtasks = res.subtasks.map((txt) => ({ id: uid('s'), text: txt, done: false }));
      persist();
      showToast(res.offline ? 'Added cozy starter steps (offline)' : 'Task split into small steps!');
    } catch (err) {
      showToast(err.message);
    } finally {
      btn.classList.remove('is-spinning');
    }
  }
}

$('priorityList').addEventListener('click', handleListClick);
$('todoList').addEventListener('click', handleListClick);

// Add Priority
$('priorityForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const txt = $('priorityInput').value.trim();
  if (!txt) return;
  const day = ensureDay(state, selectedDate);
  if (day.topPriorities.length >= 3) {
    showToast('Rule of 3 is full — finish or remove one first.');
    return;
  }
  day.topPriorities.push({ id: uid('p'), text: txt, done: false, category: 'deep', subtasks: [] });
  $('priorityInput').value = '';
  persist();
});

// Add To Do Task
$('todoForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const txt = $('todoInput').value.trim();
  if (!txt) return;
  const day = ensureDay(state, selectedDate);
  day.tasks.push({
    id: uid('t'),
    text: txt,
    done: false,
    category: $('todoCatSelect').value || 'personal',
    subtasks: [],
  });
  $('todoInput').value = '';
  persist();
});

// Move Unfinished to Tomorrow
$('moveTomorrowBtn').addEventListener('click', () => {
  const fromKey = selectedDate;
  const tomorrowKey = addDays(fromKey, 1);
  const fromDay = ensureDay(state, fromKey);
  const toDay = ensureDay(state, tomorrowKey);

  const prevFrom = JSON.parse(JSON.stringify(fromDay));
  const prevTo = JSON.parse(JSON.stringify(toDay));

  const movingP = fromDay.topPriorities.filter((i) => !i.done);
  const movingT = fromDay.tasks.filter((i) => !i.done);
  if (!movingP.length && !movingT.length) return;

  fromDay.topPriorities = fromDay.topPriorities.filter((i) => i.done);
  fromDay.tasks = fromDay.tasks.filter((i) => i.done);
  toDay.tasks.push(...movingP.map((i) => ({ ...i })), ...movingT.map((i) => ({ ...i })));

  persist();
  showToast(`Moved ${movingP.length + movingT.length} unfinished item(s) to ${formatReadableDate(tomorrowKey)}`, 'Undo', () => {
    state.days[fromKey] = prevFrom;
    state.days[tomorrowKey] = prevTo;
    persist();
  });
});

// Starter banner Keep / Clear
$('dismissStarterBtn').addEventListener('click', () => {
  state.hasStarterData = false;
  persist();
});

$('clearStarterBtn').addEventListener('click', () => {
  const snapshot = JSON.parse(JSON.stringify(state.days[toDateKey()] || createEmptyDay()));
  state.days[toDateKey()] = createEmptyDay();
  state.hasStarterData = false;
  persist();
  showToast('Starter items cleared — clean slate!', 'Undo', () => {
    state.days[toDateKey()] = snapshot;
    persist();
  });
});

// Timeline block interactions
$('timelineList').addEventListener('click', (e) => {
  const delBtn = e.target.closest('[data-block-delete]');
  const day = ensureDay(state, selectedDate);
  if (delBtn) {
    e.stopPropagation();
    const bid = delBtn.dataset.blockDelete;
    day.blocks = day.blocks.filter((b) => b.id !== bid);
    persist();
    return;
  }
  const card = e.target.closest('[data-block-toggle]');
  if (card) {
    const blk = day.blocks.find((b) => b.id === card.dataset.blockToggle);
    if (blk) {
      blk.done = !blk.done;
      if (blk.done) {
        audio.playScratch();
        mascot.trigger('celebrate', 'Time block complete! Purr-fect rhythm.', 2200);
      }
      persist();
    }
  }
});

// Add Time Block Modal
$('openBlockModalBtn').addEventListener('click', () => openOverlay('blockDrawer'));
$('blockForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = $('blockTitleInput').value.trim();
  const start = $('blockStartInput').value;
  const end = $('blockEndInput').value;
  const category = $('blockCatSelect').value;
  if (!title || !start || !end) return;
  const day = ensureDay(state, selectedDate);
  day.blocks.push({ id: uid('b'), start, end, title, category, done: false });
  $('blockTitleInput').value = '';
  closeOverlay('blockDrawer');
  persist();
  showToast('Time block added!');
});

// End of Day Note auto-save
$('dayNoteInput').addEventListener('input', (e) => {
  const day = ensureDay(state, selectedDate);
  day.note = e.target.value;
  saveState(state);
});

// Bottom Navigation
document.querySelectorAll('.nav-btn[data-tab]').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// Kitty AI Triggers (Mascot Footer + Bottom Bar Ask Kitty Button)
function triggerKittyChat() {
  audio.playMeow();
  mascot.trigger('chat', 'Mrrp! Opening Kitty Chat…', 1800);
  renderChat();
  openOverlay('kittyDrawer');
}

$('askKittyBtn').addEventListener('click', triggerKittyChat);
$('mascotFooterCard').addEventListener('click', triggerKittyChat);
$('mascotFooterCard').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    triggerKittyChat();
  }
});

// Kitty Chat Form & Chips
async function sendChatPrompt(text) {
  const clean = text.trim();
  if (!clean) return;
  state.chatHistory.push({ role: 'user', text: clean });
  $('chatInput').value = '';
  renderChat();

  const sendBtn = $('chatSendBtn');
  sendBtn.disabled = true;
  state.chatHistory.push({ role: 'kitty', text: 'Thinking…' });
  renderChat();

  try {
    const res = await askKitty(state, selectedDate, clean);
    state.chatHistory.pop();
    state.chatHistory.push({ role: 'kitty', text: res.text });
  } catch (err) {
    state.chatHistory.pop();
    state.chatHistory.push({ role: 'kitty', text: `Oops, couldn’t reach Gemini: ${err.message}` });
  } finally {
    sendBtn.disabled = false;
    saveState(state);
    renderChat();
  }
}

$('chatForm').addEventListener('submit', (e) => {
  e.preventDefault();
  sendChatPrompt($('chatInput').value);
});

document.querySelectorAll('.prompt-chip').forEach((chip) => {
  chip.addEventListener('click', () => sendChatPrompt(chip.dataset.chip));
});

$('openAiSettingsLink').addEventListener('click', () => {
  closeOverlay('kittyDrawer');
  openOverlay('settingsDrawer');
  $('geminiKeyInput').focus();
});

$('chatMagicShortcutBtn').addEventListener('click', () => {
  closeOverlay('kittyDrawer');
  openOverlay('magicDrawer');
});

// Magic Fill Smart Day Planner
$('openMagicBtn').addEventListener('click', () => {
  $('magicPreviewWrap').hidden = true;
  openOverlay('magicDrawer');
});

$('magicGenerateBtn').addEventListener('click', async () => {
  const raw = $('magicTextarea').value.trim();
  if (!raw) {
    showToast('Type a few plans first so Kitty can sort them!');
    return;
  }
  const btn = $('magicGenerateBtn');
  btn.disabled = true;
  btn.textContent = 'Sorting…';
  try {
    const plan = await generateMagicFill(state, raw);
    pendingMagicPlan = plan;
    $('magicPreviewBanner').textContent = plan.offline
      ? 'Offline preview ready — add a Gemini API key in Settings for smarter AI scheduling.'
      : 'AI schedule ready! Review before applying.';
    $('magicPreviewPriorities').innerHTML = plan.topPriorities.length
      ? plan.topPriorities.map((p) => `<li>${escapeHtml(p)}</li>`).join('')
      : '<li>No top priorities detected.</li>';
    $('magicPreviewBlocks').innerHTML = plan.timeBlocks.length
      ? plan.timeBlocks
          .map((b) => `<li><strong>${b.start}–${b.end}</strong> · ${escapeHtml(b.title)} <span class="cat-tag ${(CATEGORIES[b.category] || CATEGORIES.deep).className}">${(CATEGORIES[b.category] || CATEGORIES.deep).label}</span></li>`)
          .join('')
      : '<li>No time blocks generated.</li>';
    $('magicPreviewWrap').hidden = false;
  } catch (err) {
    showToast(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Preview Schedule';
  }
});

$('magicCancelBtn').addEventListener('click', () => {
  $('magicPreviewWrap').hidden = true;
});

$('magicApplyBtn').addEventListener('click', () => {
  if (!pendingMagicPlan) return;
  const day = ensureDay(state, selectedDate);
  const existingP = day.topPriorities.length;
  pendingMagicPlan.topPriorities.slice(0, Math.max(0, 3 - existingP)).forEach((txt) => {
    day.topPriorities.push({ id: uid('p'), text: txt, done: false, category: 'deep', subtasks: [] });
  });
  pendingMagicPlan.timeBlocks.forEach((b) => {
    day.blocks.push({ id: uid('b'), ...b, done: false });
  });
  state.hasStarterData = false;
  pendingMagicPlan = null;
  $('magicTextarea').value = '';
  $('magicPreviewWrap').hidden = true;
  closeOverlay('magicDrawer');
  persist();
  mascot.trigger('celebrate', 'Magic Fill applied! Ready for a calm day.', 2500);
  showToast('Added your planned priorities & time blocks!');
});

// Calendar Controls
$('calWeekBtn').addEventListener('click', () => calendarView.setMode('week'));
$('calMonthBtn').addEventListener('click', () => calendarView.setMode('month'));
$('calPrevBtn').addEventListener('click', () => calendarView.shift(-1));
$('calNextBtn').addEventListener('click', () => calendarView.shift(1));
$('calTodayBtn').addEventListener('click', () => calendarView.jumpToday());

// Focus Timer Controls
document.querySelectorAll('[data-preset]').forEach((btn) => {
  btn.addEventListener('click', () => focusTimer.selectPreset(btn.dataset.preset));
});
$('timerPlayBtn').addEventListener('click', () => focusTimer.toggle());
$('timerResetBtn').addEventListener('click', () => focusTimer.reset());
$('timerSkipBtn').addEventListener('click', () => focusTimer.skipPhase());
document.querySelectorAll('[data-ambient]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!state.settings.soundEnabled && btn.dataset.ambient !== 'off') {
      state.settings.soundEnabled = true;
      syncSoundUI();
      saveState(state);
    }
    focusTimer.setAmbient(btn.dataset.ambient);
  });
});

// Top Bar Buttons
$('soundToggleBtn').addEventListener('click', () => {
  state.settings.soundEnabled = !state.settings.soundEnabled;
  syncSoundUI();
  saveState(state);
  showToast(state.settings.soundEnabled ? 'Sound On' : 'Muted');
});

$('themeBtn').addEventListener('click', () => {
  renderThemeStudio();
  openOverlay('themeDrawer');
});

$('settingsBtn').addEventListener('click', () => {
  $('geminiKeyInput').value = state.settings.geminiApiKey || '';
  $('geminiModelInput').value = state.settings.activeModel || 'gemini-helium';
  $('aiStatusBanner').hidden = true;
  syncSoundUI();
  syncSplashUI();
  openOverlay('settingsDrawer');
});

// Close buttons & backdrop clicks
document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => closeOverlay(btn.dataset.close));
});
document.querySelectorAll('.overlay-backdrop').forEach((overlay) => {
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeOverlay(overlay.id);
  });
});

// Theme Studio Custom Accent & Font
$('accentPicker').addEventListener('input', (e) => {
  state.settings.customAccent = e.target.value;
  applyTheme(state.settings);
  saveState(state);
});

$('resetAccentBtn').addEventListener('click', () => {
  state.settings.customAccent = '';
  applyTheme(state.settings);
  saveState(state);
  renderThemeStudio();
});

$('fontSansBtn').addEventListener('click', () => {
  state.settings.headingFont = 'sans';
  applyTheme(state.settings);
  saveState(state);
  renderThemeStudio();
});

$('fontSerifBtn').addEventListener('click', () => {
  state.settings.headingFont = 'serif';
  applyTheme(state.settings);
  saveState(state);
  renderThemeStudio();
});

// Settings Controls
$('settingSoundToggle').addEventListener('click', () => {
  state.settings.soundEnabled = !state.settings.soundEnabled;
  syncSoundUI();
  saveState(state);
});

$('settingSplashToggle').addEventListener('click', () => {
  state.settings.showSplash = !state.settings.showSplash;
  syncSplashUI();
  saveState(state);
});

function showSplash() {
  $('splashOverlay').classList.remove('is-hidden');
  $('splashOverlay').setAttribute('aria-hidden', 'false');
}

$('replaySplashBtn').addEventListener('click', () => {
  closeOverlay('settingsDrawer');
  showSplash();
});

$('splashStartBtn').addEventListener('click', () => {
  audio.ensureContext();
  state.settings.seenSplash = true;
  saveState(state);
  $('splashOverlay').classList.add('is-hidden');
  $('splashOverlay').setAttribute('aria-hidden', 'true');
});

$('saveAiBtn').addEventListener('click', () => {
  state.settings.geminiApiKey = $('geminiKeyInput').value.trim();
  state.settings.activeModel = $('geminiModelInput').value.trim() || 'gemini-helium';
  saveState(state);
  renderChat();
  const b = $('aiStatusBanner');
  b.className = 'status-banner is-ok';
  b.textContent = state.settings.geminiApiKey
    ? `Saved! Using ${state.settings.activeModel}.`
    : 'Saved offline mode (no key stored).';
  b.hidden = false;
});

$('clearKeyBtn').addEventListener('click', () => {
  $('geminiKeyInput').value = '';
  state.settings.geminiApiKey = '';
  saveState(state);
  renderChat();
  const b = $('aiStatusBanner');
  b.className = 'status-banner';
  b.textContent = 'API key removed. Daynest is now in offline mode.';
  b.hidden = false;
});

$('testAiBtn').addEventListener('click', async () => {
  const key = $('geminiKeyInput').value.trim();
  const model = $('geminiModelInput').value.trim() || 'gemini-helium';
  const b = $('aiStatusBanner');
  b.hidden = false;
  if (!key) {
    b.className = 'status-banner is-err';
    b.textContent = 'Paste a Gemini API key first to test the connection.';
    return;
  }
  b.className = 'status-banner';
  b.textContent = `Testing connection to ${model}…`;
  try {
    const reply = await testGeminiConnection(key, model);
    b.className = 'status-banner is-ok';
    b.textContent = `Connected! Model replied: “${reply.slice(0, 60)}”`;
  } catch (err) {
    b.className = 'status-banner is-err';
    b.textContent = err.message;
  }
});

// Export / Import JSON
$('exportJsonBtn').addEventListener('click', () => {
  const blob = new Blob([exportBackupJSON(state)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `daynest-backup-${toDateKey()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Backup JSON downloaded!');
});

$('importJsonBtn').addEventListener('click', () => $('importFileInput').click());
$('importFileInput').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    state = parseImportJSON(text, state);
    applyTheme(state.settings);
    syncSoundUI();
    syncSplashUI();
    persist();
    showToast('Backup restored successfully!');
  } catch (err) {
    showToast(`Import failed: ${err.message}`);
  } finally {
    e.target.value = '';
  }
});

$('wipeDayBtn').addEventListener('click', () => {
  const snapshot = JSON.parse(JSON.stringify(ensureDay(state, selectedDate)));
  state.days[selectedDate] = createEmptyDay();
  closeOverlay('settingsDrawer');
  persist();
  showToast('Cleared selected day', 'Undo', () => {
    state.days[selectedDate] = snapshot;
    persist();
  });
});

// Day Wrap Controls
$('endDayBtn').addEventListener('click', () => dayWrap.openForDate(selectedDate));
$('openArchiveBtn').addEventListener('click', () => {
  closeOverlay('settingsDrawer');
  dayWrap.openForDate(selectedDate);
});
$('dwCloseBtn').addEventListener('click', () => dayWrap.close());
$('dwAiBtn').addEventListener('click', () => dayWrap.fetchInsight());
$('dwDownloadBtn').addEventListener('click', () => dayWrap.downloadAsImage());
$('dayWrapOverlay').addEventListener('click', (e) => {
  if (e.target === $('dayWrapOverlay')) dayWrap.close();
});

// Boot Sequence
applyTheme(state.settings);
syncSoundUI();
syncSplashUI();
mascot.mount($('mascotFooterSlot'), $('focusMascotSlot'), $('mascotBubble'));
renderAll();

if (state.settings.showSplash) {
  showSplash();
}

// Keep sleepy cat mood synced with local time
setInterval(() => mascot.refresh(), 60000);

// Register Service Worker for installable offline PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
