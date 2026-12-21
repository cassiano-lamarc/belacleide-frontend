import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../../core/auth/auth.service';
import { environment } from '../../../environments/environment';
import { provideRouter } from '@angular/router';
import { Catalog } from './catalog';
describe('Professional services', () => {
  it('adds and removes a service selection independently', () => {
    TestBed.configureTestingModule({
      imports: [Catalog],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const c = TestBed.createComponent(Catalog).componentInstance;
    c.toggle('manicure', true);
    c.toggle('pedicure', true);
    c.toggle('manicure', false);
    expect(c.selected()).toEqual(['pedicure']);
  });
  it('keeps a service in its category while editing and applies the saved draft', () => {
    TestBed.configureTestingModule({
      imports: [Catalog],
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
          jobTitle: 'Admin',
        },
      ],
    });
    const c = TestBed.createComponent(Catalog).componentInstance;
    const service = {
      id: 'service',
      establishmentId: 'salon',
      name: 'Corte',
      category: 'Cabelo',
      durationMinutes: 30,
      active: true,
    };
    c.services.set([service]);
    c.changeService(service.id, 'category', 'Especial');
    c.changeService(service.id, 'durationMinutes', 47);
    expect(c.inCategory('Cabelo')).toHaveLength(1);
    expect(c.draft(service).category).toBe('Especial');
    c.save(service);
    const request = TestBed.inject(HttpTestingController).expectOne(
      environment.apiUrl + '/establishments/salon/services/service',
    );
    expect(request.request.body).toEqual({
      name: 'Corte',
      category: 'Especial',
      durationMinutes: 47,
      active: true,
      price: 0,
    });
    request.flush({});
    expect(c.inCategory('Especial')[0].durationMinutes).toBe(47);
    TestBed.inject(HttpTestingController).verify();
  });
});
