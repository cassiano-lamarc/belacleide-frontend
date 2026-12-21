import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { TenantService } from '../../core/tenant.service';
import { Appointment } from '../../core/models';
import { Calendar } from './calendar';
describe('Calendar cancellation visibility', () => {
  it('restricts provider cancellation to their own customer reservations', () => {
    TestBed.configureTestingModule({
      imports: [Calendar],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { data: { team: true } } } },
      ],
    });
    TestBed.inject(AuthService).identity.set({
      user: { id: 'user', name: 'Ana', email: 'ana@gmail.com' },
      memberships: [
        {
          id: 'm',
          establishmentId: 'e',
          establishmentName: 'Bela',
          role: 'Provider',
          jobTitle: 'Manicure',
        },
      ],
    });
    TestBed.inject(TenantService).select('e');
    const c = TestBed.createComponent(Calendar).componentInstance;
    expect(c.canCancel({ customerId: 'other', status: 'Confirmed' } as Appointment)).toBe(false);
    expect(c.canCancel({ customerId: 'user', status: 'Confirmed' } as Appointment)).toBe(true);
    expect(c.canCancel({ customerId: 'user', status: 'Cancelled' } as Appointment)).toBe(false);
  });
});
