import { DayPicker } from '../../shared/ui/day-picker';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { registerIcons } from '../../shared/ui/icons';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { PanelDay, Role } from '../../core/models';
import { CalendarService } from './calendar.service';
import { ManagementCalendar } from './management-calendar';

describe('Management agenda', () => {
  afterEach(() => {
    sessionStorage.removeItem('bc-tenant');
    vi.unstubAllGlobals();
  });
  function setup(role: Role = 'Admin') {
    const dialog = { open: vi.fn().mockReturnValue({ afterClosed: () => of(false) }) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: CalendarService,
          useValue: {
            day: vi.fn().mockReturnValue(of(null)),
            notifications: vi.fn().mockReturnValue(of([])),
          },
        },
        { provide: MatDialog, useValue: dialog },
      ],
    });
    TestBed.inject(AuthService).identity.set({
      user: { id: 'admin', name: 'Admin', email: 'admin@example.com' },
      memberships: [
        {
          id: 'membership',
          establishmentId: 'salon',
          establishmentName: 'Bela',
          role,
          jobTitle: 'Equipe',
        },
      ],
    });
    registerIcons(TestBed.inject(MatIconRegistry), TestBed.inject(DomSanitizer));
    const fixture = TestBed.createComponent(ManagementCalendar);
    const c = fixture.componentInstance;
    const snapshot: PanelDay = {
      establishmentName: 'Bela',
      timeZone: 'America/Sao_Paulo',
      serverNow: '2030-01-02T11:00:00Z',
      today: '2030-01-02',
      date: '2030-01-02',
      professionals: [{ id: 'professional', name: 'Cleide', jobTitle: 'Cabelo' }],
      periods: [
        { dayOfWeek: 3, startMinute: 540, endMinute: 720 },
        { dayOfWeek: 3, startMinute: 840, endMinute: 1080 },
      ],
      blocks: [],
      appointments: [
        {
          id: 'reservation',
          establishmentId: 'salon',
          customerId: 'customer',
          membershipId: 'professional',
          startsAt: '2030-01-02T12:00:00Z',
          endsAt: '2030-01-02T13:00:00Z',
          durationMinutes: 60,
          status: 'Confirmed',
          customerName: 'Júlia',
          serviceName: 'Corte',
          professionalName: 'Cleide',
          establishmentName: 'Bela',
          timeZone: 'America/Sao_Paulo',
        },
      ],
      nextAppointment: {
        id: 'reservation',
        startsAt: '2030-01-02T12:00:00Z',
        customerName: 'Júlia',
        serviceName: 'Corte',
      },
    };
    c.snapshot.set(snapshot);
    return { c, snapshot, dialog, fixture };
  }
  it('keeps the local weekday when crossing a year boundary', () => {
    const { c } = setup();
    expect(c.week().map((day) => day.number)).toEqual([30, 31, 1, 2, 3, 4, 5]);
    c.moveWeek(-1);
    expect(c.displayedDate()).toBe('2029-12-26');
    c.moveWeek(1);
    expect(c.displayedDate()).toBe('2030-01-02');
  });
  it('renders simultaneous appointments independently and preserves the date on close', () => {
    const { fixture, c, snapshot, dialog } = setup();
    fixture.detectChanges();
    c.loading.set(false);
    const first = snapshot.appointments[0];
    c.snapshot.set({
      ...snapshot,
      appointments: [
        { ...first, id: 'later', startsAt: '2030-01-02T14:00:00Z' },
        first,
        { ...first, id: 'second', customerName: 'Ana' },
      ],
    });
    fixture.detectChanges();
    const cards = fixture.nativeElement.querySelectorAll('.appointment');
    expect(cards).toHaveLength(3);
    expect(cards[1].textContent).toContain('Ana');
    expect(cards[1].querySelector('app-avatar mat-icon')).toBeTruthy();
    cards[1].click();
    expect(dialog.open).toHaveBeenCalledOnce();
    expect(c.displayedDate()).toBe(snapshot.date);
    expect(fixture.nativeElement.querySelectorAll('.days button')).toHaveLength(7);
  });
  it('shows loading, retry and empty states without offering creation to a provider', () => {
    const { fixture, c, snapshot } = setup('Provider');
    fixture.detectChanges();
    const root = fixture.nativeElement;
    expect(root.querySelector('app-skeleton')).toBeTruthy();
    c.loading.set(false);
    c.failed.set(true);
    fixture.detectChanges();
    const retry = vi.spyOn(c, 'refresh');
    root.querySelector('[role=alert] button').click();
    expect(retry).toHaveBeenCalledOnce();
    fixture.detectChanges();
    c.failed.set(false);
    c.loading.set(false);
    c.snapshot.set({ ...snapshot, appointments: [] });
    fixture.detectChanges();
    expect(root.querySelector('.empty').textContent).toContain('Nenhum atendimento');
    expect(root.querySelector('.create')).toBeNull();
  });
  it('filters clients without making their occupied blocks free and preserves the next appointment', () => {
    const { c, snapshot } = setup();
    c.query.set('julia');
    expect(c.rows()).toHaveLength(1);
    c.query.set('Outro');
    expect(c.rows()).toHaveLength(0);
    expect(c.appointmentAt(snapshot.professionals[0], 560)?.id).toBe('reservation');
    expect(c.snapshot()?.nextAppointment?.customerName).toBe('Júlia');
    expect(c.isWorking(snapshot.professionals[0], 780)).toBe(false);
    expect(c.isWorking(snapshot.professionals[0], 840)).toBe(true);
  });
  it('navigates dates using the displayed local calendar date', () => {
    const { c } = setup();
    const fixture = TestBed.createComponent(DayPicker);
    fixture.componentRef.setInput('value', c.displayedDate());
    const picker = fixture.componentInstance;
    picker.changed.subscribe((d) => c.date.set(d));
    picker.moveDay(1);
    expect(c.date()).toBe('2030-01-03');
    fixture.componentRef.setInput('value', c.date());
    picker.moveDay(-1);
    expect(c.date()).toBe('2030-01-02');
    c.today();
    expect(c.date()).toBe('');
  });
  it('opens a full-screen booking on mobile and preserves the chosen establishment and professional', () => {
    const { c, snapshot, dialog } = setup();
    vi.stubGlobal('innerWidth', 390);
    c.open(undefined, snapshot.professionals[0], 840);
    expect(dialog.open).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        width: '100vw',
        height: '100dvh',
        data: expect.objectContaining({
          tenant: 'salon',
          membershipId: 'professional',
          startLabel: '14:00',
          canManage: true,
        }),
      }),
    );
  });
  it('allows providers to see details but keeps administrative reservation actions restricted', () => {
    const { c, snapshot, dialog } = setup('Provider');
    expect(c.canManage()).toBe(false);
    c.open();
    expect(dialog.open).not.toHaveBeenCalled();
    c.open(snapshot.appointments[0]);
    expect(dialog.open).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        data: expect.objectContaining({ canManage: false, canCancel: false }),
      }),
    );
  });
});
