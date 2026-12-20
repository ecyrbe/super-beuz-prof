import { describe, expect, it } from 'vitest';
import { APP_ROUTES, parseRouteHash, routeHash } from '../src/ui/routes';

describe('menu hash routes', () => {
  it('parses every supported route, with or without a leading slash or trailing slash', () => {
    expect(APP_ROUTES).toEqual([
      'menu',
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
