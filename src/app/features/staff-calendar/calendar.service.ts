import { inject, Injectable } from '@angular/core';
import { ApiService } from '../../core/http/api.service';
import { Appointment, Customer, Notice, PanelDay } from '../../core/models';
export interface AppointmentDetails extends Appointment {
  completedAppointmentsCount?: number;
  customerPhone: string | null;
  customerEmail: string | null;
  createdAt: string | null;
  cancelledByName: string | null;
}
export interface PanelBookingInput {
  customerId: string;
  serviceId: string;
  membershipId: string;
  startsAt: string;
  durationMinutes: number;
  price: number;
}
@Injectable({ providedIn: 'root' })
export class CalendarService {
  private readonly api = inject(ApiService);
  details(tenant: string, id: string) {
    return this.api.get<AppointmentDetails>(
      '/appointments/' +
        encodeURIComponent(id) +
        '/details?establishmentId=' +
        encodeURIComponent(tenant),
    );
  }
  day(tenant: string, date?: string) {
    return this.api.get<PanelDay>(
      '/establishments/' + tenant + '/panel/day' + (date ? '?date=' + date : ''),
    );
  }
  customers(tenant: string, query: string) {
    return this.api.get<Customer[]>(
      '/establishments/' + tenant + '/panel/customers?query=' + encodeURIComponent(query),
    );
  }
  createCustomer(tenant: string, input: { name: string; email: string; phone: string }) {
    return this.api.post<Customer>('/establishments/' + tenant + '/panel/customers', input);
  }
  slots(
    tenant: string,
    serviceId: string,
    membershipId: string,
    date: string,
    durationMinutes: number,
    appointmentId?: string,
  ) {
    const query = new URLSearchParams({
      serviceId,
      membershipId,
      date,
      durationMinutes: String(durationMinutes),
      ...(appointmentId ? { appointmentId } : {}),
    });
    return this.api.get<{ timeZone: string; serverNow: string; starts: string[] }>(
      '/establishments/' + tenant + '/panel/slots?' + query,
    );
  }
  book(tenant: string, input: PanelBookingInput, key: string, appointmentId?: string) {
    const path = '/establishments/' + tenant + '/panel/appointments';
    return appointmentId
      ? this.api.put<Appointment>(path + '/' + appointmentId, input, { 'Idempotency-Key': key })
      : this.api.post<Appointment>(path, input, { 'Idempotency-Key': key });
  }
  appointments(tenant: string | null, date: string, page = 1, appointmentId?: string) {
    return this.api.get<Appointment[]>(
      '/appointments?page=' +
        page +
        (appointmentId ? '&appointmentId=' + encodeURIComponent(appointmentId) : '') +
        (tenant ? '&establishmentId=' + tenant + '&date=' + date : ''),
    );
  }
  complete(id: string, tenant: string) {
    return this.api.post<Appointment>(
      '/appointments/' + id + '/complete?establishmentId=' + tenant,
      {},
    );
  }
  cancel(id: string, reason: string, establishmentId?: string) {
    return this.api.post<Appointment>('/appointments/' + id + '/cancel', {
      reason,
      establishmentId,
    });
  }
  notifications(tenant: string) {
    return this.api.get<Notice[]>('/establishments/' + tenant + '/notifications');
  }
  read(tenant: string, id: string) {
    return this.api.put('/establishments/' + tenant + '/notifications/' + id + '/read', {});
  }
}
