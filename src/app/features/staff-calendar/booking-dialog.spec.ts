import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';
import { BookingService } from '../booking/booking.service';
import { CalendarService } from './calendar.service';
import { PanelBookingDialog, BookingDialogData } from './booking-dialog';
import { Appointment } from '../../core/models';

describe('Booking from the management panel', () => {
  const first = '2030-01-02T12:00:00Z';
  const later = '2030-01-02T13:00:00Z';
  function setup(appointment?: Appointment) {
    const api = {
      customers: vi.fn().mockReturnValue(of([])),
      createCustomer: vi
        .fn()
        .mockReturnValue(of({ id: 'new', name: 'Ana', email: null, phone: null })),
      slots: vi
        .fn()
        .mockReturnValue(
          of({
            starts: [first, later],
            timeZone: 'America/Sao_Paulo',
            serverNow: '2026-12-15T12:00:00Z',
          }),
        ),
      book: vi.fn().mockReturnValue(of({})),
      cancel: vi.fn().mockReturnValue(of({})),
    };
    const booking = {
      services: vi
        .fn()
        .mockReturnValue(
          of([{ id: 'service', name: 'Corte', durationMinutes: 40, price: 75.5, active: true }]),
        ),
      professionals: vi
        .fn()
        .mockReturnValue(of([{ id: 'professional', name: 'Cleide', jobTitle: 'Cabeleireira' }])),
    };
    const ref = { close: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        {
          provide: MAT_DIALOG_DATA,
          useValue: {
            tenant: 'salon',
            date: '2030-01-02',
            timeZone: 'America/Sao_Paulo',
            canManage: true,
            canCancel: true,
            appointment,
          } satisfies BookingDialogData,
        },
        { provide: MatDialogRef, useValue: ref },
        { provide: BookingService, useValue: booking },
        { provide: CalendarService, useValue: api },
      ],
    });
    const fixture = TestBed.createComponent(PanelBookingDialog);
    return { c: fixture.componentInstance, api, ref, fixture };
  }
  it('uses catalog defaults and preserves the booking while adding and selecting a customer', () => {
    const { c, api } = setup();
    c.serviceChanged('service');
    expect(c.form.durationMinutes).toBe(40);
    expect(c.form.price).toBe(75.5);
    c.timeText.set('09:00');
    c.creatingCustomer.set(true);
    c.newCustomer = { name: 'Ana', email: '', phone: '71999999999' };
    c.saveCustomer();
    expect(c.customer()?.id).toBe('new');
    expect(c.creatingCustomer()).toBe(false);
    expect(c.form.serviceId).toBe('service');
    expect(c.form.membershipId).toBe('professional');
    expect(c.startsAt()).toBe(first);
    c.save();
    expect(api.book).toHaveBeenCalledWith(
      'salon',
      expect.objectContaining({
        customerId: 'new',
        startsAt: first,
        durationMinutes: 40,
        price: 75.5,
      }),
      expect.any(String),
      undefined,
    );
  });
  it('refreshes the effective duration and clears only an unavailable time', () => {
    const { c, api } = setup();
    c.serviceChanged('service');
    c.timeText.set('09:00');
    c.selectCustomer({ id: 'customer', name: 'Ana', email: null, phone: null });
    api.slots.mockReturnValue(
      of({ starts: [later], timeZone: 'America/Sao_Paulo', serverNow: '2026-12-15T12:00:00Z' }),
    );
    c.form.durationMinutes = 60;
    c.form.price = 100;
    c.loadSlots();
    expect(api.slots).toHaveBeenLastCalledWith(
      'salon',
      'service',
      'professional',
      '2030-01-02',
      60,
      undefined,
    );
    expect(c.timeText()).toBe('');
    expect(c.customer()?.id).toBe('customer');
    expect(c.form.price).toBe(100);
    c.timeText.set('09:17');
    c.save();
    expect(api.book).not.toHaveBeenCalled();
  });
  it('preserves the form and offers refreshed times after a booking conflict', () => {
    const { c, api, ref } = setup();
    c.serviceChanged('service');
    c.selectCustomer({ id: 'customer', name: 'Ana', email: null, phone: null });
    c.timeText.set('09:00');
    api.book.mockReturnValue(throwError(() => ({ status: 409 })));
    api.slots.mockReturnValue(
      of({ starts: [later], timeZone: 'America/Sao_Paulo', serverNow: '2026-12-15T12:00:00Z' }),
    );
    c.save();
    expect(ref.close).not.toHaveBeenCalled();
    expect(c.customer()?.id).toBe('customer');
    expect(c.form.serviceId).toBe('service');
    expect(c.form.price).toBe(75.5);
    expect(c.timeText()).toBe('');
    expect(c.message()).toContain('dados foram mantidos');
    expect(c.slots()).toEqual([later]);
  });
  it('opens details before editing and submits an atomic reschedule for the existing reservation', () => {
    const appointment = {
      id: 'reservation',
      serviceId: 'service',
      localCustomerId: 'local',
      customerId: null,
      customerName: 'Ana',
      membershipId: 'professional',
      startsAt: first,
      durationMinutes: 60,
      price: 80,
      status: 'Confirmed',
    } as Appointment;
    const { c, api } = setup(appointment);
    expect(c.editing()).toBe(false);
    c.editing.set(true);
    c.timeText.set('10:00');
    c.save();
    expect(api.book).toHaveBeenCalledWith(
      'salon',
      expect.objectContaining({
        customerId: 'local',
        startsAt: later,
        durationMinutes: 60,
        price: 80,
      }),
      expect.any(String),
      'reservation',
    );
    expect(appointment.startsAt).toBe(first);
  });
});
