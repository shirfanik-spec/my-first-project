/* Daynest — Date-Keyed localStorage Persistence, Streak & JSON Backup */

const STORAGE_KEY = 'daynest_v1';

export const CATEGORIES = {
  deep: { label: 'Deep Work', className: 'cat-deep' },
  study: { label: 'Study', className: 'cat-study' },
  creative: { label: 'Creative', className: 'cat-creative' },
  personal: { label: 'Personal', className: 'cat-personal' },
  rest: { label: 'Rest', className: 'cat-rest' },
};

export const DEFAULT_SETTINGS = {
  theme: 'daynest',
  customAccent: '',
  headingFont: 'sans',
  soundEnabled: true,
  showSplash: false,
  seenSplash: false,
  geminiApiKey: '',
  activeModel: 'gemini-helium',
};

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function toDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(key, delta) {
  const dt = parseDateKey(key);
  dt.setDate(dt.getDate() + delta);
  return toDateKey(dt);
}

export function formatReadableDate(key) {
  const dt = parseDateKey(key);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatLongDate(key) {
  const dt = parseDateKey(key);
  return dt.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function createEmptyDay() {
  return {
    topPriorities: [],
    tasks: [],
    blocks: [],
    note: '',
    focusMinutes: 0,
    dayWrap: null,
  };
}

function buildStarterState() {
  const today = toDateKey();
  const yesterday = addDays(today, -1);
  const twoDaysAgo = addDays(today, -2);

  return {
    version: 1,
    hasStarterData: true,
    settings: { ...DEFAULT_SETTINGS },
    chatHistory: [],
    days: {
      [today]: {
        topPriorities: [
          {
            id: uid('p'),
            text: 'Finish morning deep-work sprint',
            done: true,
            category: 'deep',
            subtasks: [
              { id: uid('s'), text: 'Silence phone for 25 minutes', done: true },
              { id: uid('s'), text: 'Ship the first rough draft', done: true },
            ],
          },
          {
            id: uid('p'),
            text: 'Outline tomorrow’s top goal',
            done: false,
            category: 'study',
            subtasks: [],
          },
          {
            id: uid('p'),
            text: 'Take a mindful afternoon walk',
            done: false,
            category: 'rest',
            subtasks: [],
          },
        ],
        tasks: [
          { id: uid('t'), text: 'Brew tea & hydrate', done: true, category: 'personal', subtasks: [] },
          { id: uid('t'), text: 'Tidy desk corner for 5 minutes', done: false, category: 'personal', subtasks: [] },
          { id: uid('t'), text: 'Sketch one cozy idea', done: false, category: 'creative', subtasks: [] },
        ],
        blocks: [
          { id: uid('b'), start: '09:00', end: '10:30', title: 'Focused Project Work', category: 'deep', done: true },
          { id: uid('b'), start: '11:00', end: '12:00', title: 'Reading & Notes', category: 'study', done: false },
          { id: uid('b'), start: '14:30', end: '15:15', title: 'Creative Sketchbook', category: 'creative', done: false },
          { id: uid('b'), start: '17:30', end: '18:00', title: 'Tea & Stretch Break', category: 'rest', done: false },
        ],
        note: 'Slow, steady focus beats frantic multitasking.',
        focusMinutes: 25,
        dayWrap: null,
      },
      [yesterday]: {
        topPriorities: [
          { id: uid('p'), text: 'Plan weekly study goals', done: true, category: 'study', subtasks: [] },
          { id: uid('p'), text: 'Clear inbox to zero', done: true, category: 'deep', subtasks: [] },
          { id: uid('p'), text: 'Stretch before dinner', done: false, category: 'rest', subtasks: [] },
        ],
        tasks: [
          { id: uid('t'), text: 'Water the balcony plants', done: true, category: 'personal', subtasks: [] },
          { id: uid('t'), text: 'Journal 3 quick wins', done: true, category: 'creative', subtasks: [] },
        ],
        blocks: [
          { id: uid('b'), start: '09:30', end: '11:00', title: 'Weekly Planning', category: 'deep', done: true },
          { id: uid('b'), start: '16:00', end: '16:45', title: 'Light Reading', category: 'study', done: true },
        ],
        note: 'Felt calm wrapping up on time with warm tea.',
        focusMinutes: 50,
        dayWrap: {
          dateKey: yesterday,
          score: 82,
          badge: 'Deep Flow',
          prioritiesHit: 2,
          prioritiesTotal: 3,
          blocksDone: 2,
          blocksTotal: 2,
          focusMinutes: 50,
          topCategory: 'Deep Work',
          note: 'Felt calm wrapping up on time with warm tea.',
          aiInsight: 'You protected your morning focus and kept a steady rhythm all afternoon. Tomorrow, start with one tiny warm-up task to carry this momentum forward.',
          stampedAt: parseDateKey(yesterday).toISOString(),
        },
      },
      [twoDaysAgo]: {
        topPriorities: [
          { id: uid('p'), text: 'Reset workspace & notes', done: true, category: 'personal', subtasks: [] },
        ],
        tasks: [
          { id: uid('t'), text: 'Evening walk', done: true, category: 'rest', subtasks: [] },
        ],
        blocks: [
          { id: uid('b'), start: '10:00', end: '11:00', title: 'Desk Reset', category: 'personal', done: true },
        ],
        note: 'Fresh slate ready for the week ahead.',
        focusMinutes: 25,
        dayWrap: null,
      },
    },
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = buildStarterState();
      saveState(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw);
    return {
      version: 1,
      hasStarterData: Boolean(parsed.hasStarterData),
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      chatHistory: Array.isArray(parsed.chatHistory) ? parsed.chatHistory.slice(-24) : [],
      days: parsed.days && typeof parsed.days === 'object' ? parsed.days : {},
    };
  } catch (err) {
    console.warn('Could not read Daynest state, using starter plan:', err);
    return buildStarterState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Could not save Daynest state:', err);
  }
}

export function ensureDay(state, key) {
  if (!state.days[key]) {
    state.days[key] = createEmptyDay();
  }
  const day = state.days[key];
  if (!Array.isArray(day.topPriorities)) day.topPriorities = [];
  if (!Array.isArray(day.tasks)) day.tasks = [];
  if (!Array.isArray(day.blocks)) day.blocks = [];
  if (typeof day.note !== 'string') day.note = '';
  if (typeof day.focusMinutes !== 'number') day.focusMinutes = 0;
  return day;
}

export function hasCompletedOnDate(state, key) {
  const day = state.days[key];
  if (!day) return false;
  return (
    day.topPriorities.some((i) => i.done) ||
    day.tasks.some((i) => i.done) ||
    day.blocks.some((i) => i.done)
  );
}

export function computeStreak(state) {
  const today = toDateKey();
  let cursor = hasCompletedOnDate(state, today) ? today : addDays(today, -1);
  let streak = 0;
  while (hasCompletedOnDate(state, cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
    if (streak > 3650) break;
  }
  return streak;
}

export function computeDayStats(state, key) {
  const day = ensureDay(state, key);
  const pTotal = day.topPriorities.length;
  const pDone = day.topPriorities.filter((i) => i.done).length;
  const tTotal = day.tasks.length;
  const tDone = day.tasks.filter((i) => i.done).length;
  const bTotal = day.blocks.length;
  const bDone = day.blocks.filter((i) => i.done).length;

  const totalItems = pTotal + tTotal;
  const totalDone = pDone + tDone;
  const checklistPct = totalItems > 0 ? Math.round((totalDone / totalItems) * 100) : 0;

  // Weighted Day Score (0-100)
  let weightSum = 0;
  let scoreAcc = 0;
  if (pTotal > 0) {
    weightSum += 45;
    scoreAcc += (pDone / pTotal) * 45;
  }
  if (tTotal > 0) {
    weightSum += 30;
    scoreAcc += (tDone / tTotal) * 30;
  }
  if (bTotal > 0) {
    weightSum += 15;
    scoreAcc += (bDone / bTotal) * 15;
  }
  // Focus bonus up to 10 pts (50m = full bonus)
  const focusScore = Math.min(1, (day.focusMinutes || 0) / 50) * 10;
  const rawScore = weightSum > 0 ? (scoreAcc / weightSum) * 90 + focusScore : focusScore;
  const score = Math.round(Math.min(100, Math.max(0, rawScore)));

  const badge = score >= 75 ? 'Deep Flow' : score >= 40 ? 'Steady Progress' : 'Rest & Reset';

  // Top category by count across completed/active items
  const catCounts = {};
  [...day.topPriorities, ...day.tasks, ...day.blocks].forEach((item) => {
    const cat = item.category || 'personal';
    catCounts[cat] = (catCounts[cat] || 0) + (item.done ? 2 : 1);
  });
  let topCatKey = 'personal';
  let best = 0;
  Object.entries(catCounts).forEach(([k, v]) => {
    if (v > best) {
      best = v;
      topCatKey = k;
    }
  });
  const topCategory = best > 0 ? (CATEGORIES[topCatKey]?.label || 'Personal') : 'Rest';

  return {
    dateKey: key,
    prioritiesHit: pDone,
    prioritiesTotal: pTotal,
    tasksDone: tDone,
    tasksTotal: tTotal,
    blocksDone: bDone,
    blocksTotal: bTotal,
    totalItems,
    totalDone,
    checklistPct,
    focusMinutes: day.focusMinutes || 0,
    score,
    badge,
    topCategory,
    note: day.note || '',
  };
}

export function getArchiveCards(state) {
  return Object.values(state.days)
    .filter((d) => d && d.dayWrap)
    .map((d) => d.dayWrap)
    .sort((a, b) => (a.dateKey < b.dateKey ? 1 : -1));
}

export function exportBackupJSON(state) {
  const payload = {
    app: 'Daynest',
    exportedAt: new Date().toISOString(),
    data: {
      ...state,
      // Exclude API key from exported backup for safety by default? Keep user note clear:
      settings: { ...state.settings, geminiApiKey: '' },
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function parseImportJSON(rawText, currentState) {
  const parsed = JSON.parse(rawText);
  const src = parsed.data && parsed.data.days ? parsed.data : parsed;
  if (!src || typeof src !== 'object' || !src.days || typeof src.days !== 'object') {
    throw new Error('This file does not look like a valid Daynest backup.');
  }
  return {
    version: 1,
    hasStarterData: false,
    settings: {
      ...DEFAULT_SETTINGS,
      ...(src.settings || {}),
      // Preserve locally saved API key so restoring data never wipes it
      geminiApiKey: currentState.settings.geminiApiKey || src.settings?.geminiApiKey || '',
    },
    chatHistory: Array.isArray(src.chatHistory) ? src.chatHistory.slice(-24) : [],
    days: src.days,
  };
}
