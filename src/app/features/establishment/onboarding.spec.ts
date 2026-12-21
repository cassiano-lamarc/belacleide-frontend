import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { Subject, of } from 'rxjs';
import { vi } from 'vitest';
import { FeedbackService } from '../../core/http/feedback.service';
import { AuthService } from '../../core/auth/auth.service';
import { TenantService } from '../../core/tenant.service';
import { AddressField } from './address-field';
import { EstablishmentPage } from './establishment';
import { EstablishmentService } from './establishment.service';

describe('Onboarding', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  it('empilha avisos e remove cada um de forma independente', () => {
    vi.useFakeTimers();
    const service = TestBed.inject(FeedbackService);
    service.done('um');
    vi.advanceTimersByTime(500);
    service.fail('dois');
    service.done('três');
    expect(service.messages().map((m) => m.message)).toEqual(['um', 'dois', 'três']);
    service.remove(service.messages()[1].id);
    expect(service.messages().length).toBe(2);
    vi.advanceTimersByTime(7500);
    expect(service.messages().map((m) => m.message)).toEqual(['três']);
    vi.advanceTimersByTime(500);
    expect(service.messages()).toEqual([]);
  });
  it('solicita permissão ao clicar, permite busca após recusa e invalida a seleção', () => {
    vi.useFakeTimers();
    const getCurrentPosition = vi
      .fn()
      .mockImplementationOnce((ok, fail) => fail({ code: 1 }))
      .mockImplementationOnce((ok) => ok({ coords: { latitude: -23, longitude: -46 } }));
    vi.stubGlobal('isSecureContext', true);
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } });
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const field = TestBed.createComponent(AddressField).componentInstance;
    const http = TestBed.inject(HttpTestingController);
    const selected = vi.fn();
    field.selected.subscribe(selected);
    expect(getCurrentPosition).not.toHaveBeenCalled();
    field.locate();
    expect(field.status()).toContain('negada');
    field.change('Rua');
    vi.advanceTimersByTime(399);
    http.expectNone((r) => true);
    vi.advanceTimersByTime(1);
    const pending = http.expectOne((r) => r.params.get('q') === 'Rua');
    field.change('Rua A');
    expect(pending.cancelled).toBe(true);
    field.locate();
    http
      .expectOne((r) => r.params.get('lat') === '-23')
      .flush({
        features: [
          {
            geometry: { coordinates: [-46.1, -23.1] },
            properties: { street: 'Rua A', city: 'São Paulo' },
          },
        ],
      });
    expect(selected).toHaveBeenLastCalledWith(
      expect.objectContaining({ latitude: -23, longitude: -46, street: 'Rua A' }),
    );
    field.change('Rua B');
    expect(selected).toHaveBeenLastCalledWith(null);
    http.verify();
  });
  for (const success of [true, false]) {
    it('aguarda a API e preserva horários em erro, sucesso=' + success, () => {
      const request = new Subject<void>();
      const navigate = vi.fn();
      const opening = vi.fn(() => request);
      const tenant = { id: () => 'abc', admin: () => true, select: vi.fn() };
      TestBed.configureTestingModule({
        providers: [
          { provide: Router, useValue: { navigate } },
          {
            provide: ActivatedRoute,
            useValue: {
              snapshot: { queryParamMap: convertToParamMap({ cadastro: 'funcionamento' }) },
            },
          },
          { provide: TenantService, useValue: tenant },
          { provide: AuthService, useValue: {} },
          {
            provide: EstablishmentService,
            useValue: { opening, get: () => of({ establishment: {}, periods: [] }) },
          },
        ],
      });
      TestBed.overrideTemplate(EstablishmentPage, '');
      const page = TestBed.createComponent(EstablishmentPage).componentInstance;
      page.add(1);
      page.saveOpening();
      page.saveOpening();
      expect(opening).toHaveBeenCalledTimes(1);
      expect(navigate).not.toHaveBeenCalled();
      if (success) {
        request.next();
        request.complete();
        expect(navigate).toHaveBeenCalledWith(['/painel'], { replaceUrl: true });
        expect(tenant.select).toHaveBeenCalledWith('abc');
      } else {
        request.error(new Error());
        expect(navigate).not.toHaveBeenCalled();
        expect(page.periods()).toHaveLength(1);
      }
      expect(page.onboarding()).toBe(!success);
      expect(page.saving()).toBe(false);
    });
  }
});
