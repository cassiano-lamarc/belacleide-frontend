import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../../core/auth/auth.service';
import { provideRouter } from '@angular/router';
import { EstablishmentPage } from './establishment';
import { environment } from '../../../environments/environment';
describe('Opening editor', () => {
  it('supports multiple periods per day and removes only the selected period', () => {
    TestBed.configureTestingModule({
      imports: [EstablishmentPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const c = TestBed.createComponent(EstablishmentPage).componentInstance;
    c.add(1);
    c.add(1);
    expect(c.dayPeriods(1).length).toBe(2);
    c.change(c.periods()[0], 'endMinute', '12:07');
    expect(c.periods()[0].endMinute).toBe(727);
    c.remove(c.periods()[0]);
    expect(c.dayPeriods(1).length).toBe(1);
  });
  it('copies two periods over the other six days, opens closed days and waits for save', () => {
    TestBed.configureTestingModule({
      imports: [EstablishmentPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(AuthService).identity.set({
      user: { id: 'admin', name: 'Admin', email: 'admin@example.com' },
      memberships: [
        {
          id: 'm',
          establishmentId: 'salon',
          establishmentName: 'Bela',
          role: 'Admin',
          jobTitle: 'Gerente',
        },
      ],
    });
    const c = TestBed.createComponent(EstablishmentPage).componentInstance;
    c.periods.set([
      { dayOfWeek: 1, startMinute: 540, endMinute: 720 },
      { dayOfWeek: 1, startMinute: 780, endMinute: 1080 },
      { dayOfWeek: 2, startMinute: 600, endMinute: 900 },
    ]);
    c.repeatDay(1);
    expect(c.periods().length).toBe(14);
    for (let day = 0; day < 7; day++) {
      expect(c.dayPeriods(day)).toEqual([
        { dayOfWeek: day, startMinute: 540, endMinute: 720 },
        { dayOfWeek: day, startMinute: 780, endMinute: 1080 },
      ]);
    }
    c.change(c.dayPeriods(2)[0], 'startMinute', '10:00');
    expect(c.dayPeriods(1)[0].startMinute).toBe(540);
    TestBed.inject(HttpTestingController).expectNone((r) => r.method === 'PUT');
    c.saveOpening();
    const save = TestBed.inject(HttpTestingController).expectOne(
      environment.apiUrl + '/establishments/salon/opening',
    );
    expect(save.request.body.length).toBe(14);
    save.flush({ updated: true });
    TestBed.inject(HttpTestingController).verify();
  });
});
