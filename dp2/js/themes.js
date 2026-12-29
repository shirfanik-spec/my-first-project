/* Daynest — Multi-Theme Studio & Custom Accent Helper */

export const THEMES = [
  {
    id: 'daynest',
    name: 'Cozy Daynest',
    desc: 'Warm buttercream & terracotta',
    swatches: ['#FDF5D8', '#F7D5B0', '#E68A4C', '#3D2B1F'],
    themeColor: '#FDF5D8',
  },
  {
    id: 'charcoal',
    name: 'Warm Charcoal',
    desc: 'Cozy dark sage & amber',
    swatches: ['#1D1C1A', '#34302B', '#9EB18E', '#E2A856'],
    themeColor: '#1D1C1A',
  },
  {
    id: 'wabi',
    name: 'Wabi-Sabi Paper',
    desc: 'Linen, clay & olive calm',
    swatches: ['#F5F2EB', '#E9DFD0', '#B87A5B', '#8B9369'],
    themeColor: '#F5F2EB',
  },
  {
    id: 'midnight',
    name: 'Midnight Glass',
    desc: 'Frosted navy & soft cyan',
    swatches: ['#0D1729', '#1D3354', '#56CFE1', '#6AD2C5'],
    themeColor: '#0D1729',
  },
  {
    id: 'forest',
    name: 'Forest Calm',
    desc: 'Deep emerald & soft mint',
    swatches: ['#13221C', '#243D33', '#82CFAF', '#E8F3ED'],
    themeColor: '#13221C',
  },
  {
    id: 'swiss',
    name: 'Swiss Monochrome',
    desc: 'Crisp black & white lines',
    swatches: ['#FFFFFF', '#F4F4F4', '#111111', '#6E6E6E'],
    themeColor: '#FFFFFF',
  },
];

export const ACCENT_SWATCHES = [
  '#E68A4C',
  '#D46A6A',
  '#7C9A6D',
  '#5B8FB9',
  '#C99738',
  '#56CFE1',
];

function hexToRgb(hex) {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function darkenHex(hex, amount = 0.14) {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const f = (v) => Math.max(0, Math.round(v * (1 - amount)));
  return `#${[f(rgb.r), f(rgb.g), f(rgb.b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function contrastInk(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return '#FFFFFF';
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return luminance > 0.62 ? '#231A14' : '#FFFDF8';
}

export function applyTheme(settings) {
  const root = document.documentElement;
  const themeObj = THEMES.find((t) => t.id === settings.theme) || THEMES[0];
  root.setAttribute('data-theme', themeObj.id);
  root.setAttribute('data-font', settings.headingFont === 'serif' ? 'serif' : 'sans');

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', themeObj.themeColor);

  if (settings.customAccent && hexToRgb(settings.customAccent)) {
    const rgb = hexToRgb(settings.customAccent);
    root.style.setProperty('--accent', settings.customAccent);
    root.style.setProperty('--accent-hover', darkenHex(settings.customAccent, 0.14));
    root.style.setProperty('--accent-ink', contrastInk(settings.customAccent));
    root.style.setProperty('--accent-soft', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.22)`);
  } else {
    root.style.removeProperty('--accent');
    root.style.removeProperty('--accent-hover');
    root.style.removeProperty('--accent-ink');
    root.style.removeProperty('--accent-soft');
  }
}

export function getThemeMeta(themeId) {
  return THEMES.find((t) => t.id === themeId) || THEMES[0];
}
