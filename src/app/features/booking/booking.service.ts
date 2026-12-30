import { inject, Injectable } from '@angular/core';
import { ApiService } from '../../core/http/api.service';
import {
  Appointment,
  Availability,
  AvailabilityWeek,
  Establishment,
  OpeningPeriod,
  Professional,
  Service,
} from '../../core/models';
@Injectable({ providedIn: 'root' })
export class BookingService {
  private readonly api = inject(ApiService);
  establishments(query = '') {
    return this.api.get<{ items: Establishment[]; total: number }>('/establishments?' + query);
  }
  regions(city = '') {
    return this.api.get<{ cities: string[]; locations: string[] }>(
      '/establishments/regions?city=' + encodeURIComponent(city),
    );
  }
  location(latitude: number, longitude: number) {
    return this.api.get<{ city: string | null }>(
      '/location?' +
        new URLSearchParams({ latitude: String(latitude), longitude: String(longitude) }),
    );
  }
  profile(id: string) {
    return this.api.get<{
      establishment: Establishment;
      periods: OpeningPeriod[];
      services: Service[];
    }>('/establishments/' + id + '/public');
  }
  resolveLink(token: string) {
    return this.api.get<{
      establishment: Establishment;
      periods: OpeningPeriod[];
      services: Service[];
    }>('/establishments/booking-links/' + encodeURIComponent(token));
  }
  week(id: string, serviceId: string, membershipId: string, start?: string) {
    const query = new URLSearchParams({ serviceId, membershipId, ...(start ? { start } : {}) });
    return this.api.get<AvailabilityWeek>('/establishments/' + id + '/availability/week?' + query);
  }
  services(id: string) {
    return this.api.get<Service[]>('/establishments/' + id + '/services');
  }
  professionals(id: string, serviceId: string) {
    return this.api.get<Professional[]>(
      '/establishments/' + id + '/professionals?serviceId=' + serviceId,
    );
  }
  availability(id: string, serviceId: string, membershipId: string, date: string) {
    return this.api.get<Availability>(
      '/establishments/' +
        id +
        '/availability?serviceId=' +
        serviceId +
        '&membershipId=' +
        membershipId +
        '&date=' +
        date,
    );
  }
  guest(body: unknown) {
    return this.api.post<Appointment>('/public/booking', body);
  }
  book(
    establishmentId: string,
    serviceId: string,
    membershipId: string,
    startsAt: string,
    key: string,
  ) {
    return this.api.post<Appointment>(
      '/appointments',
      { establishmentId, serviceId, membershipId, startsAt },
      { 'Idempotency-Key': key },
    );
  }
}
