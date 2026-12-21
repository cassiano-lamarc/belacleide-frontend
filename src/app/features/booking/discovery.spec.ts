import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { registerIcons } from '../../shared/ui/icons';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { Booking } from './booking';
import { BookingService } from './booking.service';

describe('Regional discovery', () => {
  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(navigator, 'geolocation');
  });
  function setup() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    registerIcons(TestBed.inject(MatIconRegistry), TestBed.inject(DomSanitizer));
    const fixture = TestBed.createComponent(Booking);
    const c = fixture.componentInstance;
    const api = TestBed.inject(BookingService);
    vi.spyOn(api, 'establishments').mockReturnValue(of({ items: [], total: 0 }));
    return { c, api, fixture };
  }
  it('searches free text without a city or geolocation and clears stale results on change', () => {
    const { c, api } = setup();
    c.query = 'Cajazeiras';
    c.search();
    expect(api.establishments).toHaveBeenCalledWith(expect.stringContaining('query=Cajazeiras'));
    expect(c.searched()).toBe(true);
    c.total.set(30);
    c.page.set(3);
    c.changeQuery('Cleide');
    expect(c.total()).toBe(0);
    expect(c.page()).toBe(1);
    expect(c.searched()).toBe(false);
  });
  it('hides pagination initially, while loading and for empty results; distinguishes errors', async () => {
    const { c, api, fixture } = setup();
    fixture.detectChanges();
    await fixture.whenStable();
    const paginator = () => fixture.nativeElement.querySelector('mat-paginator');
    expect(paginator()).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Nenhum estabelecimento');
    c.query = 'Salvador';
    c.search();
    fixture.detectChanges();
    expect(paginator()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Nenhum estabelecimento');
    expect(fixture.nativeElement.textContent).not.toContain('0 de 0');
    const pending = new Subject<{ items: never[]; total: number }>();
    vi.mocked(api.establishments).mockReturnValue(pending);
    c.search();
    fixture.detectChanges();
    expect(paginator()).toBeNull();
    pending.next({ items: [], total: 20 });
    fixture.detectChanges();
    expect(paginator()).not.toBeNull();
    vi.mocked(api.establishments).mockReturnValue(throwError(() => new Error('offline')));
    c.search();
    fixture.detectChanges();
    expect(paginator()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível carregar os resultados');
  });
  it('cancels stale queries and keeps one option per ID including namesakes', () => {
    vi.useFakeTimers();
    const { c, api } = setup();
    const salon = {
      id: 'salon',
      name: 'Cleide',
      city: 'Salvador',
      neighborhood: 'Cajazeiras',
      address: 'Rua das Flores',
      type: 'Salão',
      timeZone: 'America/Sao_Paulo',
    };
    const other = { ...salon, id: 'other' };
    const stale = new Subject<{ items: (typeof salon)[]; total: number }>();
    vi.mocked(api.establishments)
      .mockReturnValueOnce(stale)
      .mockReturnValue(of({ items: [salon, salon, other], total: 2 }));
    c.changeQuery('old');
    vi.advanceTimersByTime(250);
    c.changeQuery('flores');
    vi.advanceTimersByTime(250);
    stale.next({ items: [], total: 0 });
    expect(c.suggestions()).toEqual([salon, other]);
    c.search();
    expect(c.establishments()).toEqual([salon, other]);
    const profile = vi.spyOn(c, 'openProfile').mockImplementation(() => {});
    c.selectSearchSuggestion(other);
    expect(profile).toHaveBeenCalledWith('other');
    expect(() => c.changeQuery(salon)).not.toThrow();
    expect(c.displaySuggestion(salon)).toBe('Cleide');
  });
  it('centers on the customer without replacing a manual search', () => {
    vi.useFakeTimers();
    const { c, api } = setup();
    c.query = 'Salvador';
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) =>
          success({ coords: { latitude: -12.97, longitude: -38.5 } } as GeolocationPosition),
      },
    });
    c.locate();
    expect(c.position()).toEqual([-12.97, -38.5]);
    expect(c.followPosition()).toBe(true);
    expect(api.establishments).toHaveBeenCalledWith(expect.stringContaining('latitude=-12.97'));
    expect(c.query).toBe('Salvador');
    c.changeQuery('Recife');
    expect(c.query).toBe('Recife');
    expect(c.followPosition()).toBe(false);
    c.locate();
    expect(c.followPosition()).toBe(true);
    expect(c.query).toBe('Recife');
  });
  it('does not let delayed geolocation overwrite a new query', () => {
    vi.useFakeTimers();
    const { c, api, fixture } = setup();
    let resolve!: PositionCallback;
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: (success: PositionCallback) => (resolve = success) },
    });
    fixture.detectChanges();
    vi.mocked(api.establishments).mockClear();
    c.changeQuery('Rua');
    resolve({ coords: { latitude: -12, longitude: -38 } } as GeolocationPosition);
    vi.advanceTimersByTime(250);
    expect(c.position()).toBeNull();
    expect(api.establishments).toHaveBeenCalledOnce();
    expect(api.establishments).toHaveBeenCalledWith(expect.stringContaining('query=Rua'));
  });
  it('offers only consecutive starts that fit a full sixty-minute service around lunch', () => {
    const { c } = setup();
    c.establishment.set({
      id: 'salon',
      name: 'Bela',
      address: 'Rua',
      type: 'Salão',
      timeZone: 'America/Sao_Paulo',
    });
    c.service.set({
      id: 'service',
      establishmentId: 'salon',
      name: 'Corte',
      category: 'Cabelo',
      durationMinutes: 60,
      active: true,
    });
    c.date.set('2030-01-02');
    c.periods.set([
      { dayOfWeek: 3, startMinute: 540, endMinute: 720 },
      { dayOfWeek: 3, startMinute: 840, endMinute: 1080 },
    ]);
    // A reservation from 09h to 10h consumes three blocks; lunch is 12h–14h.
    c.windows.set([
      { start: '2030-01-02T13:00:00Z', end: '2030-01-02T15:00:00Z' },
      { start: '2030-01-02T17:00:00Z', end: '2030-01-02T21:00:00Z' },
    ]);
    const labels = c.visibleWindows().map((w) => c.label(w.start));
    expect(labels.slice(0, 4)).toEqual(['10:00', '10:20', '10:40', '11:00']);
    expect(labels).not.toContain('11:20');
    expect(labels).not.toContain('09:20');
    expect(labels).toContain('14:00');
    expect(labels.at(-1)).toBe('17:00');
  });
});
