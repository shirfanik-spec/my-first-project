/* Daynest — Animated End-of-Day Evaluation Card ("Day Wrap"), Canvas PNG Export & Archive */

import { generateDayInsight } from './gemini.js';
import {
  computeDayStats,
  ensureDay,
  formatLongDate,
  formatReadableDate,
  getArchiveCards,
} from './storage.js';

const DW_RING_C = 2 * Math.PI * 39;

export class DayWrapController {
  constructor(elements, getState, saveAndNotify) {
    this.el = elements;
    this.getState = getState;
    this.saveAndNotify = saveAndNotify;
    this.currentCard = null;
  }

  openForDate(dateKey) {
    const state = this.getState();
    const stats = computeDayStats(state, dateKey);
    const day = ensureDay(state, dateKey);

    const existing = day.dayWrap;
    const card = {
      ...stats,
      aiInsight:
        existing && existing.note === stats.note && existing.score === stats.score
          ? existing.aiInsight
          : existing?.aiInsight || '',
      stampedAt: new Date().toISOString(),
    };
    day.dayWrap = card;
    this.saveAndNotify(false);
    this.displayCard(card);
  }

  openArchived(card) {
    this.displayCard(card);
  }

  displayCard(card) {
    this.currentCard = card;
    this.el.date.textContent = formatLongDate(card.dateKey);
    this.el.badge.textContent = card.badge;
    this.el.scoreText.textContent = `${card.score}%`;
    this.el.priorities.textContent = `${card.prioritiesHit}/${card.prioritiesTotal}`;
    this.el.blocks.textContent = `${card.blocksDone}/${card.blocksTotal}`;
    this.el.focus.textContent = `${card.focusMinutes}m`;
    this.el.category.textContent = card.topCategory;
    this.el.quote.textContent = card.note
      ? `“${card.note}”`
      : '“No reflection note today — rest well and start soft tomorrow.”';

    if (card.aiInsight) {
      this.el.insight.textContent = card.aiInsight;
      this.el.insight.hidden = false;
    } else {
      this.el.insight.hidden = true;
    }

    // Reset ring & stamp animations so opening always replays smoothly
    this.el.ring.setAttribute('stroke-dasharray', String(DW_RING_C));
    this.el.ring.style.strokeDashoffset = String(DW_RING_C);
    this.el.stamp.classList.remove('is-stamped');

    this.renderArchive();
    this.el.overlay.classList.add('is-open');
    this.el.overlay.setAttribute('aria-hidden', 'false');

    requestAnimationFrame(() => {
      const targetOffset = DW_RING_C * (1 - card.score / 100);
      setTimeout(() => {
        this.el.ring.style.strokeDashoffset = String(targetOffset);
        this.el.stamp.classList.add('is-stamped');
      }, 120);
    });
  }

  close() {
    this.el.overlay.classList.remove('is-open');
    this.el.overlay.setAttribute('aria-hidden', 'true');
  }

  async fetchInsight() {
    if (!this.currentCard) return;
    const btn = this.el.aiBtn;
    btn.disabled = true;
    btn.textContent = 'Thinking…';
    try {
      const res = await generateDayInsight(this.getState(), this.currentCard);
      this.currentCard.aiInsight = res.text;
      const state = this.getState();
      const day = ensureDay(state, this.currentCard.dateKey);
      day.dayWrap = { ...this.currentCard };
      this.saveAndNotify(false);

      this.el.insight.textContent = res.offline
        ? `${res.text} (Offline tip — add a Gemini key in Settings for personalized AI notes.)`
        : res.text;
      this.el.insight.hidden = false;
    } catch (err) {
      this.el.insight.textContent = `Could not reach Gemini: ${err.message}`;
      this.el.insight.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Get AI Insight';
    }
  }

