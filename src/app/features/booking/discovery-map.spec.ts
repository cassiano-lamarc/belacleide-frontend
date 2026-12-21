import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { registerIcons } from '../../shared/ui/icons';
import { TestBed } from '@angular/core/testing';
import { DiscoveryMap, groupLabels, mapPlaces } from './discovery-map';
import { Booking } from './booking';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { BookingService } from './booking.service';

const salon = {
  id: 'one',
  name: '<b>Salão</b>',
  type: 'Salão',
  address: 'Rua',
  timeZone: 'America/Bahia',
  latitude: -12,
  longitude: -38,
};
it('keeps valid distinct IDs and groups overlapping names', () => {
  const places = mapPlaces([
    salon,
    salon,
    { ...salon, id: 'two' },
    { ...salon, id: 'bad', latitude: 91 },
    { ...salon, id: 'none', longitude: null },
    { ...salon, id: 'nan', latitude: NaN },
  ]);
  expect(places.map((p) => p.id)).toEqual(['one', 'two']);
  const labels = groupLabels(
    places.map((place) => ({ place, x: 100, y: 100 })),
    150,
  );
  expect(labels).toHaveLength(1);
  expect(labels[0].places).toHaveLength(2);
});
it('requests location on discovery and opens a profile by ID from a safe map label', () => {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const geo = vi.fn();
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: geo },
  });
  try {
    vi.spyOn(TestBed.inject(BookingService), 'establishments').mockReturnValue(
      of({ items: [salon, salon], total: 1 }),
    );
    registerIcons(TestBed.inject(MatIconRegistry), TestBed.inject(DomSanitizer));
    const fixture = TestBed.createComponent(Booking);
    const profile = vi.spyOn(fixture.componentInstance, 'openProfile').mockImplementation(() => {});
    fixture.detectChanges();
    expect(geo).toHaveBeenCalledOnce();
    const map: DiscoveryMap = fixture.debugElement.query(
      By.directive(DiscoveryMap),
    ).componentInstance;
    expect(map.places()).toHaveLength(1);
    map.labels.set([{ left: 20, top: 10, places: map.places() }]);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('.map-labels button');
    expect(button.textContent).toContain(salon.name);
    expect(button.querySelector('b')).toBeNull();
    button.click();
    expect(profile).toHaveBeenCalledWith('one');
  } finally {
    Reflect.deleteProperty(navigator, 'geolocation');
  }
});
