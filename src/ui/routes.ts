export const APP_ROUTES = [
  'menu',
  'map',
  'trophies',
  'cutscenes',
  'options',
  'credits',
] as const;

export type AppRoute = (typeof APP_ROUTES)[number];

export function parseRouteHash(hash: string): AppRoute {
  const raw = hash.replace(/^#\/?/, '').replace(/\/+$/, '').toLowerCase();
  return (APP_ROUTES as readonly string[]).includes(raw) ? (raw as AppRoute) : 'menu';
}

export function routeHash(route: AppRoute): string {
  return `#${route}`;
}

export function setRoute(route: AppRoute): void {
  if (typeof window === 'undefined') return;
  const hash = routeHash(route);
  if (window.location.hash === hash) return;
  window.history.replaceState(
    null,
    '',
    `${window.location.pathname}${window.location.search}${hash}`,
  );
}
