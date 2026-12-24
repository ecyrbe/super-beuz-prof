import {
  CITIES,
  cityActs,
  defaultActIndex,
} from './cities';
import { buildSymmetricNavigation, type SpatialDirection } from './navigation';

const CITY_NAVIGATION = buildSymmetricNavigation(
  CITIES.map((city) => ({ id: city.id, x: city.x, y: city.y })),
  { leftToRight: ['chateaubriant', 'nantes', 'paris', 'lyon', 'bourg'] },
);

export class WorldMapNavigation {
  mode: 'france' | 'city' = 'france';
  selectedCityIndex = 0;
  selectedActIndex = 0;

  reset(): void {
    this.mode = 'france';
    this.selectedCityIndex = 0;
    this.selectedActIndex = 0;
  }

  selectCity(index: number): void {
    this.selectedCityIndex = Math.min(CITIES.length - 1, Math.max(0, index));
  }

  selectAct(index: number): void {
    const count = cityActs(CITIES[this.selectedCityIndex]).length;
    this.selectedActIndex = Math.min(count - 1, Math.max(0, index));
  }

  enterCity(cityIndex: number, completed: readonly string[]): void {
    this.mode = 'city';
    this.selectCity(cityIndex);
    this.selectedActIndex = defaultActIndex(CITIES[this.selectedCityIndex], completed);
  }

  exitCity(): void {
    this.mode = 'france';
  }

  adjacentCity(direction: SpatialDirection): number | null {
    const current = CITIES[this.selectedCityIndex];
    if (!current) return null;
    const nextId = CITY_NAVIGATION[current.id]?.[direction];
    if (!nextId || nextId === current.id) return null;
    const nextIndex = CITIES.findIndex((city) => city.id === nextId);
    return nextIndex >= 0 ? nextIndex : null;
  }
}
