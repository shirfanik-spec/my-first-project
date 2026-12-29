/* Daynest — Calendar Tab (Week / Month Toggle, Paw-Print Completion Stamps & Desk Calendar SVG) */

import {
  CATEGORIES,
  ensureDay,
  formatReadableDate,
  hasCompletedOnDate,
  parseDateKey,
  toDateKey,
} from './storage.js';

const PAW_SVG = `
  <svg class="cal-paw" viewBox="0 0 24 24" aria-label="Completed tasks">
    <ellipse cx="12" cy="15.5" rx="5.2" ry="4.4"/>
    <circle cx="6.2" cy="10.2" r="2.2"/>
    <circle cx="10" cy="6.8" r="2.2"/>
    <circle cx="14.5" cy="6.8" r="2.2"/>
    <circle cx="18" cy="10.4" r="2.2"/>
  </svg>
`;

function buildDeskCalendarSVG(dayNum, monthShort) {
  return `
    <svg class="desk-cal-svg" viewBox="0 0 80 80" aria-hidden="true">
      <!-- Wooden stand shadow -->
      <path d="M12 68 L68 68 L62 18 L18 18 Z" fill="var(--surface-alt)" stroke="var(--border)" stroke-width="1.8" stroke-linejoin="round"/>
      <!-- Paper page -->
      <rect x="14" y="20" width="52" height="46" rx="8" fill="var(--surface)" stroke="var(--border)" stroke-width="1.8"/>
      <!-- Top terracotta header band -->
      <path d="M14 28 C14 23.6 17.6 20 22 20 L58 20 C62.4 20 66 23.6 66 28 L66 36 L14 36 Z" fill="var(--accent)" stroke="var(--border)" stroke-width="1.8"/>
      <!-- Spiral rings -->
      <rect x="24" y="13" width="5" height="12" rx="2.5" fill="var(--surface)" stroke="var(--border)" stroke-width="1.6"/>
      <rect x="51" y="13" width="5" height="12" rx="2.5" fill="var(--surface)" stroke="var(--border)" stroke-width="1.6"/>
      <!-- Month & Date -->
      <text x="40" y="31.5" text-anchor="middle" font-family="var(--font-heading)" font-size="9.5" font-weight="700" fill="var(--accent-ink)">${monthShort.toUpperCase()}</text>
      <text x="40" y="57" text-anchor="middle" font-family="var(--font-heading)" font-size="22" font-weight="700" fill="var(--ink)">${dayNum}</text>
      <!-- Tiny sage sprout doodle -->
      <circle cx="66" cy="64" r="3" fill="var(--sage)" stroke="var(--border)" stroke-width="1.2"/>
    </svg>
  `;
}

export class CalendarView {
  constructor(elements, getState, onSelectDate, onOpenInToday) {
    this.el = elements;
    this.getState = getState;
    this.onSelectDate = onSelectDate;
    this.onOpenInToday = onOpenInToday;
    this.mode = 'month'; // 'week' | 'month'
    this.cursor = new Date();
  }

  setMode(mode) {
    this.mode = mode === 'week' ? 'week' : 'month';
    this.render(this.getActiveDate());
  }

  shift(dir) {
    if (this.mode === 'week') {
      this.cursor.setDate(this.cursor.getDate() + dir * 7);
    } else {
      this.cursor.setMonth(this.cursor.getMonth() + dir);
    }
    this.render(this.getActiveDate());
  }

  jumpToday() {
    this.cursor = new Date();
    const today = toDateKey();
    this.onSelectDate(today);
    this.render(today);
  }

  getActiveDate() {
    return this.lastSelectedKey || toDateKey();
  }

