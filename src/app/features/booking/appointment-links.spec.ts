import { registerIcons } from '../../shared/ui/icons';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { Appointment, Establishment } from '../../core/models';
import { AppointmentActions } from './appointment-actions';
import { destination, events, guestCalendar } from './appointment-links';
import { environment } from '../../../environments/environment';

const e = {
  name: 'Café & Luz',
  address: 'Rua A & B, 3 #2',
  latitude: -13,
  longitude: -38.5,
} as Establishment;
const a = {
  id: 'own',
  status: 'Confirmed',
  serviceName: 'Pé & mão',
  establishmentName: e.name,
  professionalName: 'Lú',
  customerId: 'private',
  startsAt: '2099-01-01T10:00:00-03:00',
  endsAt: '2099-01-01T11:13:00-03:00',
  address: e.address,
} as Appointment;
const params = (url: string) => new URL(url).searchParams;
it('prioriza coordenadas e preserva parâmetros do Uber', () => {
  const l = destination(e)!;
  expect(params(l.route).get('destination')).toBe('-13,-38.5');
  expect(params(l.waze).get('ll')).toBe('-13,-38.5');
  expect(params(l.uber!).get('dropoff[nickname]')).toBe(e.name);
  expect(params(l.uber!).get('dropoff[formatted_address]')).toBe(e.address);
});
it('usa endereço para pares inválidos e omite destinos ausentes', () => {
  for (const change of [
    { latitude: NaN },
    { longitude: Infinity },
    { latitude: 91 },
    { longitude: -181 },
    { latitude: null },
  ]) {
    const l = destination({ ...e, ...change })!;
    expect(params(l.map).get('query')).toBe(e.address);
    expect(params(l.waze).get('q')).toBe(e.address);
    expect(l.uber).toBeNull();
  }
  expect(destination({ ...e, address: ' ', latitude: null })).toBeNull();
});
it('exporta em UTC só reservas futuras confirmadas', () => {
  const c = events(a, e.address)!;
  expect(params(c.google).get('dates')).toBe('20990101T130000Z/20990101T141300Z');
  expect(params(c.google).get('text')).toBe('Pé & mão – Café & Luz');
  expect(params(c.outlook).get('enddt')).toBe('2099-01-01T14:13:00.000Z');
  expect(c.google + c.outlook).not.toContain('private');
  expect(events(a, e.address, Date.parse(a.startsAt))).toBeNull();
  expect(events({ ...a, status: 'Cancelled' }, e.address)).toBeNull();
});
it('aguarda ação e informa erro no download', () => {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  registerIcons(TestBed.inject(MatIconRegistry), TestBed.inject(DomSanitizer));
  const fixture = TestBed.createComponent(AppointmentActions);
  fixture.componentRef.setInput('appointment', a);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  http.verify();
  const trigger = fixture.nativeElement.querySelector('button[aria-haspopup]');
  trigger.click();
  fixture.detectChanges();
  const items = Array.from(document.querySelectorAll('[role=menuitem]'), (el) =>
    el.textContent?.trim(),
  );
  expect(items).toEqual([
    'Apple Calendar (.ics)',
    'Google Calendar',
    'Outlook',
    'Baixar arquivo .ics',
  ]);
  fixture.componentInstance.download();
  const request = http.expectOne(environment.apiUrl + '/appointments/own/calendar');
  expect(request.request.responseType).toBe('blob');
  request.flush(new Blob(), { status: 409, statusText: 'Conflict' });
  expect(fixture.componentInstance.busy()).toBe(false);
  expect(fixture.componentInstance.message()).toContain('Não foi possível');
});

it('exporta ICS de visitante sem credenciais e dobra linhas em UTF-8', () => {
  const text = guestCalendar(a, 'São '.repeat(40) + '\nX-FAKE:1');
  expect(text).toContain('DTSTART:20990101T130000Z');
  expect(text).toContain('UID:own@bela-cleide');
  expect(text).not.toContain('private');
  expect(text).not.toContain('\r\nX-FAKE');
  for (const line of text.split('\r\n'))
    expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
});
