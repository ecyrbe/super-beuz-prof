export const OUTDOOR_THEMES = [
  'campus',
  'city',
  'hospital',
  'bank',
  'tower',
  'highway',
  'airport',
  'launchpad',
  'gare',
  'castel',
] as const;
export type OutdoorTheme = (typeof OUTDOOR_THEMES)[number];

export const INTERIOR_THEMES = [
  'amphi',
  'bloc',
  'datacenter',
  'trone',
  'wc',
  'rocket',
  'train',
] as const;
export type InteriorTheme = (typeof INTERIOR_THEMES)[number];

export type BackdropTheme = OutdoorTheme | InteriorTheme;

export interface BackdropThemeInfo {
  id: BackdropTheme;
  label: string;
}

export const BACKDROP_THEMES: readonly BackdropThemeInfo[] = [
  { id: 'campus', label: 'Campus de Centrale Nantes' },
  { id: 'city', label: 'Ville' },
  { id: 'hospital', label: 'CHU de Nantes — hôpital' },
  { id: 'bank', label: 'Banque et tours' },
  { id: 'tower', label: 'Tour de La Blondasse' },
  { id: 'highway', label: 'Autoroute — direction Lyon' },
  { id: 'airport', label: 'Aéroport de Lyon' },
  { id: 'launchpad', label: 'Pas de tir — base de lancement de Pierre' },
  { id: 'gare', label: 'Gare Montparnasse — Paris vers Nantes' },
  { id: 'castel', label: 'Château de Châteaubriant' },
  { id: 'amphi', label: 'Amphi — salle de cours (intérieur)' },
  { id: 'bloc', label: 'Bloc opératoire (intérieur)' },
  { id: 'datacenter', label: 'Centre de données (intérieur)' },
  { id: 'trone', label: 'Salle du trône (intérieur)' },
  { id: 'wc', label: 'WC — « le trône » (intérieur)' },
  { id: 'rocket', label: 'Fusée de Pierre — soute spatiale' },
  { id: 'train', label: 'TGV — intérieur du train' },
];

export function isOutdoorTheme(theme: BackdropTheme): theme is OutdoorTheme {
  return (OUTDOOR_THEMES as readonly string[]).includes(theme);
}

export interface SunConfig {
  x: number;
  y: number;
  r: number;
  color: string;
  halo: string;
}

export interface OutdoorSkyConfig {
  bands: readonly [string, string, string];
  sun: SunConfig;
  cloudColors: readonly [string, string];
  clouds: readonly (readonly [number, number, number])[];
}

export const OUTDOOR_SKY: Readonly<Record<OutdoorTheme, OutdoorSkyConfig>> = {
  campus: {
    bands: ['#8ed3f5', '#bfe7fb', '#e9f8ff'],
    sun: { x: 322, y: 38, r: 18, color: '#ffe27a', halo: '#fff2b8' },
    cloudColors: ['#ffffff', '#d5eefb'],
    clouds: [
      [30, 30, 64],
      [140, 58, 44],
      [222, 18, 52],
      [300, 92, 38],
    ],
  },
  city: {
    bands: ['#ffcf96', '#ffe3bd', '#fff2dd'],
    sun: { x: 66, y: 46, r: 22, color: '#ffb85c', halo: '#ffd79a' },
    cloudColors: ['#fff6ea', '#f4dcc4'],
    clouds: [
      [140, 26, 72],
      [286, 56, 50],
      [300, 16, 40],
    ],
  },
  hospital: {
    bands: ['#9fe3dc', '#c8f3ef', '#ecfbfa'],
    sun: { x: 326, y: 42, r: 18, color: '#fff3b0', halo: '#fffbe0' },
    cloudColors: ['#ffffff', '#d8f1ee'],
    clouds: [
      [40, 26, 60],
      [170, 52, 46],
      [248, 18, 44],
    ],
  },
  bank: {
    bands: ['#93c4f4', '#bcdafb', '#e6f2ff'],
    sun: { x: 70, y: 42, r: 18, color: '#fff1a8', halo: '#fff9d6' },
    cloudColors: ['#ffffff', '#d6e8fa'],
    clouds: [
      [130, 24, 68],
      [250, 54, 46],
      [296, 20, 42],
    ],
  },
  tower: {
    bands: ['#f4bfb2', '#fad9cf', '#fdeee6'],
    sun: { x: 318, y: 38, r: 16, color: '#fff6d8', halo: '#fffbe9' },
    cloudColors: ['#fff3ee', '#f3d9d2'],
    clouds: [
      [36, 32, 58],
      [150, 56, 44],
      [226, 20, 46],
    ],
  },
  highway: {
    bands: ['#86c9ef', '#b9e1f8', '#e6f5ff'],
    sun: { x: 318, y: 36, r: 18, color: '#ffe27a', halo: '#fff2b8' },
    cloudColors: ['#ffffff', '#d2ecfa'],
    clouds: [
      [174, 24, 58],
      [48, 56, 42],
      [268, 62, 36],
    ],
  },
  airport: {
    bands: ['#78c4ec', '#b1e1f8', '#e4f6ff'],
    sun: { x: 70, y: 40, r: 18, color: '#fff3b0', halo: '#fffbe0' },
    cloudColors: ['#ffffff', '#d2eefb'],
    clouds: [
      [140, 28, 62],
      [286, 58, 44],
      [24, 66, 36],
      [24, 66, 36],
    ],
  },
  launchpad: {
    bands: ['#5aa7dd', '#9fd2ef', '#ffe2b8'],
    sun: { x: 638, y: 44, r: 20, color: '#ffe27a', halo: '#fff2b8' },
    cloudColors: ['#ffffff', '#d2e8f7'],
    clouds: [
      [36, 26, 54],
      [238, 62, 40],
      [500, 24, 58],
      [690, 72, 34],
    ],
  },
  gare: {
    bands: ['#8ecdf2', '#bfe4fa', '#e9f6ff'],
    sun: { x: 322, y: 38, r: 18, color: '#fff1a8', halo: '#fff9d6' },
    cloudColors: ['#ffffff', '#d6e8fa'],
    clouds: [
      [36, 28, 60],
      [186, 20, 48],
      [290, 60, 40],
    ],
  },
  castel: {
    bands: ['#9fd4f2', '#c9e8fa', '#edf8ff'],
    sun: { x: 80, y: 38, r: 18, color: '#ffe98a', halo: '#fff4c2' },
    cloudColors: ['#ffffff', '#d8edfa'],
    clouds: [
      [40, 30, 62],
      [160, 56, 44],
      [286, 24, 48],
    ],
  },
};