  renderArchive() {
    const cards = getArchiveCards(this.getState());
    if (!cards.length) {
      this.el.archive.innerHTML = `<span class="empty-hint">Your evaluated cards will collect here.</span>`;
      return;
    }
    this.el.archive.innerHTML = cards
      .map(
        (c) => `
          <button type="button" class="archive-card" data-key="${c.dateKey}">
            <strong>${formatReadableDate(c.dateKey)}</strong>
            <span>${c.score}% · ${c.badge}</span>
          </button>
        `
      )
      .join('');
    this.el.archive.querySelectorAll('.archive-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const match = cards.find((c) => c.dateKey === btn.dataset.key);
        if (match) this.openArchived(match);
      });
    });
  }

  downloadAsImage() {
    if (!this.currentCard) return;
    const card = this.currentCard;
    const css = getComputedStyle(document.documentElement);
    const bg = css.getPropertyValue('--bg').trim() || '#FDF5D8';
    const surface = css.getPropertyValue('--surface').trim() || '#FFFDF5';
    const surfaceAlt = css.getPropertyValue('--surface-alt').trim() || '#F7D5B0';
    const surfaceSage = css.getPropertyValue('--surface-sage').trim() || '#ECE8C9';
    const accent = css.getPropertyValue('--accent').trim() || '#E68A4C';
    const ink = css.getPropertyValue('--ink').trim() || '#3D2B1F';
    const muted = css.getPropertyValue('--ink-muted').trim() || '#8C705D';
    const paw = css.getPropertyValue('--cat-paw').trim() || '#5B3D28';

    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');

    // Background
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1350);

    // Rounded card shell
    roundRect(ctx, 72, 72, 936, 1206, 48);
    ctx.fillStyle = surface;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Header
    ctx.fillStyle = ink;
    ctx.font = '700 48px "Fredoka", "Nunito", sans-serif';
    ctx.fillText('Daynest · Day Wrap', 132, 168);
    ctx.fillStyle = muted;
    ctx.font = '600 30px "Nunito", sans-serif';
    ctx.fillText(formatLongDate(card.dateKey), 132, 220);

    // Score hero box
    roundRect(ctx, 132, 272, 816, 250, 34);
    ctx.fillStyle = surfaceAlt;
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Ring
    const cx = 278;
    const cy = 397;
    ctx.beginPath();
    ctx.arc(cx, cy, 86, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 22;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 86, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * card.score) / 100);
    ctx.strokeStyle = accent;
    ctx.lineCap = 'round';
    ctx.lineWidth = 22;
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.font = '700 54px "Fredoka", "Nunito", sans-serif';
    ctx.fillText(`${card.score}%`, cx, cy + 19);

    ctx.textAlign = 'left';
    roundRect(ctx, 412, 336, 360, 62, 31);
    ctx.fillStyle = surface;
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = ink;
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.font = '700 32px "Fredoka", "Nunito", sans-serif';
    ctx.fillText(card.badge, 444, 378);
    ctx.fillStyle = muted;
    ctx.font = '600 26px "Nunito", sans-serif';
    ctx.fillText('Daily calm & progress snapshot', 416, 442);

    // 4 Stat Tiles
    const tiles = [
      ['Top 3 Priorities', `${card.prioritiesHit}/${card.prioritiesTotal}`],
      ['Time Blocks', `${card.blocksDone}/${card.blocksTotal}`],
      ['Focus Minutes', `${card.focusMinutes}m`],
      ['Top Category', card.topCategory],
    ];
    tiles.forEach(([label, value], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 132 + col * 422;
      const y = 562 + row * 150;
      roundRect(ctx, x, y, 394, 126, 28);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = ink;
      ctx.stroke();

      ctx.fillStyle = ink;
      ctx.font = '700 44px "Fredoka", "Nunito", sans-serif';
      ctx.fillText(value, x + 28, y + 64);
      ctx.fillStyle = muted;
      ctx.font = '700 22px "Nunito", sans-serif';
      ctx.fillText(label, x + 28, y + 100);
    });

    // Quote note
    roundRect(ctx, 132, 882, 816, 130, 20);
    ctx.fillStyle = surfaceAlt;
    ctx.globalAlpha = 0.35;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = accent;
    ctx.fillRect(132, 882, 12, 130);
    ctx.fillStyle = ink;
    ctx.font = 'italic 28px "Fraunces", Georgia, serif';
    wrapCanvasText(ctx, card.note ? `“${card.note}”` : '“Rest well and start soft tomorrow.”', 168, 938, 748, 38, 2);

    // AI Insight
    if (card.aiInsight) {
      roundRect(ctx, 132, 1038, 816, 124, 24);
      ctx.fillStyle = surfaceSage;
      ctx.fill();
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 3;
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = ink;
      ctx.font = '600 24px "Nunito", sans-serif';
      wrapCanvasText(ctx, card.aiInsight, 162, 1084, 756, 33, 3);
    }

    // Approved Paw Stamp (vector paw matching active theme)
    ctx.save();
    ctx.translate(812, 1208);
    ctx.rotate(-0.14);
    roundRect(ctx, -142, -34, 284, 68, 34);
    ctx.strokeStyle = paw;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = paw;
    // Mini vector paw on the left side of the stamp
    ctx.beginPath();
    ctx.ellipse(-92, 6, 11, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    [[-104, -5], [-96, -12], [-86, -12], [-79, -5]].forEach(([px, py]) => {
      ctx.beginPath();
      ctx.arc(px, py, 4.4, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.textAlign = 'center';
    ctx.font = '700 28px "Fredoka", "Nunito", sans-serif';
    ctx.fillText('APPROVED', 18, 10);
    ctx.restore();

    const link = document.createElement('a');
    link.download = `daynest-${card.dateKey}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(/\s+/);
  let line = '';
  let drawn = 0;
  for (let n = 0; n < words.length; n++) {
    const test = line ? `${line} ${words[n]}` : words[n];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + drawn * lineHeight);
      drawn += 1;
      if (drawn >= maxLines) return;
      line = words[n];
    } else {
      line = test;
    }
  }
  if (line && drawn < maxLines) {
    ctx.fillText(line, x, y + drawn * lineHeight);
  }
}
