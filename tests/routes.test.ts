import { describe, expect, it } from 'vitest';
import {
  APP_ROUTES,
  appRootPath,
  isPreviewPath,
  parseRouteHash,
  routeHash,
} from '../src/ui/routes';

describe('menu hash routes', () => {
  it('parses every supported route, with or without a leading slash or trailing slash', () => {
    expect(APP_ROUTES).toEqual([
      'menu',
      'slots',
      'map',
      'trophies',
      'cutscenes',
      'options',
      'credits',
    ]);
    for (const route of APP_ROUTES) {
      expect(parseRouteHash(routeHash(route))).toBe(route);
      expect(parseRouteHash(`#/${route}`)).toBe(route);
      expect(parseRouteHash(`#${route.toUpperCase()}/`)).toBe(route);
    }
  });

  it('falls back to the main menu for missing or unknown hashes', () => {
    expect(parseRouteHash('')).toBe('menu');
    expect(parseRouteHash('#')).toBe('menu');
    expect(parseRouteHash('#inconnu')).toBe('menu');
    expect(parseRouteHash('#test')).toBe('menu');
  });
});

describe('preview path routing under a GitHub Pages project base', () => {
  it('recognises /preview both at the domain root and under a project subpath', () => {
    expect(isPreviewPath('/preview')).toBe(true);
    expect(isPreviewPath('/preview/')).toBe(true);
    expect(isPreviewPath('/preview/index.html')).toBe(true);
    expect(isPreviewPath('/super-beuz-prof/preview')).toBe(true);
    expect(isPreviewPath('/super-beuz-prof/preview/')).toBe(true);
    expect(isPreviewPath('/super-beuz-prof/preview/index.html')).toBe(true);
    expect(isPreviewPath('/')).toBe(false);
    expect(isPreviewPath('/super-beuz-prof/')).toBe(false);
    expect(isPreviewPath('/previewer')).toBe(false);
    expect(isPreviewPath('/super-beuz-prof/previewer')).toBe(false);
  });

  it('resolves the app root so preview links and the back link stay on the project base', () => {
    expect(appRootPath('/preview')).toBe('/');
    expect(appRootPath('/preview/')).toBe('/');
    expect(appRootPath('/preview/index.html')).toBe('/');
    expect(appRootPath('/super-beuz-prof/preview')).toBe('/super-beuz-prof/');
    expect(appRootPath('/super-beuz-prof/preview/')).toBe('/super-beuz-prof/');
    expect(appRootPath('/super-beuz-prof/preview/index.html')).toBe('/super-beuz-prof/');
    expect(appRootPath('/super-beuz-prof/')).toBe('/super-beuz-prof/');
    expect(appRootPath('/super-beuz-prof')).toBe('/super-beuz-prof/');
    expect(appRootPath('/super-beuz-prof/index.html')).toBe('/super-beuz-prof/');
    expect(appRootPath('/')).toBe('/');
  });
});