  render(selectedKey) {
    this.lastSelectedKey = selectedKey;
    const state = this.getState();
    const todayKey = toDateKey();

    // Update segmented buttons
    this.el.weekBtn.classList.toggle('is-active', this.mode === 'week');
    this.el.monthBtn.classList.toggle('is-active', this.mode === 'month');

    const monthLabel = this.cursor.toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    });
    this.el.title.textContent = monthLabel;

    let cells = [];
    if (this.mode === 'week') {
      const start = new Date(this.cursor.getFullYear(), this.cursor.getMonth(), this.cursor.getDate());
      start.setDate(start.getDate() - start.getDay());
      for (let i = 0; i < 7; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        cells.push({ date: d, outside: false });
      }
    } else {
      const year = this.cursor.getFullYear();
      const month = this.cursor.getMonth();
      const first = new Date(year, month, 1);
      const startDay = first.getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const totalCells = Math.ceil((startDay + daysInMonth) / 7) * 7;

      for (let i = 0; i < totalCells; i++) {
        const d = new Date(year, month, 1 - startDay + i);
        cells.push({ date: d, outside: d.getMonth() !== month });
      }
    }

    this.el.grid.innerHTML = cells
      .map(({ date, outside }) => {
        const key = toDateKey(date);
        const hasPaw = hasCompletedOnDate(state, key);
        const cls = [
          'cal-cell',
          outside ? 'is-outside' : '',
          key === todayKey ? 'is-today' : '',
          key === selectedKey ? 'is-selected' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return `
          <button type="button" class="${cls}" data-date="${key}" aria-label="${formatReadableDate(key)}${hasPaw ? ', tasks completed' : ''}">
            <span>${date.getDate()}</span>
            ${hasPaw ? PAW_SVG : ''}
          </button>
        `;
      })
      .join('');

    this.el.grid.querySelectorAll('.cal-cell').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.date;
        this.cursor = parseDateKey(key);
        this.onSelectDate(key);
        this.render(key);
      });
    });

    this.renderAgenda(state, selectedKey);
  }

  renderAgenda(state, key) {
    const dt = parseDateKey(key);
    const day = ensureDay(state, key);
    const monthShort = dt.toLocaleDateString(undefined, { month: 'short' });

    this.el.agendaIllustration.innerHTML = buildDeskCalendarSVG(dt.getDate(), monthShort);
    this.el.agendaTitle.textContent = formatReadableDate(key);

    const itemsCount =
      day.topPriorities.length + day.tasks.length + day.blocks.length;
    this.el.agendaMeta.textContent =
      day.focusMinutes > 0
        ? `${itemsCount} items · ${day.focusMinutes}m focus`
        : `${itemsCount} items scheduled`;

    const bullets = [];
    day.blocks
      .slice()
      .sort((a, b) => a.start.localeCompare(b.start))
      .forEach((b) => {
        const cat = CATEGORIES[b.category]?.label || 'Block';
        bullets.push({
          text: `${b.start}–${b.end}  ${b.title} (${cat})`,
          cls: b.done ? 'is-done' : '',
        });
      });

    day.topPriorities.forEach((p) => {
      bullets.push({
        text: `Priority: ${p.text}`,
        cls: p.done ? 'is-done' : '',
      });
    });

    day.tasks.forEach((t) => {
      bullets.push({
        text: t.text,
        cls: t.done ? 'is-done' : 'is-sage',
      });
    });

    if (!bullets.length) {
      this.el.agendaList.innerHTML = `<li class="empty-hint">A wide-open, peaceful day. Tap below to plan something cozy!</li>`;
    } else {
      this.el.agendaList.innerHTML = bullets
        .map(
          (b) => `
            <li class="cal-bullet-item">
              <span class="cal-bullet-dot ${b.cls}" aria-hidden="true"></span>
              <span class="${b.cls === 'is-done' ? 'task-text' : ''}" style="${b.cls === 'is-done' ? 'text-decoration:line-through;opacity:0.68;' : ''}">${escapeHtml(b.text)}</span>
            </li>
          `
        )
        .join('');
    }

    this.el.openTodayBtn.onclick = () => this.onOpenInToday(key);
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
