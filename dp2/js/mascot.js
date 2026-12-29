/* Daynest — Reactive Hand-Drawn Animated Cat Mascot */

export function buildCatSVG(variant = 'footer') {
  const idPrefix = variant === 'focus' ? 'fc' : 'mt';
  const showHills = variant === 'footer';

  return `
    <svg class="mascot-svg" viewBox="${showHills ? '0 0 280 120' : '82 28 118 88'}" aria-hidden="true">
      ${showHills ? `
        <!-- Cozy warm hills backdrop -->
        <path d="M-10 122 Q65 76 155 102 T290 92 L290 126 L-10 126 Z" fill="var(--hill-2)" stroke="var(--border)" stroke-width="1.5"/>
        <path d="M-10 124 Q88 94 182 108 T290 102 L290 126 L-10 126 Z" fill="var(--hill-1)" stroke="var(--border)" stroke-width="1.5"/>
        <!-- Little hand-drawn daisies & sprouts -->
        <path d="M36 98 q-3-8-7-10 M36 98 q4-7 8-8" fill="none" stroke="var(--sage-deep)" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="242" cy="96" r="3" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2"/>
        <circle cx="247" cy="99" r="3" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2"/>
        <circle cx="242" cy="102" r="3" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2"/>
        <circle cx="237" cy="99" r="3" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2"/>
        <circle cx="242" cy="99" r="2.2" fill="var(--accent)"/>
      ` : ''}

      <!-- Tail -->
      <g class="cat-tail">
        <path d="M178 96 C206 94 214 70 198 63 C190 59 188 70 194 74 C200 78 196 86 177 88 Z"
              fill="var(--cat-fur)" stroke="var(--border)" stroke-width="1.8" stroke-linejoin="round"/>
      </g>

      <!-- Cat Body & Head -->
      <g class="cat-body-group">
        <!-- Ears -->
        <g class="cat-ear-left">
          <path d="M108 58 L104 35 Q116 36 124 47 Z" fill="var(--cat-fur)" stroke="var(--border)" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M110 52 L108 40 Q115 41 119 48 Z" fill="var(--cat-ear-in)"/>
        </g>
        <g class="cat-ear-right">
          <path d="M172 58 L176 35 Q164 36 156 47 Z" fill="var(--cat-fur)" stroke="var(--border)" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M170 52 L172 40 Q165 41 161 48 Z" fill="var(--cat-ear-in)"/>
        </g>

        <!-- Torso cushion -->
        <path d="M102 104 C98 84 106 72 140 72 C174 72 182 84 178 104 Q140 112 102 104 Z"
              fill="var(--cat-fur)" stroke="var(--border)" stroke-width="1.8" stroke-linejoin="round"/>
        <!-- Back stripes -->
        <path d="M167 84 Q173 84 175 88 M168 92 Q174 92 177 95" stroke="var(--cat-stripe)" stroke-width="2.4" stroke-linecap="round" fill="none"/>

        <!-- Head -->
        <ellipse cx="140" cy="64" rx="34" ry="25" fill="var(--cat-fur)" stroke="var(--border)" stroke-width="1.8"/>
        <!-- Forehead tabby stripes -->
        <path d="M132 42 L134 49 M140 40 L140 48 M148 42 L146 49"
              stroke="var(--cat-stripe)" stroke-width="2.6" stroke-linecap="round"/>

        <!-- Rosy cheeks -->
        <ellipse cx="118" cy="70" rx="5.5" ry="3.2" fill="var(--cat-cheek)" opacity="0.72"/>
        <ellipse cx="162" cy="70" rx="5.5" ry="3.2" fill="var(--cat-cheek)" opacity="0.72"/>

        <!-- Open blinking eyes -->
        <g class="cat-eyes-open">
          <ellipse cx="127" cy="65" rx="3.1" ry="3.5" fill="var(--border)"/>
          <ellipse cx="153" cy="65" rx="3.1" ry="3.5" fill="var(--border)"/>
          <circle cx="126" cy="63.8" r="1.1" fill="#FFFFFF"/>
          <circle cx="152" cy="63.8" r="1.1" fill="#FFFFFF"/>
        </g>

        <!-- Sleepy closed eyes (after 9 PM) -->
        <g class="cat-eyes-sleepy">
          <path d="M122 65 Q127 69 132 65" fill="none" stroke="var(--border)" stroke-width="2" stroke-linecap="round"/>
          <path d="M148 65 Q153 69 158 65" fill="none" stroke="var(--border)" stroke-width="2" stroke-linecap="round"/>
        </g>

        <!-- Nose & mouth -->
        <ellipse cx="140" cy="69" rx="2.3" ry="1.6" fill="var(--border)"/>
        <path d="M135 72 Q137.5 75.5 140 72 Q142.5 75.5 145 72" fill="none" stroke="var(--border)" stroke-width="1.6" stroke-linecap="round"/>

        <!-- Whiskers -->
        <path d="M111 66 L101 64 M110 70 L100 71 M169 66 L179 64 M170 70 L180 71"
              stroke="var(--border)" stroke-width="1.4" stroke-linecap="round"/>

        <!-- Focus Mode Round Glasses -->
        <g class="cat-glasses">
          <circle cx="127" cy="65" r="8.5" fill="rgba(255,255,255,0.22)" stroke="var(--border)" stroke-width="1.8"/>
          <circle cx="153" cy="65" r="8.5" fill="rgba(255,255,255,0.22)" stroke="var(--border)" stroke-width="1.8"/>
          <path d="M135.5 64 Q140 62 144.5 64" fill="none" stroke="var(--border)" stroke-width="1.8"/>
          <path d="M118.5 64 L108 62 M161.5 64 L172 62" stroke="var(--border)" stroke-width="1.5"/>
        </g>

        <!-- Terracotta Collar Bell -->
        <path d="M122 86 Q140 93 158 86" fill="none" stroke="var(--accent)" stroke-width="3.6" stroke-linecap="round"/>
        <circle cx="140" cy="91.5" r="4" fill="var(--surface)" stroke="var(--border)" stroke-width="1.4"/>

        <!-- Resting paws -->
        <ellipse class="cat-paw-rest-l" cx="123" cy="103" rx="8.5" ry="5.5" fill="var(--cat-fur)" stroke="var(--border)" stroke-width="1.7"/>
        <ellipse cx="157" cy="103" rx="8.5" ry="5.5" fill="var(--cat-fur)" stroke="var(--border)" stroke-width="1.7"/>

        <!-- Joyful waving paw (celebrate state) -->
        <g class="cat-paw-wave">
          <ellipse cx="106" cy="84" rx="7.5" ry="11" transform="rotate(-24 106 84)" fill="var(--cat-fur)" stroke="var(--border)" stroke-width="1.7"/>
          <circle cx="104" cy="78" r="2.1" fill="var(--cat-ear-in)"/>
        </g>
      </g>

      <!-- Celebrate Sparkles -->
      <g class="cat-sparkles" fill="var(--accent)" stroke="var(--border)" stroke-width="1">
        <path id="${idPrefix}-sp1" d="M88 42 l2.5 5 5 2.5 -5 2.5 -2.5 5 -2.5 -5 -5 -2.5 5 -2.5z"/>
        <path id="${idPrefix}-sp2" d="M192 36 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2z"/>
        <circle cx="104" cy="30" r="2.5" fill="var(--sage)"/>
      </g>

      <!-- Sleepy floating zZz -->
      <g class="cat-zzz" fill="var(--ink-soft)" font-family="var(--font-heading)" font-weight="700">
        <text x="176" y="47" font-size="11">z</text>
        <text x="186" y="38" font-size="13">Z</text>
        <text x="198" y="30" font-size="10">z</text>
      </g>
    </svg>
  `;
}

