import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../../core/auth/auth.service';
import { CustomerBookings } from './customer-bookings';
import { environment } from '../../../environments/environment';
import { Appointment } from '../../core/models';

describe('Customer establishment history', () => {
  function setup() {
    TestBed.configureTestingModule({
      imports: [CustomerBookings],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(AuthService).token.set('signed-in');
    const fixture = TestBed.createComponent(CustomerBookings);
    fixture.componentRef.setInput('establishmentId', 'salon');
    const http = TestBed.inject(HttpTestingController);
    const appointment: Appointment = {
      id: 'own',
      establishmentId: 'salon',
      customerId: 'user',
      membershipId: 'professional',
      startsAt: '2030-01-02T12:00:00Z',
      endsAt: '2030-01-02T12:30:00Z',
      durationMinutes: 30,
      status: 'Confirmed',
      serviceName: 'Manicure',
      professionalName: 'Cleide',
      customerName: 'Cliente',
      establishmentName: 'Bela',
      timeZone: 'America/Bahia',
    };
    fixture.detectChanges();
    http
      .expectOne(environment.apiUrl + '/establishments/salon/my-appointments?page=1&history=false')
      .flush([appointment]);
    return { fixture, c: fixture.componentInstance, http, appointment };
  }
  it('opens history on page one without cancellation or rescheduling actions', () => {
    const { fixture, c, http, appointment } = setup();
    fixture.detectChanges();
    c.open(appointment, false);
    c.page.set(2);
    fixture.nativeElement.querySelectorAll('[mat-tab-link]')[1].click();
    fixture.detectChanges();
    http
      .expectOne(environment.apiUrl + '/establishments/salon/my-appointments?page=1&history=true')
      .flush([
        appointment,
        {
          ...appointment,
          id: 'other',
          status: 'Cancelled',
          cancelledAt: appointment.startsAt,
          cancellationReason: 'Viagem',
        },
      ]);
    fixture.detectChanges();
    const page = fixture.nativeElement;
    expect(page.querySelectorAll('.reservations article')).toHaveLength(2);
    expect(page.textContent).toContain('Encerrado');
    expect(page.textContent).toContain('Viagem');
    expect(page.querySelector('.reservations button')).toBeNull();
    expect(c.action()).toBeNull();
    http.verify();
  });
  it('requires a reason and opens the new booking only after the previous cancellation succeeds', () => {
    const { c, http, appointment } = setup();
    const reschedule = vi.spyOn(c.reschedule, 'emit');
    c.open(appointment, true);
    c.cancel();
    http.expectNone((r) => r.method === 'POST');
    c.reason.set('Trocar o horário');
    c.cancel();
    const request = http.expectOne(
      environment.apiUrl + '/establishments/salon/my-appointments/own/cancel',
    );
    expect(request.request.body).toEqual({ reason: 'Trocar o horário' });
    expect(reschedule).not.toHaveBeenCalled();
    request.flush({});
    expect(reschedule).toHaveBeenCalledOnce();
    http.verify();
  });
  it('keeps the previous booking and its form when cancellation fails', () => {
    const { c, http, appointment } = setup();
    const reschedule = vi.spyOn(c.reschedule, 'emit');
    c.open(appointment, true);
    c.reason.set('Trocar');
    c.cancel();
    http
      .expectOne(environment.apiUrl + '/establishments/salon/my-appointments/own/cancel')
      .flush({}, { status: 404, statusText: 'Not Found' });
    expect(reschedule).not.toHaveBeenCalled();
    expect(c.rows()[0].status).toBe('Confirmed');
    expect(c.action()).not.toBeNull();
    http.verify();
  });
});
