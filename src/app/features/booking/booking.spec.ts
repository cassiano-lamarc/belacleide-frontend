import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { registerIcons } from '../../shared/ui/icons';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, Router, provideRouter, convertToParamMap } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import '../../core.config';
import { Appointment, Service } from '../../core/models';
import { Booking } from './booking';
import { LoadingService } from '../../core/http/loading.service';
import { BookingService } from './booking.service';
describe('Booking flow', () => {
  afterEach(() => sessionStorage.removeItem('bc-booking-draft'));
  it('renders every service card with its category, name, duration and optional price', () => {
    const { c, api, fixture } = setup();
    const catalog: [string, string, number][] = [
      ['Cabelo', 'Coloração', 120],
      ['Cabelo', 'Corte', 60],
      ['Cabelo', 'Escova', 60],
      ['Cabelo', 'Hidratação', 60],
      ['Cílios', 'Extensão de cílios', 120],
      ['Cílios', 'Manutenção de cílios', 100],
      ['Depilação', 'Depilação de buço', 20],
      ['Depilação', 'Depilação de pernas', 60],
      ['Estética facial', 'Hidratação facial', 60],
      ['Estética facial', 'Limpeza de pele', 100],
      ['Maquiagem', 'Maquiagem de noiva', 120],
      ['Maquiagem', 'Maquiagem social', 60],
      ['Sobrancelhas', 'Design com henna', 60],
      ['Sobrancelhas', 'Design de sobrancelhas', 40],
      ['Unhas', 'Alongamento de unhas', 120],
      ['Unhas', 'Esmaltação em gel', 60],
      ['Unhas', 'Manicure', 40],
      ['Unhas', 'Manutenção de alongamento', 100],
      ['Unhas', 'Pedicure', 40],
      ['Unhas', 'Pé e mão', 60],
    ];
    const rows: Service[] = catalog.map(([category, name, durationMinutes], index) => ({
      id: 'service-' + index,
      establishmentId: 'salon',
      category,
      name,
      durationMinutes,
      price: 0,
      active: true,
    }));
    c.establishments.set([c.establishment()!]);
    vi.spyOn(api, 'services').mockReturnValue(of(rows));
    c.chooseEstablishment('salon');
    fixture.detectChanges();

    const cards = () =>
      Array.from(
        fixture.nativeElement.querySelectorAll('.service-card') as NodeListOf<HTMLElement>,
      );
    expect(cards()).toHaveLength(20);
    cards().forEach((card, i) => {
      expect(card.querySelector('small')?.textContent?.trim()).toBe(rows[i].category);
      expect(card.querySelector('strong')?.textContent?.trim()).toBe(rows[i].name);
      expect(card.textContent).toContain(rows[i].durationMinutes + ' min');
      expect(card.textContent).not.toContain('R$');
      expect(card.querySelector('.service-icon')?.textContent?.trim()).toBeTruthy();
    });

    c.services.update((services) =>
      services.map((service) =>
        service.name === 'Manicure' ? { ...service, price: 49.9 } : service,
      ),
    );
    c.category.set('Unhas');
    fixture.detectChanges();
    expect(cards()).toHaveLength(6);
    const manicure = cards().find(
      (card) => card.querySelector('strong')?.textContent?.trim() === 'Manicure',
    )!;
    expect(manicure.textContent?.replace(/\s+/g, ' ')).toContain('R$ 49,90');
    vi.spyOn(api, 'professionals').mockReturnValue(of([]));
    manicure.click();
    fixture.detectChanges();
    expect(c.service()?.name).toBe('Manicure');
    expect(c.step()).toBe(1);
    expect(
      fixture.nativeElement.querySelector('.booking-summary').textContent.replace(/\s+/g, ' '),
    ).toContain('R$ 49,90');

    c.service.set(rows[0]);
    fixture.detectChanges();
    const summary = fixture.nativeElement.querySelector('.booking-summary');
    expect(summary.textContent).not.toContain('Valor');
    expect(summary.textContent).not.toContain('R$');
    expect(summary.textContent).toContain(rows[0].durationMinutes + ' minutos');
  });
  it('keeps the public search open without automatically choosing a result', () => {
    const { c, api } = setup();
    c.establishment.set(null);
    c.query = 'Salvador';
    vi.spyOn(api, 'establishments').mockReturnValue(
      of({
        items: [
          { id: 'other', name: 'Outro', address: 'Rua', type: 'Salão', timeZone: 'America/Bahia' },
        ],
        total: 1,
      }),
    );
    c.ngOnInit();
    expect(c.establishment()).toBeNull();
    expect(c.establishments()).toHaveLength(1);
  });
  it('preserves the entire selection for Google and revalidates it on return', () => {
    const { c, api } = setup();
    c.changeTime('09:20');
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    c.confirm();
    expect(JSON.parse(sessionStorage.getItem('bc-booking-draft')!)).toEqual({
      establishmentId: 'salon',
      serviceId: 'service',
      professionalId: 'professional',
      date: '2030-01-02',
      time: '09:20',
    });
    expect(router.navigate).toHaveBeenCalledWith(['/login/cliente'], {
      queryParams: { returnUrl: '/?establishment=salon' },
    });
    const establishment = c.establishment()!,
      service = c.service()!,
      professional = c.professional()!;
    TestBed.inject(AuthService).token.set('signed-in');
    (TestBed.inject(ActivatedRoute).snapshot.queryParamMap as unknown as Map<string, string>).set(
      'establishment',
      'salon',
    );
    vi.spyOn(api, 'profile').mockReturnValue(
      of({
        establishment,
        periods: [{ dayOfWeek: 3, startMinute: 540, endMinute: 1320 }],
        services: [service],
      }),
    );
    vi.spyOn(api, 'services').mockReturnValue(of([service]));
    vi.spyOn(api, 'professionals').mockReturnValue(of([professional]));
    const availability = vi.spyOn(api, 'availability').mockReturnValue(
      of({
        timeZone: 'America/Bahia',
        serverNow: '2030-01-01T00:00:00Z',
        windows: [{ start: '2030-01-02T12:00:00Z', end: '2030-01-02T14:00:00Z' }],
      }),
    );
    const restored = TestBed.createComponent(Booking).componentInstance;
    restored.ngOnInit();
    expect(restored.establishment()?.id).toBe('salon');
    expect(restored.service()?.id).toBe('service');
    expect(restored.professional()?.id).toBe('professional');
    expect(restored.time()).toBe('09:20');
    expect(restored.step()).toBe(2);
    expect(availability).toHaveBeenCalled();
  });
  it('retains manual searching when location permission is denied', () => {
    const { c, api } = setup();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: (_success: unknown, failure: () => void) => failure() },
    });
    vi.spyOn(api, 'establishments').mockReturnValue(of({ items: [], total: 0 }));
    c.establishment.set(null);
    c.query = 'Salvador';
    c.locate();
    expect(c.locationMessage()).toContain('Use a busca manual');
    expect(api.establishments).toHaveBeenCalledWith(expect.stringContaining('query=Salvador'));
  });
  it('opens a linked establishment anonymously, loads seven days and advances without navigation', () => {
    const { c, api, fixture } = setup('public-token');
    const establishment = c.establishment()!,
      service = c.service()!,
      professional = c.professional()!;
    vi.spyOn(api, 'resolveLink').mockReturnValue(
      of({
        establishment,
        services: [service],
        periods: [{ dayOfWeek: 3, startMinute: 540, endMinute: 1320 }],
      }),
    );
    vi.spyOn(api, 'services').mockReturnValue(of([service]));
    const search = vi.spyOn(api, 'establishments');
    vi.spyOn(api, 'professionals').mockReturnValue(of([professional]));
    const week = vi
      .spyOn(api, 'week')
      .mockImplementation((_id, _service, _professional, start = '2030-01-02') =>
        of({
          timeZone: 'America/Bahia',
          serverNow: '2030-01-02T10:00:00Z',
          today: '2030-01-02',
          days: Array.from({ length: 7 }, (_, i) => ({
            date: c.shiftDate(start, i),
            windows: [
              {
                start: c.shiftDate(start, i) + 'T12:00:00Z',
                end: c.shiftDate(start, i) + 'T14:00:00Z',
              },
            ],
          })),
        }),
      );
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    fixture.detectChanges();
    c.chooseService(service);
    c.chooseProfessional(professional);
    fixture.detectChanges();
    expect(search).not.toHaveBeenCalled();
    expect(api.resolveLink).toHaveBeenCalledWith('public-token');
    expect(c.week()?.days).toHaveLength(7);
    expect(fixture.nativeElement.textContent).not.toContain('Encontre um estabelecimento');
    expect(
      fixture.nativeElement.querySelectorAll('[aria-label="Sete dias de disponibilidade"] button'),
    ).toHaveLength(7);
    c.moveWeek(1);
    expect(week).toHaveBeenLastCalledWith('salon', 'service', 'professional', '2030-01-09');
    expect(navigate).not.toHaveBeenCalled();
    expect(c.linkToken()).toBe('public-token');
  });
  it('resumes the same public link after Google and revalidates the saved choice', () => {
    const { c, api } = setup('public-token');
    c.linkToken.set('public-token');
    c.changeTime('09:20');
    const establishment = c.establishment()!,
      service = c.service()!,
      professional = c.professional()!;
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    c.confirm();
    expect(navigate).toHaveBeenCalledWith(['/login/cliente'], {
      queryParams: { returnUrl: '/agendar/public-token' },
    });
    TestBed.inject(AuthService).token.set('signed-in');
    vi.spyOn(api, 'resolveLink').mockReturnValue(
      of({
        establishment,
        services: [service],
        periods: [{ dayOfWeek: 3, startMinute: 540, endMinute: 1320 }],
      }),
    );
    vi.spyOn(api, 'services').mockReturnValue(of([service]));
    vi.spyOn(api, 'professionals').mockReturnValue(of([professional]));
    const week = vi.spyOn(api, 'week').mockReturnValue(
      of({
        timeZone: 'America/Bahia',
        serverNow: '2030-01-02T10:00:00Z',
        today: '2030-01-02',
        days: [
          {
            date: '2030-01-02',
            windows: [{ start: '2030-01-02T12:00:00Z', end: '2030-01-02T14:00:00Z' }],
          },
        ],
      }),
    );
    const restored = TestBed.createComponent(Booking).componentInstance;
    restored.ngOnInit();
    expect(restored.establishment()?.id).toBe('salon');
    expect(restored.service()?.id).toBe('service');
    expect(restored.professional()?.id).toBe('professional');
    expect(restored.time()).toBe('09:20');
    expect(restored.step()).toBe(2);
    expect(week).toHaveBeenCalledWith('salon', 'service', 'professional', '2030-01-02');
  });
  it('shows an unavailable message for an invalid public link without showing search', () => {
    const { api, fixture } = setup('invalid');
    vi.spyOn(api, 'resolveLink').mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 404 })),
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Agenda indisponível');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });
  function setup(token?: string, tab?: string) {
    TestBed.configureTestingModule({
      imports: [Booking],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: new Map(tab ? [['tab', tab]] : []),
              paramMap: convertToParamMap(token ? { token } : {}),
            },
          },
        },
      ],
    });
    const api = TestBed.inject(BookingService);
    registerIcons(TestBed.inject(MatIconRegistry), TestBed.inject(DomSanitizer));
    const fixture = TestBed.createComponent(Booking);
    const c = fixture.componentInstance;
    c.establishment.set({
      id: 'salon',
      name: 'Bela',
      address: '',
      cnpj: '',
      type: '',
      timeZone: 'America/Bahia',
    });
    c.service.set({
      id: 'service',
      establishmentId: 'salon',
      name: 'Manicure',
      category: 'Unhas',
      durationMinutes: 40,
      active: true,
    });
    c.professional.set({ id: 'professional', name: 'Cleide', jobTitle: 'Manicure' });
    c.date.set('2030-01-02');
    c.periods.set([{ dayOfWeek: 3, startMinute: 540, endMinute: 1320 }]);
    c.windows.set([{ start: '2030-01-02T12:00:00Z', end: '2030-01-02T14:00:00Z' }]);
    return { c, api, fixture };
  }
  it.each(['   ', 'Ana'])('preserves a linked selection for an incomplete profile (%s)', (name) => {
    const { c, api } = setup();
    c.auth.token.set('test');
    c.auth.identity.set({
      user: { id: 'customer', name, email: 'a@example.org', customerEnabled: true },
      memberships: [],
    });
    c.linkToken.set('link');
    c.changeTime('09:20');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const book = vi.spyOn(api, 'book');
    c.confirm();
    expect(book).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/meus-dados'], {
      queryParams: { returnUrl: '/agendar/link' },
    });
    expect(JSON.parse(sessionStorage.getItem('bc-booking-draft')!).time).toBe('09:20');
  });
  it('scrolls and focuses the newly rendered booking step after each advance', () => {
    const { c, api, fixture } = setup();
    const service = c.service()!;
    const professional = c.professional()!;
    vi.spyOn(api, 'professionals').mockReturnValue(of([professional]));
    vi.spyOn(api, 'availability').mockReturnValue(
      of({ timeZone: 'America/Bahia', serverNow: '2030-01-01T00:00:00Z', windows: [] }),
    );
    fixture.detectChanges();
    const panel = fixture.nativeElement.querySelector('.booking-main') as HTMLElement;
    const scroll = vi.fn();
    panel.scrollIntoView = scroll;
    c.chooseService(service);
    fixture.detectChanges();
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(document.activeElement?.textContent).toContain('Com quem você quer se cuidar?');
    c.chooseProfessional(professional);
    fixture.detectChanges();
    expect(scroll).toHaveBeenCalledTimes(2);
    expect(document.activeElement?.textContent).toContain('Encontre o melhor horário');
  });
  it('confirms from the time step only once while pending', async () => {
    const { c, api, fixture } = setup();
    c.auth.token.set('test');
    c.step.set(2);
    c.changeTime('09:20');
    const request = new Subject<Appointment>();
    vi.spyOn(api, 'book').mockReturnValue(request);
    fixture.detectChanges();
    await fixture.whenStable();
    const button = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent.includes('Confirmar agendamento'))!;
    button.click();
    button.click();
    expect(api.book).toHaveBeenCalledTimes(1);
    expect(TestBed.inject(LoadingService).blockingLabel()).toBe('Confirmando agendamento…');
    request.error({ status: 500 });
    expect(TestBed.inject(LoadingService).blockingLabel()).toBe('');
    expect(c.submitting()).toBe(false);
    expect(c.steps).toHaveLength(3);
  });
  it('displays the current Material tab after navigation', async () => {
    const { c, fixture } = setup(undefined, 'meus');
    c.auth.token.set('test');
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const selected = () =>
      fixture.nativeElement.querySelector('[role="tab"][aria-selected="true"]')?.textContent.trim();
    expect(selected()).toBe('Meus agendamentos');
    fixture.nativeElement.querySelector('[role="tab"]').click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(c.showMyBookings()).toBe(false);
    expect(selected()).toBe('Agendar');
  });
  it('restores the appointments tab and returns to scheduling for another service', () => {
    const { c } = setup(undefined, 'meus');
    c.auth.token.set('test');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    c.ngOnInit();
    expect(c.showMyBookings()).toBe(true);
    c.another();
    expect(c.showMyBookings()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { tab: null, establishment: 'salon' } }),
    );
  });
  it('rejects past dates and clears the slot when the day changes', () => {
    const { c, api } = setup();
    c.changeTime('09:20');
    const refresh = vi
      .spyOn(api, 'availability')
      .mockReturnValue(
        of({ timeZone: 'America/Bahia', serverNow: '2030-01-02T11:00:00Z', windows: [] }),
      );
    c.changeDate('2000-01-01');
    expect(refresh).not.toHaveBeenCalled();
    expect(c.time()).toBe('09:20');
    c.changeDate(c.today());
    expect(c.time()).toBe('');
    expect(refresh).toHaveBeenCalledOnce();
  });
  it('expires an open selection at the exact start instant', () => {
    const { c, api } = setup();
    c.changeTime('09:20');
    const book = vi.spyOn(api, 'book');
    c.auth.token.set('test');
    const now = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2030-01-02T12:20:00Z'));
    try {
      c.confirm();
      expect(c.visibleWindows()[0].start).toBe('2030-01-02T12:40:00.000Z');
      expect(c.startsAt()).toBe('');
      expect(book).not.toHaveBeenCalled();
    } finally {
      now.mockRestore();
    }
  });
  it('uses only slot buttons and the shared calendar with a minimum date', async () => {
    const { c, fixture } = setup();
    c.step.set(2);
    fixture.detectChanges();
    await fixture.whenStable();
    const page = fixture.nativeElement;
    expect(page.querySelector('input[type=time]')).toBeNull();
    expect(page.textContent).not.toContain('Horários no fuso');
    expect(page.querySelector('app-day-picker input').readOnly).toBe(true);
    expect(page.querySelector('.booking-bottom .button').disabled).toBe(true);
    page.querySelector('.window-list .window').click();
    fixture.detectChanges();
    expect(page.querySelector('.window.selected').getAttribute('aria-pressed')).toBe('true');
    expect(page.querySelector('.booking-bottom .button').disabled).toBe(false);
    c.date.set(c.today());
    fixture.detectChanges();
    expect(page.querySelector('[aria-label="Dia anterior"]').disabled).toBe(true);
  });
  it('offers starts every twenty minutes and requires the full duration to fit', () => {
    const { c } = setup();
    c.changeTime('09:20');
    expect(c.startsAt()).toBe('2030-01-02T12:20:00.000Z');
    c.changeTime('10:20');
    expect(c.startsAt()).toBe('2030-01-02T13:20:00.000Z');
    c.changeTime('09:07');
    expect(c.startsAt()).toBe('');
    c.changeTime('10:40');
    expect(c.startsAt()).toBe('');
  });
  it('shows the authoritative price and duration returned by the server on confirmation', () => {
    const { c, api } = setup();
    TestBed.inject(AuthService).token.set('test');
    c.changeTime('09:20');
    vi.spyOn(api, 'book').mockReturnValue(
      of({
        id: 'own',
        status: 'Confirmed',
        startsAt: '2030-01-02T12:20:00Z',
        endsAt: '2030-01-02T13:20:00Z',
        durationMinutes: 60,
        price: 95,
      } as Appointment),
    );
    c.confirm();
    expect(c.completed()).toBe(true);
    expect(c.service()?.durationMinutes).toBe(60);
    expect(c.service()?.price).toBe(95);
    expect(c.reservation()).toMatchObject({
      id: 'own',
      serviceName: 'Manicure',
      professionalName: 'Cleide',
      establishmentName: 'Bela',
    });
    c.clearConfirmation('own');
    expect(c.completed()).toBe(false);
    expect(c.reservation()).toBeUndefined();
  });
  it('refreshes availability after a concurrent booking conflict', () => {
    const { c, api } = setup();
    TestBed.inject(AuthService).token.set('test');
    c.changeTime('09:20');
    c.step.set(2);
    vi.spyOn(api, 'book').mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    vi.spyOn(api, 'availability').mockReturnValue(
      of({ timeZone: 'America/Bahia', serverNow: '2030-01-02T10:00:00Z', windows: [] }),
    );
    c.confirm();
    expect(c.step()).toBe(2);
    expect(c.windows()).toEqual([]);
    expect(c.completed()).toBe(false);
  });
});