export class MascotController {
  constructor() {
    this.focusActive = false;
    this.tempMood = null;
    this.tempTimer = null;
    this.elements = [];
    this.bubbleEl = null;
  }

  mount(footerSlotEl, focusSlotEl, bubbleEl) {
    this.elements = [];
    if (footerSlotEl) {
      footerSlotEl.innerHTML = buildCatSVG('footer');
      this.elements.push(footerSlotEl);
    }
    if (focusSlotEl) {
      focusSlotEl.innerHTML = buildCatSVG('focus');
      this.elements.push(focusSlotEl);
    }
    this.bubbleEl = bubbleEl;
    this.refresh();
  }

  getBaseMood() {
    if (this.focusActive) return 'focus';
    const hour = new Date().getHours();
    if (hour >= 21 || hour < 5) return 'sleepy';
    return 'idle';
  }

  setFocusActive(isRunning) {
    this.focusActive = Boolean(isRunning);
    this.refresh();
  }

  trigger(mood, message, durationMs = 2400) {
    this.tempMood = mood;
    if (message && this.bubbleEl) {
      this.bubbleEl.textContent = message;
    }
    clearTimeout(this.tempTimer);
    this.refresh(false);
    this.tempTimer = setTimeout(() => {
      this.tempMood = null;
      this.refresh();
    }, durationMs);
  }

  refresh(updateBubble = true) {
    const mood = this.tempMood || this.getBaseMood();
    this.elements.forEach((el) => {
      el.classList.remove('cat-mood-idle', 'cat-mood-focus', 'cat-mood-sleepy', 'cat-mood-celebrate', 'cat-mood-chat');
      el.classList.add(`cat-mood-${mood}`);
    });

    if (updateBubble && this.bubbleEl) {
      const hour = new Date().getHours();
      if (this.focusActive) {
        this.bubbleEl.textContent = 'Focus glasses on! Quiet paws mode.';
      } else if (hour >= 21 || hour < 5) {
        this.bubbleEl.textContent = 'Sleepy cozy hours… wrap up gently & rest.';
      } else {
        this.bubbleEl.textContent = 'Tap me to meow & ask Kitty anything!';
      }
    }
  }
}

export const mascot = new MascotController();
