import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { registerIcons } from '../../shared/ui/icons';
import { environment } from '../../../environments/environment';
import { contactNumber, DetailsAction } from './appointment-details';

it('opens details on demand, scopes by tenant, renders recorded values, and closes', async () => {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  registerIcons(TestBed.inject(MatIconRegistry), TestBed.inject(DomSanitizer));
  const fixture = TestBed.createComponent(DetailsAction);
  fixture.componentRef.setInput('tenant', 'salon');
  fixture.componentRef.setInput('appointmentId', 'booking');
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  const path = environment.apiUrl + '/appointments/booking/details?establishmentId=salon';
  http.expectNone(path);
  fixture.nativeElement.querySelector('button').click();
  fixture.detectChanges();
  const dialog = document.querySelector('mat-dialog-container')!;
  expect(dialog.textContent).toContain('Carregando');
  http.expectOne(path).flush({
    id: 'booking',
    customerName: 'Ana',
    customerPhone: '(71) 99999-9999',
    customerEmail: 'ana@example.com',
    timeZone: 'America/Bahia',
    price: 87.5,
    durationMinutes: 40,
    startsAt: '2030-01-02T12:00:00Z',
    endsAt: '2030-01-02T12:40:00Z',
    createdAt: '2029-12-30T11:00:00Z',
    status: 'Confirmed',
  });
  await fixture.whenStable();
  TestBed.tick();
  for (const value of [
    'Ana',
    'ana@example.com',
    '09:00 às 09:40',
    '30/12/2029',
    '02/01/2030',
    '87,50',
    '40 min',
  ])
    expect(dialog.textContent).toContain(value);
  expect(dialog.querySelector('a[href="tel:+5571999999999"]')).toBeTruthy();
  expect(
    dialog.querySelector('a[href="https://wa.me/5571999999999"]')?.getAttribute('target'),
  ).toBe('_blank');
  expect(dialog.querySelector('input')).toBeNull();
  (dialog.querySelector('button') as HTMLButtonElement).click();
  await fixture.whenStable();
  await vi.waitFor(() => expect(TestBed.inject(MatDialog).openDialogs).toHaveLength(0));
  http.verify();
});

it('reports permission failures without displaying customer data', async () => {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  registerIcons(TestBed.inject(MatIconRegistry), TestBed.inject(DomSanitizer));
  const fixture = TestBed.createComponent(DetailsAction);
  fixture.componentRef.setInput('tenant', 'salon');
  fixture.componentRef.setInput('appointmentId', 'other');
  fixture.detectChanges();
  fixture.componentInstance.open();
  TestBed.inject(HttpTestingController)
    .expectOne(environment.apiUrl + '/appointments/other/details?establishmentId=salon')
    .flush({}, { status: 403, statusText: 'Forbidden' });
  TestBed.tick();
  const dialog = document.querySelector('mat-dialog-container')!;
  expect(dialog.querySelector('[role=alert]')).not.toBeNull();
  expect(dialog.querySelector('dl')).toBeNull();
  TestBed.inject(MatDialog).closeAll();
  await fixture.whenStable();
});

it.each([
  ['+55 71 99999-9999', '5571999999999'],
  ['+1 (212) 555-1234', '12125551234'],
  ['11 3333-4444', '551133334444'],
  ['123', null],
  ['https://wa.me/71999999999', null],
  ['', null],
])('normalizes %s for contact only', (phone, expected) =>
  expect(contactNumber(phone!)).toBe(expected),
);

it('requires a reason and submits the trimmed reason only once', async () => {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  registerIcons(TestBed.inject(MatIconRegistry), TestBed.inject(DomSanitizer));
  const fixture = TestBed.createComponent(DetailsAction);
  fixture.componentRef.setInput('tenant', 'salon');
  fixture.componentRef.setInput('appointmentId', 'booking');
  const http = TestBed.inject(HttpTestingController);
  fixture.componentInstance.open();
  http.expectOne(environment.apiUrl + '/appointments/booking/details?establishmentId=salon').flush({
    id: 'booking',
    startsAt: '2030-01-01T09:00:00Z',
    endsAt: '2030-01-01T10:00:00Z',
    timeZone: 'UTC',
    status: 'Confirmed',
    customerName: 'Ana',
    completedAppointmentsCount: 7,
  });
  const ref = TestBed.inject(MatDialog).openDialogs[0];
  const dialog = ref.componentInstance;
  dialog.cancelling.set(true);
  dialog.reason.set('   ');
  dialog.submit();
  const path = environment.apiUrl + '/appointments/booking/cancel';
  http.expectNone(path);
  dialog.reason.set('  Ausência  ');
  dialog.submit();
  dialog.submit();
  const req = http.expectOne(path);
  expect(req.request.body).toEqual({ reason: 'Ausência', establishmentId: 'salon' });
  req.flush({});
  await fixture.whenStable();
  http.verify();
});
