import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';

import { SiteConfigService } from './site-config';
import { ThemeService, ThemePalette, detectPlatform, applySystemAccent } from './theme';
import { CUPCAKE_CORE_CONFIG } from './auth';

describe('ThemeService', () => {
  function createService(defaultPalette?: ThemePalette): ThemeService {
    const providers: unknown[] = [{ provide: SiteConfigService, useValue: { primaryColor: signal('#1976d2') } }];
    if (defaultPalette) {
      providers.push({ provide: CUPCAKE_CORE_CONFIG, useValue: { apiUrl: '/api', defaultPalette } });
    }
    TestBed.configureTestingModule({ providers: providers as never[] });
    const service = TestBed.inject(ThemeService);
    TestBed.flushEffects();
    return service;
  }

  beforeEach(() => {
    localStorage.removeItem('cupcake-palette');
    localStorage.removeItem('cupcake-theme');
    document.documentElement.classList.remove('theme-default', 'theme-eink', 'theme-scifi-compact', 'theme-native');
  });

  afterEach(() => {
    localStorage.removeItem('cupcake-palette');
    localStorage.removeItem('cupcake-theme');
    const root = document.documentElement;
    root.classList.remove('theme-scifi-compact', 'theme-native');
    ['--native-accent', '--native-accent-rgb'].forEach(name => root.style.removeProperty(name));
  });

  it('applies the scifi compact palette in dark mode whatever the light or dark setting', () => {
    const service = createService();
    service.setMode('light');
    service.setPalette('scifi-compact');
    TestBed.flushEffects();
    const root = document.documentElement;
    expect(service.isDark()).toBeTrue();
    expect(root.classList.contains('theme-scifi-compact')).toBeTrue();
    expect(root.classList.contains('theme-default')).toBeFalse();
    expect(root.getAttribute('data-bs-theme')).toBe('dark');
  });

  it('remembers the scifi compact palette', () => {
    localStorage.setItem('cupcake-palette', 'scifi-compact');
    expect(createService().palette()).toBe('scifi-compact');
  });

  it('switches back from scifi compact to the chosen light or dark mode', () => {
    const service = createService();
    service.setMode('light');
    service.setPalette('scifi-compact');
    TestBed.flushEffects();
    service.setPalette('default');
    TestBed.flushEffects();
    expect(service.isDark()).toBeFalse();
    expect(document.documentElement.classList.contains('theme-scifi-compact')).toBeFalse();
  });

  it('applies the native palette with the system colours instead of the site colour', () => {
    const service = createService();
    service.setPalette('native');
    TestBed.flushEffects();
    const root = document.documentElement;
    expect(root.classList.contains('theme-native')).toBeTrue();
    expect(root.classList.contains('theme-default')).toBeFalse();
    expect(['macos', 'windows', 'linux']).toContain(root.dataset['platform'] as string);
    expect(root.style.getPropertyValue('--cupcake-primary')).toBe('');
  });

  it('follows the light or dark setting with the native palette', () => {
    const service = createService();
    service.setPalette('native');
    service.setMode('dark');
    TestBed.flushEffects();
    expect(service.isDark()).toBeTrue();
    expect(document.documentElement.getAttribute('data-bs-theme')).toBe('dark');
    service.setMode('light');
    TestBed.flushEffects();
    expect(document.documentElement.getAttribute('data-bs-theme')).toBe('light');
  });

  it('starts with the configured default palette when none was chosen', () => {
    expect(createService('native').palette()).toBe('native');
  });

  it('keeps the chosen palette over the configured default', () => {
    localStorage.setItem('cupcake-palette', 'eink');
    expect(createService('native').palette()).toBe('eink');
  });

  it('starts with the default palette when nothing is configured', () => {
    expect(createService().palette()).toBe('default');
  });

  it('drops the system accent when switching back to the default palette', () => {
    const service = createService();
    service.setPalette('native');
    TestBed.flushEffects();
    service.setPalette('default');
    TestBed.flushEffects();
    const root = document.documentElement;
    expect(root.style.getPropertyValue('--native-accent')).toBe('');
    expect(root.style.getPropertyValue('--cupcake-primary')).not.toBe('');
  });

  it('tells the platforms apart', () => {
    expect(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe('macos');
    expect(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('windows');
    expect(detectPlatform('Mozilla/5.0 (X11; Linux x86_64)')).toBe('linux');
  });

  it('keeps the system accent on macOS and Windows but not on Linux', () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    root.dataset['platform'] = 'linux';
    applySystemAccent(root);
    expect(root.style.getPropertyValue('--native-accent')).toBe('');
    root.dataset['platform'] = 'macos';
    applySystemAccent(root);
    const supported = CSS.supports('color', 'AccentColor');
    expect(root.style.getPropertyValue('--native-accent-rgb') !== '').toBe(supported);
    root.remove();
  });
});
