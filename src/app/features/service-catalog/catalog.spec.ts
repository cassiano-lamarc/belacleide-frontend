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
    c.saveAll();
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

it('edits numeric durations and submits blocking times in minutes with the compact fields', async () => {
  TestBed.configureTestingModule({
    imports: [Catalog],
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  TestBed.inject(AuthService).identity.set({
    user: { id: 'admin', name: 'Ana', email: 'ana@example.org' },
    memberships: [
      {
        id: 'm',
        establishmentId: 'salon',
        establishmentName: 'Bela',
        role: 'Admin',
        jobTitle: 'Admin',
        performsServices: true,
      },
    ],
  });
  const fixture = TestBed.createComponent(Catalog);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  const base = environment.apiUrl + '/establishments/salon';
  http.expectOne(base + '/services?includeInactive=true').flush([
    {
      id: 'cut',
      name: 'Corte',
      category: 'Cabelo',
      durationMinutes: 20,
      price: 50,
      active: true,
    },
  ]);
  http.expectOne(base + '/professionals/me/services').flush([]);
  http.expectOne(base + '/availability/blocks').flush([]);
  fixture.detectChanges();
  await fixture.whenStable();
  const page: HTMLElement = fixture.nativeElement;
  const duration = page.querySelector<HTMLSelectElement>('.catalog-row select')!;
  duration.selectedIndex = 2;
  duration.dispatchEvent(new Event('change'));
  expect(fixture.componentInstance.drafts()['cut'].durationMinutes).toBe(60);
  const times = page.querySelectorAll<HTMLSelectElement>('.block-fields app-time-select select');
  expect(times).toHaveLength(4);
  times[1].selectedIndex = 15;
  times[1].dispatchEvent(new Event('change'));
  fixture.componentInstance.addBlock();
  const req = http.expectOne(base + '/availability/blocks');
  expect(req.request.body).toMatchObject({ startMinute: 855, endMinute: 960 });
  req.flush({});
  http.expectOne(base + '/availability/blocks').flush([]);
});

describe('Catalog changes', () => {
  const base = environment.apiUrl + '/establishments/salon';
  function setup() {
    TestBed.configureTestingModule({
      imports: [Catalog],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(AuthService).identity.set({
      user: { id: 'admin', name: 'Ana', email: 'ana@example.org' },
      memberships: [
        {
          id: 'm',
          establishmentId: 'salon',
          establishmentName: 'Bela',
          role: 'Admin',
          jobTitle: 'Admin',
          performsServices: true,
        },
      ],
    });
    const fixture = TestBed.createComponent(Catalog);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(base + '/services?includeInactive=true').flush(
      ['Corte', 'Escova'].map((name, i) => ({
        id: String(i),
        name,
        category: 'Cabelo',
        durationMinutes: 20,
        price: 50,
        active: true,
      })),
    );
    http.expectOne(base + '/professionals/me/services').flush([]);
    http.expectOne(base + '/availability/blocks').flush([]);
    fixture.detectChanges();
    return { fixture, http, catalog: fixture.componentInstance };
  }

  it('uses a single save button and retries only pending changes', () => {
    const { fixture, http, catalog } = setup();
    const buttons = fixture.nativeElement.querySelectorAll('button.catalog-save');
    expect(buttons).toHaveLength(1);
    expect(buttons[0].disabled).toBe(true);
    catalog.changeService('0', 'price', 80);
    catalog.changeService('1', 'price', 90);
    catalog.toggle('0', true);
    fixture.detectChanges();
    buttons[0].click();
    catalog.saveAll();
    http.expectOne(base + '/services/0').flush({});
    http.expectOne(base + '/services/1').flush({}, { status: 409, statusText: 'Conflict' });
    expect(Object.keys(catalog.drafts())).toEqual(['1']);
    catalog.saveAll();
    http.expectOne(base + '/services/1').flush({});
    const mine = http.expectOne(base + '/professionals/me/services');
    expect(mine.request.body).toEqual(['0']);
    mine.flush({});
    expect(catalog.hasChanges()).toBe(false);
    http.verify();
  });

  it.each([
    ['  Spa  ', 'Spa'],
    ['cabelo', 'Cabelo'],
  ])('submits the typed category %s without requiring selection', (typed, expected) => {
    const { catalog, http } = setup();
    catalog.serviceForm.name = 'Novo serviço';
    catalog.serviceForm.category = 'cab';
    expect(catalog.categorySuggestions()).toEqual(['Cabelo']);
    catalog.serviceForm.category = typed;
    catalog.createService();
    const create = http.expectOne(base + '/services');
    expect(create.request.body.category).toBe(expected);
    create.flush({});
    http.expectOne(base + '/services?includeInactive=true').flush([]);
    http.expectOne(base + '/professionals/me/services').flush([]);
    http.expectOne(base + '/availability/blocks').flush([]);
    http.verify();
  });
});
