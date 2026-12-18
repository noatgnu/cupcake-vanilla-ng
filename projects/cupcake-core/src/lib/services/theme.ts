import { Injectable, signal, computed, effect, inject, untracked } from '@angular/core';
import { SiteConfigService } from './site-config';
import { CUPCAKE_CORE_CONFIG } from './auth';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type ThemePalette = 'default' | 'eink' | 'scifi-compact' | 'native';
export type NativePlatform = 'macos' | 'windows' | 'linux';

const PALETTES: ThemePalette[] = ['default', 'eink', 'scifi-compact', 'native'];
const NATIVE_ACCENT_VARS = ['--native-accent', '--native-accent-rgb'];

export function detectPlatform(agent = navigator.userAgent): NativePlatform {
  if (/Mac|iPhone|iPad/.test(agent)) {
    return 'macos';
  }
  return /Windows/.test(agent) ? 'windows' : 'linux';
}

export function tagPlatform(root: HTMLElement = document.documentElement): NativePlatform {
  const current = root.dataset['platform'] as NativePlatform | undefined;
  if (current) {
    return current;
  }
  const platform = detectPlatform();
  root.dataset['platform'] = platform;
  return platform;
}

export function resolveSystemAccent(root: HTMLElement = document.documentElement): string | null {
  if (typeof CSS === 'undefined' || !CSS.supports('color', 'AccentColor')) {
    return null;
  }
  const probe = document.createElement('span');
  probe.style.color = 'AccentColor';
  probe.style.display = 'none';
  root.appendChild(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  const match = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(color);
  return match ? `${match[1]}, ${match[2]}, ${match[3]}` : null;
}

export function applySystemAccent(root: HTMLElement = document.documentElement): void {
  NATIVE_ACCENT_VARS.forEach(name => root.style.removeProperty(name));
  if (root.dataset['platform'] === 'linux') {
    return;
  }
  const rgb = resolveSystemAccent(root);
  if (!rgb) {
    return;
  }
  root.style.setProperty('--native-accent', `rgb(${rgb})`);
  root.style.setProperty('--native-accent-rgb', rgb);
}
const DARK_PALETTES: ThemePalette[] = ['scifi-compact'];

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private readonly MODE_KEY = 'cupcake-theme';
  private readonly PALETTE_KEY = 'cupcake-palette';
  private readonly mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  private readonly siteConfigService = inject(SiteConfigService);
  private readonly defaultPalette = inject(CUPCAKE_CORE_CONFIG, { optional: true })?.defaultPalette ?? 'default';

  private _mode = signal<ThemeMode>(this.loadStoredMode());
  private _palette = signal<ThemePalette>(this.loadStoredPalette());

  readonly mode = this._mode.asReadonly();
  readonly palette = this._palette.asReadonly();

  readonly isDark = computed(() => {
    if (DARK_PALETTES.includes(this._palette())) {
      return true;
    }
    const mode = this._mode();
    if (mode === 'auto') {
      return this.mediaQuery.matches;
    }
    return mode === 'dark';
  });

  constructor() {
    this.mediaQuery.addEventListener('change', () => {
      if (this._mode() === 'auto') {
        this.applyTheme();
      }
    });

    effect(() => {
      const isDark = this.isDark();
      const palette = this._palette();
      const primaryColor = this.siteConfigService.primaryColor();
      untracked(() => this.applyTheme(isDark, palette, primaryColor));
    });
  }

  setMode(mode: ThemeMode): void {
    this._mode.set(mode);
    localStorage.setItem(this.MODE_KEY, mode);
  }

  toggleMode(): void {
    const current = this._mode();
    if (current === 'light') {
      this.setMode('dark');
    } else if (current === 'dark') {
      this.setMode('auto');
    } else {
      this.setMode('light');
    }
  }

  setPalette(palette: ThemePalette): void {
    this._palette.set(palette);
    localStorage.setItem(this.PALETTE_KEY, palette);
  }

  getThemeIcon(): string {
    switch (this._mode()) {
      case 'light': return 'bi-sun-fill';
      case 'dark': return 'bi-moon-fill';
      case 'auto': return 'bi-circle-half';
      default: return 'bi-circle-half';
    }
  }

  getThemeLabel(): string {
    switch (this._mode()) {
      case 'light': return 'Light Mode';
      case 'dark': return 'Dark Mode';
      case 'auto': return 'Auto Mode';
      default: return 'Auto Mode';
    }
  }

  private applyTheme(
    isDark = this.isDark(),
    palette = this._palette(),
    primaryColor = this.siteConfigService.primaryColor()
  ): void {
    const root = document.documentElement;

    tagPlatform(root);
    root.setAttribute('data-bs-theme', isDark ? 'dark' : 'light');
    root.classList.toggle('dark-mode', isDark);

    const targetClass = `theme-${palette}`;
    if (!root.classList.contains(targetClass)) {
      root.classList.remove(...PALETTES.map(name => `theme-${name}`));
      root.classList.add(targetClass);
    }

    if (palette !== 'default') {
      this.removePrimaryVars(root);
      if (palette === 'native') {
        applySystemAccent(root);
      } else {
        NATIVE_ACCENT_VARS.forEach(name => root.style.removeProperty(name));
      }
      return;
    }

    NATIVE_ACCENT_VARS.forEach(name => root.style.removeProperty(name));

    this.applyPrimaryColor(root, primaryColor, isDark);
  }

  private applyPrimaryColor(root: HTMLElement, hex: string, isDark: boolean): void {
    const adjusted = isDark ? this.adjustForDarkMode(hex) : hex;
    root.style.setProperty('--cupcake-primary', adjusted);
    root.style.setProperty('--cupcake-primary-rgb', this.hexToRgb(adjusted));
    root.style.setProperty('--cupcake-primary-dark', this.adjustBrightness(adjusted, isDark ? -15 : -20));
    root.style.setProperty('--cupcake-primary-light', this.adjustBrightness(adjusted, isDark ? 15 : 20));
    root.style.setProperty('--cupcake-primary-contrast', this.contrastColor(adjusted));
  }

  private removePrimaryVars(root: HTMLElement): void {
    ['--cupcake-primary', '--cupcake-primary-rgb', '--cupcake-primary-dark',
     '--cupcake-primary-light', '--cupcake-primary-contrast']
      .forEach(v => root.style.removeProperty(v));
  }

  private hexToRgb(hex: string): string {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!result) return '25, 118, 210';
    return `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`;
  }

  private adjustBrightness(hex: string, percent: number): string {
    const num = parseInt(hex.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const clamp = (n: number) => Math.min(255, Math.max(0, n));
    const r = clamp((num >> 16) + amt);
    const g = clamp((num >> 8 & 0x00FF) + amt);
    const b = clamp((num & 0x0000FF) + amt);
    return '#' + (0x1000000 + r * 0x10000 + g * 0x100 + b).toString(16).slice(1);
  }

  private adjustForDarkMode(hex: string): string {
    const [r, g, b] = this.hexToRgb(hex).split(', ').map(Number);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (luminance < 0.5) {
      return this.adjustBrightness(hex, Math.max(40, 80 * (0.5 - luminance)));
    }
    return this.adjustBrightness(hex, 10);
  }

  private contrastColor(hex: string): string {
    const [r, g, b] = this.hexToRgb(hex).split(', ').map(Number);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.5 ? '#000000' : '#ffffff';
  }

  private loadStoredMode(): ThemeMode {
    const stored = localStorage.getItem(this.MODE_KEY) as ThemeMode;
    return stored && ['light', 'dark', 'auto'].includes(stored) ? stored : 'auto';
  }

  private loadStoredPalette(): ThemePalette {
    const stored = localStorage.getItem(this.PALETTE_KEY) as ThemePalette;
    if (stored && PALETTES.includes(stored)) {
      return stored;
    }
    return PALETTES.includes(this.defaultPalette) ? this.defaultPalette : 'default';
  }
}
