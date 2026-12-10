import { describe, expect, it } from 'vitest';
import { parsePlace } from './SitePlace.tsx';

describe('parsePlace (spec 095)', () => {
  it('reads plain coordinates, with dots or decimal commas', () => {
    expect(parsePlace('48.85837, 2.29448')).toEqual({ latitude: 48.85837, longitude: 2.29448 });
    expect(parsePlace('-33.85678 151.21529')).toEqual({ latitude: -33.85678, longitude: 151.21529 });
    expect(parsePlace('48,85837 ; 2,29448')).toEqual({ latitude: 48.85837, longitude: 2.29448 });
  });
  it('reads Google Maps and OpenStreetMap links, preferring the place over the view', () => {
    expect(parsePlace('https://www.google.com/maps/place/X/@48.8580,2.2900,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d48.85837!4d2.29448')).toEqual({ latitude: 48.85837, longitude: 2.29448 });
    expect(parsePlace('https://www.google.com/maps/@40.7128,-74.006,15z')).toEqual({ latitude: 40.7128, longitude: -74.006 });
    expect(parsePlace('https://maps.google.com/?q=51.5007,-0.1246')).toEqual({ latitude: 51.5007, longitude: -0.1246 });
    expect(parsePlace('https://www.openstreetmap.org/?mlat=48.85837&mlon=2.29448#map=17/48.85837/2.29448')).toEqual({ latitude: 48.85837, longitude: 2.29448 });
  });
  it('reads degrees, minutes, seconds', () => {
    const place = parsePlace('48°51\'30.1"N 2°17\'40.1"E');
    expect(place?.latitude).toBeCloseTo(48.85836, 4);
    expect(place?.longitude).toBeCloseTo(2.29447, 4);
    expect(parsePlace('33°51\'24.4"S 151°12\'55.0"E')?.latitude).toBeLessThan(0);
  });
  it('refuses what is not a position', () => {
    expect(parsePlace('')).toBeNull();
    expect(parsePlace('rue des Lilas')).toBeNull();
    expect(parsePlace('95.1, 2.3')).toBeNull();
    expect(parsePlace('0, 0')).toBeNull();
  });
});
