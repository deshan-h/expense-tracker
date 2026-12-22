const STORAGE_KEY = 'expense_tracker_theme_v1';

export const DEFAULT_THEME = {
  buttonColor: '#3B82F6',
  tabColor: '#3B82F6',
};

export const COLOR_PRESETS = [
  { name: 'Blue', hex: '#3B82F6' },
  { name: 'Violet', hex: '#7C3AED' },
  { name: 'Indigo', hex: '#6366F1' },
  { name: 'Cyan', hex: '#06B6D4' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Rose', hex: '#F43F5E' },
  { name: 'Amber', hex: '#F59E0B' },
  { name: 'Pink', hex: '#EC4899' },
];

export const THEME_PRESETS = [
  { name: 'Ocean Blue', buttonColor: '#3B82F6', tabColor: '#3B82F6' },
  { name: 'Royal Violet', buttonColor: '#7C3AED', tabColor: '#7C3AED' },
  { name: 'Cyber Cyan', buttonColor: '#06B6D4', tabColor: '#06B6D4' },
  { name: 'Emerald Mint', buttonColor: '#10B981', tabColor: '#10B981' },
  { name: 'Rose Pulse', buttonColor: '#F43F5E', tabColor: '#F43F5E' },
  { name: 'Mixed SaaS', buttonColor: '#3B82F6', tabColor: '#7C3AED' },
];

const hexToRgb = (hex) => {
  const clean = String(hex || '').replace('#', '').trim();
  if (clean.length !== 6) return { r: 59, g: 130, b: 246 };
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return { r: 59, g: 130, b: 246 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
};

const adjustBrightness = (hex, factor) => {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const nr = clamp(r * factor);
  const ng = clamp(g * factor);
  const nb = clamp(b * factor);
  return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
};

const lightenHex = (hex, mixWhite = 0.35) => {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const nr = clamp(r + (255 - r) * mixWhite);
  const ng = clamp(g + (255 - g) * mixWhite);
  const nb = clamp(b + (255 - b) * mixWhite);
  return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
};

const isValidHex = (val) => /^#[0-9a-fA-F]{6}$/.test(String(val || '').trim());

export const loadTheme = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_THEME };
    const parsed = JSON.parse(raw);
    return {
      buttonColor: isValidHex(parsed.buttonColor) ? parsed.buttonColor : DEFAULT_THEME.buttonColor,
      tabColor: isValidHex(parsed.tabColor) ? parsed.tabColor : DEFAULT_THEME.tabColor,
    };
  } catch {
    return { ...DEFAULT_THEME };
  }
};

export const applyTheme = (theme) => {
  if (typeof document === 'undefined') return;
  const buttonColor = isValidHex(theme?.buttonColor)
    ? theme.buttonColor
    : DEFAULT_THEME.buttonColor;
  const tabColor = isValidHex(theme?.tabColor) ? theme.tabColor : DEFAULT_THEME.tabColor;

  const root = document.documentElement;
  const tabRgb = hexToRgb(tabColor);

  root.style.setProperty('--accent-primary', buttonColor);
  root.style.setProperty('--accent-primary-hover', adjustBrightness(buttonColor, 0.85));
  root.style.setProperty('--accent-tab', tabColor);
  root.style.setProperty('--accent-tab-hover', adjustBrightness(tabColor, 0.85));
  root.style.setProperty('--accent-tab-soft', `rgba(${tabRgb.r}, ${tabRgb.g}, ${tabRgb.b}, 0.16)`);
  root.style.setProperty('--accent-tab-border', `rgba(${tabRgb.r}, ${tabRgb.g}, ${tabRgb.b}, 0.35)`);
  root.style.setProperty('--accent-tab-text', lightenHex(tabColor, 0.38));
};

export const saveTheme = (theme) => {
  const clean = {
    buttonColor: isValidHex(theme?.buttonColor) ? theme.buttonColor : DEFAULT_THEME.buttonColor,
    tabColor: isValidHex(theme?.tabColor) ? theme.tabColor : DEFAULT_THEME.tabColor,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
  applyTheme(clean);
  return clean;
};

export const resetTheme = () => saveTheme(DEFAULT_THEME);
