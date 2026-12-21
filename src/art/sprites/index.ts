export type CharacterId =
  | 'beuz'
  | 'math'
  | 'camille'
  | 'jojo'
  | 'fredo'
  | 'pierre'
  | 'gri'
  | 'alex'
  | 'ana'
  | 'blondasse'
  | 'yannick'
  | 'alien';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  shortName: string;
  role: string;
  description: string;
  spriteKey: string;
  heightClass: 'normal' | 'tall' | 'wide';
  size: readonly [number, number];
}

export const CHARACTERS: readonly CharacterDef[] = [
  {
    id: 'beuz',
    name: 'Professeur Beuz',
    shortName: 'Beuz',
    role: 'Professeur à Centrale Nantes — héros jouable',
    description: 'Grand, lunettes rondes, barbe noire, presque chauve, blouse blanche.',
    spriteKey: 'beuz-idle-0',
    heightClass: 'tall',
    size: [24, 34],
  },
  {
    id: 'math',
    name: 'Math',
    shortName: 'Math',
    role: 'Assistant informatique de Pr. Beuz — allié',
    description: 'Taille normale, lunettes rondes, barbe et cheveux noirs bouclés, sweat bleu et jean.',
    spriteKey: 'math-idle-0',
    heightClass: 'normal',
    size: [24, 28],
  },
  {
    id: 'camille',
    name: 'Camille',
    shortName: 'Camille',
    role: 'Médecin anesthésiste — future épouse de Beuz',
    description: 'Taille normale, longs cheveux noirs, blouse blanche de médecin.',
    spriteKey: 'camille-idle-0',
    heightClass: 'normal',
    size: [24, 28],
  },
  {
    id: 'jojo',
    name: 'Jojo',
    shortName: 'Jojo',
    role: 'Directeur informatique au CHU de Nantes — allié',
    description: 'Taille normale, cheveux et barbe châtains, costume sérieux.',
    spriteKey: 'jojo-idle-0',
    heightClass: 'normal',
    size: [24, 28],
  },
  {
    id: 'yannick',
    name: 'Yannick',
    shortName: 'Yannick',
    role: 'Assistant de Jojo au CHU de Nantes — antagoniste',
    description:
      'Taille normale, cheveux blonds courts, sans barbe, costume anthracite et canne (mal de dos).',
    spriteKey: 'yannick-idle-0',
    heightClass: 'normal',
    size: [24, 28],
  },
  {
    id: 'fredo',
    name: 'Fredo',
    shortName: 'Fredo',
    role: 'Architecte informatique à la Société Générale — allié',
    description: 'Taille normale, chauve, barbe blanche, rond ; jean, t-shirt noir et borsalino.',
    spriteKey: 'fredo-idle-0',
    heightClass: 'wide',
    size: [24, 28],
  },
  {
    id: 'pierre',
    name: 'Pierre',
    shortName: 'Pierre',
    role: 'Physicien, ami de Beuz — allié',
    description: 'Grand, cheveux gris, sans barbe, blouse scientifique bleue.',
    spriteKey: 'pierre-idle-0',
    heightClass: 'tall',
    size: [24, 34],
  },
  {
    id: 'gri',
    name: 'Gri',
    shortName: 'Gri',
    role: 'Chef gendarme d’Angers — semi-antagoniste',
    description: 'Taille normale, cheveux bruns, sans barbe, uniforme de gendarme.',
    spriteKey: 'gri-idle-0',
    heightClass: 'normal',
    size: [24, 28],
  },
  {
    id: 'alex',
    name: 'Alex',
    shortName: 'Alex',
    role: 'Cheffe de produit informatique maléfique — antagoniste',
    description: 'Taille normale, cheveux noirs bouclés, taches de rousseur, teint mat.',
    spriteKey: 'alex-idle-0',
    heightClass: 'normal',
    size: [24, 28],
  },
  {
    id: 'ana',
    name: 'Ana',
    shortName: 'Ana',
    role: 'Développeuse informatique maléfique — antagoniste',
    description: 'Taille normale, longs cheveux châtains, sweat indigo à motif code vert.',
    spriteKey: 'ana-idle-0',
    heightClass: 'wide',
    size: [24, 28],
  },
  {
    id: 'blondasse',
    name: 'La Blondasse',
    shortName: 'La Blondasse',
    role: 'Chef de projet informatique au CH de Châteaubriant — antagoniste principal',
    description:
      'Viking blond à la carrure imposante : casque à cornes, longue chevelure et barbe blonde tressée avec anneau d’or, fourrure sur les épaules, tunique violette et cape magenta.',
    spriteKey: 'blondasse-idle-0',
    heightClass: 'tall',
    size: [32, 36],
  },
  {
    id: 'alien',
    name: 'Alien',
    shortName: 'Alien',
    role: 'Passager clandestin de la fusée — boss surprise',
    description: 'Petit extraterrestre mint tout mignon : grosse tête, grands yeux brillants, antennes dorées et combinaison violette.',
    spriteKey: 'alien-idle-0',
    heightClass: 'normal',
    size: [24, 28],
  },
];

export { RASTER_KEYS, RASTER_SPRITES } from './generated/rasterManifest';
export type { RasterEntry, RasterImage } from '../rasterFormat';
