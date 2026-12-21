import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BookingService } from './booking.service';
import { environment } from '../../../environments/environment';
describe('Public booking API contract', () => {
  it('sends discovery filters to the API and keeps professional selection scoped to its service', () => {
    TestBed.configureTestingModule({providers:[provideHttpClient(), provideHttpClientTesting()]});
    const api = TestBed.inject(BookingService), http = TestBed.inject(HttpTestingController);
    api.establishments('name=cleide&page=2').subscribe();
    http.expectOne(environment.apiUrl + '/establishments?name=cleide&page=2').flush({items:[],total:0});
    api.professionals('salon','service').subscribe();
    http.expectOne(environment.apiUrl + '/establishments/salon/professionals?serviceId=service').flush([]);
    http.verify();
  });
});
