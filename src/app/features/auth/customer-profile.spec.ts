import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router, convertToParamMap } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { environment } from '../../../environments/environment';
import { CustomerProfile } from './customer-profile';

it.each(['Ana', null])(
  'with Google name %s validates names, preserves edits after failure and returns to the original booking link',
  async (suggestedName) => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap({ returnUrl: '/agendar/abc' }) },
          },
        },
      ],
    });
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    auth.login('credential').subscribe();
    http.expectOne(environment.apiUrl + '/auth/google').flush({ token: 'token', suggestedName });
    auth.identity.set({
      user: { id: 'me', name: '', email: 'a@example.com', customerEnabled: false },
      memberships: [],
    });
    const fixture = TestBed.createComponent(CustomerProfile);
    fixture.detectChanges();
    await fixture.whenStable();
    const page = fixture.nativeElement;
    const input = page.querySelector('input');
    expect(input.value).toBe(suggestedName ?? '');
    expect(input.readOnly || input.disabled).toBe(false);
    expect(auth.identity()?.user.name).toBe('');
    expect(page.querySelector('mat-error')).toBeNull();
    const submit = (value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      page.querySelector('button').click();
      fixture.detectChanges();
    };
    const path = environment.apiUrl + '/auth/me/name';
    submit('    ');
    http.expectNone(path);
    expect(page.querySelector('mat-error')).not.toBeNull();
    submit("  D'Ávila-Sá ");
    http.expectNone(path);
    const phone = page.querySelector('input[type=tel]');
    phone.value = '   ';
    phone.dispatchEvent(new Event('input'));
    submit('Ana');
    http.expectNone(path);
    phone.value = '11812345678';
    phone.dispatchEvent(new Event('input'));
    submit('Ana');
    http.expectNone(path);
    phone.value = '11912345678';
    phone.dispatchEvent(new Event('input'));
    submit("  D'Ávila-Sá ");
    const req = http.expectOne(path);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ phoneNumber: '(11) 9 1234-5678', name: "D'Ávila-Sá" });
    req.flush({}, { status: 400, statusText: 'Invalid' });
    fixture.detectChanges();
    expect(input.value).toBe("  D'Ávila-Sá ");
    expect(page.querySelector('[role=alert]')).not.toBeNull();
    submit("D'Ávila-Sá");
    http
      .expectOne(path)
      .flush({ phoneNumber: '+5511912345678', name: "D'Ávila-Sá", customerEnabled: true });
    expect(auth.suggestedName()).toBe('');
    expect(auth.identity()?.user).toEqual({
      id: 'me',
      email: 'a@example.com',
      phoneNumber: '+5511912345678',
      name: "D'Ávila-Sá",
      customerEnabled: true,
    });
    expect(navigate).toHaveBeenCalledWith('/customer/agendar/abc', { replaceUrl: true });
    http.verify();
  },
);

it('loads the saved phone and updates the signed-in profile after editing', async () => {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
  });
  const auth = TestBed.inject(AuthService);
  auth.identity.set({
    user: {
      id: 'me',
      name: 'Ana',
      email: 'a@example.com',
      customerEnabled: true,
      phoneNumber: '+5571983202118',
    },
    memberships: [],
  });
  const fixture = TestBed.createComponent(CustomerProfile);
  fixture.detectChanges();
  await fixture.whenStable();
  const phone = fixture.nativeElement.querySelector('input[type=tel]');
  expect(phone.value).toBe('(71) 9 8320-2118');
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  phone.value = ' (11) 9 2222-3333 ';
  phone.dispatchEvent(new Event('input'));
  fixture.nativeElement.querySelector('button').click();
  const req = TestBed.inject(HttpTestingController).expectOne(environment.apiUrl + '/auth/me/name');
  expect(req.request.body.phoneNumber).toBe('(11) 9 2222-3333');
  req.flush({ ...req.request.body, phoneNumber: '+5511922223333', customerEnabled: true });
  expect(navigate).toHaveBeenCalledWith('/customer', { replaceUrl: true });
  expect(auth.identity()?.user.phoneNumber).toBe('+5511922223333');
});
