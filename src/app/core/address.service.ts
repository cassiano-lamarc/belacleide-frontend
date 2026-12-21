import { HttpClient } from '@angular/common/http';
import { inject, Injectable, InjectionToken } from '@angular/core';
import { map, Observable, switchMap, timeout } from 'rxjs';

// The demo endpoint is only suitable for occasional searches.
export const PHOTON_URL = new InjectionToken<string>('Photon URL', {
  providedIn: 'root',
  factory: () =>
    document.querySelector<HTMLMetaElement>('meta[name="photon-url"]')?.content ||
    'https://photon.komoot.io',
});
interface Feature {
  geometry: { coordinates: number[] };
  properties: Partial<
    Record<
      | 'name'
      | 'street'
      | 'housenumber'
      | 'district'
      | 'locality'
      | 'city'
      | 'state'
      | 'postcode'
      | 'country'
      | 'countrycode'
      | 'unit',
      string
    >
  >;
}
function parseAddress({ geometry, properties: p }: Feature) {
  const [longitude, latitude] = geometry.coordinates;
  const neighborhood = p.district || p.locality || '';
  const address = [
    ...new Set(
      [
        p.name,
        p.street,
        p.housenumber,
        p.unit,
        neighborhood,
        p.city,
        p.state,
        p.postcode,
        p.country,
      ].filter(Boolean),
    ),
  ].join(', ');
  return {
    address,
    latitude,
    longitude,
    street: p.street,
    houseNumber: p.housenumber,
    complement: p.unit,
    neighborhood,
    city: p.city ?? '',
    state: p.state,
    postalCode: p.postcode,
    country: p.country,
  };
}
export type Address = ReturnType<typeof parseAddress>;

@Injectable({ providedIn: 'root' })
export class AddressService {
  private http = inject(HttpClient);
  private url = inject(PHOTON_URL);
  search(q: string) {
    return this.request('/api', { q, limit: 12 }).pipe(map((results) => results.slice(0, 6)));
  }
  private request(path: string, params: Record<string, string | number>) {
    return this.http.get<{ features: Feature[] }>(this.url + path, { params }).pipe(
      timeout(10000),
      map((r) =>
        r.features
          .sort(
            (a, b) =>
              Number(b.properties.countrycode === 'BR') - Number(a.properties.countrycode === 'BR'),
          )
          .map(parseAddress)
          .filter(
            (a) =>
              a.address &&
              Number.isFinite(a.latitude) &&
              Math.abs(a.latitude) <= 90 &&
              Number.isFinite(a.longitude) &&
              Math.abs(a.longitude) <= 180,
          ),
      ),
    );
  }
  current() {
    return new Observable<GeolocationCoordinates>((observer) => {
      if (!window.isSecureContext || !navigator.geolocation) {
        observer.error('Localização indisponível. Use HTTPS ou localhost.');
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (p) => {
          observer.next(p.coords);
          observer.complete();
        },
        (e) =>
          observer.error(
            e.code === 1
              ? 'Permissão de localização negada.'
              : e.code === 3
                ? 'Tempo esgotado ao obter a localização.'
                : 'Localização indisponível.',
          ),
        { timeout: 10000, enableHighAccuracy: true },
      );
    }).pipe(
      switchMap(({ latitude, longitude }) =>
        this.request('/reverse', { lat: latitude, lon: longitude, limit: 1 }).pipe(
          map((results) => results.map((a) => ({ ...a, latitude, longitude }))),
        ),
      ),
    );
  }
}
