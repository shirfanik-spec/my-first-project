/* Daynest — Circular Focus Timer (25/5 & 50/10 Presets, Focus Log & Ambient Sound) */

import { audio } from './audio.js';
import { mascot } from './mascot.js';

const PRESETS = {
  pomodoro: { label: '25/5 Pomodoro', focus: 25, brk: 5 },
  deep: { label: '50/10 Deep Work', focus: 50, brk: 10 },
  quick: { label: '15/3 Quick', focus: 15, brk: 3 },
};

const RING_CIRCUMFERENCE = 2 * Math.PI * 94;

export class FocusTimer {
  constructor(elements, onLogMinutes, onNotify) {
    this.el = elements;
    this.onLogMinutes = onLogMinutes;
    this.onNotify = onNotify;
    this.presetKey = 'pomodoro';
    this.phase = 'focus'; // 'focus' | 'break'
    this.totalSec = PRESETS.pomodoro.focus * 60;
    this.remainingSec = this.totalSec;
    this.running = false;
    this.intervalId = null;
    this.focusedSecBuffer = 0;
    this.sessionsCompleted = 0;

    this.el.progress.setAttribute('stroke-dasharray', String(RING_CIRCUMFERENCE));
    this.render();
  }

  selectPreset(key) {
    if (!PRESETS[key]) return;
    this.pause();
    this.presetKey = key;
    this.phase = 'focus';
    this.totalSec = PRESETS[key].focus * 60;
    this.remainingSec = this.totalSec;
    this.focusedSecBuffer = 0;
    this.render();
  }

  toggle() {
    if (this.running) {
      this.pause();
    } else {
      this.start();
    }
  }

  start() {
    if (this.running) return;
    audio.ensureContext();
    this.running = true;
    mascot.setFocusActive(this.phase === 'focus');
    this.intervalId = setInterval(() => this.tick(), 1000);
    this.render();
  }

  pause() {
    if (!this.running) return;
    this.running = false;
    clearInterval(this.intervalId);
    this.intervalId = null;
    mascot.setFocusActive(false);
    this.render();
  }

  reset() {
    this.pause();
    const mins =
      this.phase === 'focus'
        ? PRESETS[this.presetKey].focus
        : PRESETS[this.presetKey].brk;
    this.totalSec = mins * 60;
    this.remainingSec = this.totalSec;
    this.focusedSecBuffer = 0;
    this.render();
  }

  skipPhase() {
    this.pause();
    this.phase = this.phase === 'focus' ? 'break' : 'focus';
    const mins =
      this.phase === 'focus'
        ? PRESETS[this.presetKey].focus
        : PRESETS[this.presetKey].brk;
    this.totalSec = mins * 60;
    this.remainingSec = this.totalSec;
    this.focusedSecBuffer = 0;
    this.render();
  }

  tick() {
    if (this.remainingSec <= 0) {
      this.completePhase();
      return;
    }
    this.remainingSec -= 1;
    if (this.phase === 'focus') {
      this.focusedSecBuffer += 1;
      if (this.focusedSecBuffer >= 60) {
        this.focusedSecBuffer -= 60;
        this.onLogMinutes(1);
      }
    }
    this.render();
    if (this.remainingSec === 0) {
      this.completePhase();
    }
  }

  completePhase() {
    this.pause();
    audio.playChime();
    if (this.phase === 'focus') {
      this.sessionsCompleted += 1;
      mascot.trigger('celebrate', 'Purr! Focus sprint complete — stretch time!', 3500);
      this.onNotify('Focus sprint complete! Time for a cozy break.');
      this.phase = 'break';
    } else {
      this.onNotify('Break finished! Ready for another calm sprint?');
      this.phase = 'focus';
    }
    const mins =
      this.phase === 'focus'
        ? PRESETS[this.presetKey].focus
        : PRESETS[this.presetKey].brk;
    this.totalSec = mins * 60;
    this.remainingSec = this.totalSec;
    this.focusedSecBuffer = 0;
    this.render();
  }

  setAmbient(mode) {
    audio.setAmbient(mode);
    this.el.ambientBtns.forEach((b) => {
      b.classList.toggle('is-active', b.dataset.ambient === mode);
    });
  }

  render(todayFocusMinutes) {
    const m = Math.floor(this.remainingSec / 60);
    const s = this.remainingSec % 60;
    this.el.digits.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    this.el.phase.textContent =
      this.phase === 'focus'
        ? this.presetKey === 'deep'
          ? 'Deep Work'
          : 'Focus Time'
        : 'Cozy Break';

    const ratio = this.totalSec > 0 ? this.remainingSec / this.totalSec : 0;
    const offset = RING_CIRCUMFERENCE * (1 - ratio);
    this.el.progress.style.strokeDashoffset = String(offset);

    this.el.playBtn.textContent = this.running ? 'Pause' : 'Start Focus';
    this.el.presetBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.preset === this.presetKey);
    });

    if (typeof todayFocusMinutes === 'number') {
      this.el.focusTotal.textContent = `${todayFocusMinutes}m`;
    }
    this.el.sessionsEl.textContent = String(this.sessionsCompleted);
    this.el.mascotHint.textContent = this.running
      ? 'Quiet paws — tiny round glasses are on while you focus.'
      : 'Press Start Focus and Kitty will pop on study glasses!';
  }
}
