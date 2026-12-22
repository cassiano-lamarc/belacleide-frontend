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
    const req = http.expectOne(path);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ name: "D'Ávila-Sá" });
    req.flush({}, { status: 400, statusText: 'Invalid' });
    fixture.detectChanges();
    expect(input.value).toBe("  D'Ávila-Sá ");
    expect(page.querySelector('[role=alert]')).not.toBeNull();
    submit("D'Ávila-Sá");
    http.expectOne(path).flush({ name: "D'Ávila-Sá", customerEnabled: true });
    expect(auth.suggestedName()).toBe('');
    expect(auth.identity()?.user).toEqual({
      id: 'me',
      email: 'a@example.com',
      name: "D'Ávila-Sá",
      customerEnabled: true,
    });
    expect(navigate).toHaveBeenCalledWith('/agendar/abc', { replaceUrl: true });
    http.verify();
  },
);
