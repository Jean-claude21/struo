// The site's position (spec 095): where the site is, set three ways — paste coordinates or a map link
// (Google Maps, OpenStreetMap, degrees-minutes-seconds), use the phone's position on site, or click
// the map. It feeds the sites map, the site's weather and the « taken on site » check of reports.
// The value travels in two hidden inputs (latitude, longitude) of the surrounding form.
import { useEffect, useRef, useState } from 'react';
import { Crosshair, MapPin, X } from 'lucide-react';
import type { Map as LeafletMap, Marker } from 'leaflet';
import { useI18n } from '@/i18n/index.tsx';

export type Place = { latitude: number; longitude: number };

const loadLeaflet = async () => { const mod = await import('leaflet'); return ((mod as unknown as { default?: typeof mod }).default ?? mod); };
const valid = (latitude: number, longitude: number) =>
  Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 && !(latitude === 0 && longitude === 0);
const round = (value: number) => Math.round(value * 1e6) / 1e6;

/** Reads a position from what people paste: « lat, lng », a map link, or degrees-minutes-seconds. */
export function parsePlace(raw: string): Place | null {
  const text = raw.trim();
  if (!text) return null;
  const pair = (a: string | undefined, b: string | undefined) => {
    const latitude = Number(a); const longitude = Number(b);
    return a && b && valid(latitude, longitude) ? { latitude: round(latitude), longitude: round(longitude) } : null;
  };
  const num = '(-?\\d{1,3}(?:\\.\\d+)?)';
  // Map links: Google « !3d…!4d… » (the place itself) before « @lat,lng » (the view), OpenStreetMap « mlat/mlon » or « #map=z/lat/lng ».
  const link = new RegExp(`!3d${num}!4d${num}`, 'u').exec(text)
    ?? new RegExp(`[?&](?:q|query|ll|destination)=${num},\\s*${num}`, 'u').exec(text)
    ?? new RegExp(`@${num},${num}`, 'u').exec(text);
  if (link) return pair(link[1], link[2]);
  const osm = new RegExp(`mlat=${num}&mlon=${num}`, 'u').exec(text) ?? new RegExp(`#map=\\d+/${num}/${num}`, 'u').exec(text);
  if (osm) return pair(osm[1], osm[2]);
  // Degrees, minutes, seconds: 6°07'54.8"N 1°13'22.1"E
  const dms = [...text.matchAll(/(\d{1,3})\s*°\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*['’′]\s*)?(?:(\d{1,2}(?:[.,]\d+)?)\s*(?:["”″]|'')\s*)?([NSEWO])/giu)];
  if (dms.length === 2) {
    const value = (match: RegExpMatchArray) => {
      const degrees = Number(match[1]) + Number((match[2] ?? '0').replace(',', '.')) / 60 + Number((match[3] ?? '0').replace(',', '.')) / 3600;
      return /[SWO]/iu.test(match[4]!) ? -degrees : degrees;
    };
    const [first, second] = dms as [RegExpMatchArray, RegExpMatchArray];
    const firstIsLat = /[NS]/iu.test(first[4]!);
    return pair(String(value(firstIsLat ? first : second)), String(value(firstIsLat ? second : first)));
  }
  // Two decimal numbers: « 45.7640, 4.8357 », « 45.7640 4.8357 », or with decimal commas « 45,7640 ; 4,8357 ».
  const normalised = text.includes(';') ? text.replace(/,/gu, '.').replace(/;/gu, ' ') : text;
  const numbers = normalised.match(/-?\d{1,3}\.\d+|-?\d{1,3}(?=[\s,]|$)/gu);
  if (numbers && numbers.length === 2) return pair(numbers[0], numbers[1]);
  return null;
}

export function SitePlace({ initial }: { initial: Place | null }) {
  const { t, locale } = useI18n();
  const [place, setPlace] = useState<Place | null>(initial);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const tag = locale === 'en' ? 'en-GB' : 'fr-FR';
  const shown = (value: number) => new Intl.NumberFormat(tag, { minimumFractionDigits: 5, maximumFractionDigits: 6 }).format(value);

  // The map is built once, in the browser; a click places the site.
  useEffect(() => {
    let cancelled = false;
    void loadLeaflet().then((L) => {
      if (cancelled || !box.current || map.current) return;
      const instance = L.map(box.current, { scrollWheelZoom: false, zoomControl: true, attributionControl: true });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(instance);
      if (initial) instance.setView([initial.latitude, initial.longitude], 16); else instance.setView([15, 10], 2);
      instance.on('click', (event) => { setPlace({ latitude: round(event.latlng.lat), longitude: round(event.latlng.lng) }); setError(null); });
      map.current = instance;
      setTimeout(() => instance.invalidateSize(), 60); // the dialog may still be opening
    });
    return () => { cancelled = true; map.current?.remove(); map.current = null; marker.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The pin follows the value; it can be dragged to adjust.
  useEffect(() => {
    void loadLeaflet().then((L) => {
      const instance = map.current;
      if (!instance) return;
      if (!place) { marker.current?.remove(); marker.current = null; return; }
      if (!marker.current) {
        const icon = L.divIcon({ className: '', html: '<span class="place-pin"><i></i></span>', iconSize: [22, 22], iconAnchor: [11, 11] });
        marker.current = L.marker([place.latitude, place.longitude], { icon, draggable: true, keyboard: false, title: t('place.drag') })
          .on('dragend', () => { const at = marker.current!.getLatLng(); setPlace({ latitude: round(at.lat), longitude: round(at.lng) }); })
          .addTo(instance);
      } else marker.current.setLatLng([place.latitude, place.longitude]);
      if (!instance.getBounds().pad(-0.15).contains([place.latitude, place.longitude]) || instance.getZoom() < 12) {
        instance.setView([place.latitude, place.longitude], Math.max(instance.getZoom(), 16));
      }
    });
  }, [place?.latitude, place?.longitude]); // eslint-disable-line react-hooks/exhaustive-deps

  const read = () => {
    if (!text.trim()) return;
    const found = parsePlace(text);
    if (!found) { setError(t('place.unknown')); return; }
    setPlace(found); setText(''); setError(null);
  };
  const here = () => {
    if (!navigator.geolocation) { setError(t('place.noGeo')); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => { setLocating(false); setError(null); setPlace({ latitude: round(position.coords.latitude), longitude: round(position.coords.longitude) }); },
      () => { setLocating(false); setError(t('place.geoRefused')); },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  };

  return (
    <fieldset className="place">
      <legend>{t('place.title')}</legend>
      <p className="place-why">{t('place.why')}</p>
      <div className="place-entry">
        <input value={text} onChange={(event) => { setText(event.target.value); setError(null); }} onBlur={read}
          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); read(); } }}
          placeholder={t('place.placeholder')} aria-label={t('place.paste')} aria-invalid={error ? true : undefined} aria-describedby="place-status" />
        <button type="button" className="btn secondary" onClick={here} disabled={locating}><Crosshair size={16} />{locating ? t('place.locating') : t('place.here')}</button>
      </div>
      <div ref={box} className="place-map" role="application" aria-label={t('place.mapLabel')} />
      <p id="place-status" className={`place-status${error ? ' is-error' : ''}`} role="status">
        {error ? error : place ? (
          <><MapPin size={14} aria-hidden="true" /><span className="num">{shown(place.latitude)}, {shown(place.longitude)}</span>
            <span className="place-hint">{t('place.adjust')}</span>
            <button type="button" className="btn ghost small" onClick={() => setPlace(null)}><X size={14} />{t('place.clear')}</button></>
        ) : t('place.none')}
      </p>
      <input type="hidden" name="latitude" value={place ? String(place.latitude) : ''} />
      <input type="hidden" name="longitude" value={place ? String(place.longitude) : ''} />
    </fieldset>
  );
}

/** The two hidden inputs as numbers for a server call (null clears the position). */
export const placeFrom = (values: Record<string, string>) => {
  const latitude = values.latitude ? Number(values.latitude) : null;
  const longitude = values.longitude ? Number(values.longitude) : null;
  return latitude !== null && longitude !== null ? { latitude, longitude } : { latitude: null, longitude: null };
};
