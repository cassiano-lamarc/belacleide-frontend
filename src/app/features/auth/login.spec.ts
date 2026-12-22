import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Login } from './login';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth.service';
import { FeedbackService } from '../../core/http/feedback.service';
import { authInterceptor } from '../../core/http/auth.interceptor';
import { Router } from '@angular/router';
describe('Google login', () => {
  const originalClientId = environment.googleClientId;
  afterEach(() => {
    environment.googleClientId = originalClientId;
    delete window.google;
    TestBed.inject(HttpTestingController).verify();
  });
  it('explains the required client ID when authentication is not configured', async () => {
    environment.googleClientId = '';
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Google Client ID');
  });

  function setupGoogle() {
    environment.googleClientId = 'test.apps.googleusercontent.com';
    let callback!: (response: { credential: string }) => void;
    const renderButton = vi.fn();
    window.google = {
      accounts: {
        id: {
          initialize: (options) => {
            expect(options.client_id).toBe(environment.googleClientId);
            expect(options.ux_mode).toBe('popup');
            callback = options.callback;
          },
          renderButton,
        },
      },
    };
    TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const navigation = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    expect(renderButton).toHaveBeenCalledOnce();
    return { callback, fixture, navigation, http: TestBed.inject(HttpTestingController) };
  }

  it('exchanges the Google credential, loads identity with the API token and navigates', () => {
    const { callback, http, navigation } = setupGoogle();
    callback({ credential: 'google-id-token' });
    const login = http.expectOne(environment.apiUrl + '/auth/google');
    expect(login.request.body).toEqual({ idToken: 'google-id-token', area: 'cliente' });
    expect(login.request.withCredentials).toBe(true);
    expect(login.request.headers.get('X-Session-Request')).toBe('1');
    login.flush({ token: 'api-token' });
    const me = http.expectOne(environment.apiUrl + '/auth/me');
    expect(me.request.headers.get('Authorization')).toBe('Bearer api-token');
    me.flush({ user: { id: '1', name: 'Teste', email: 'teste@example.com' }, memberships: [] });
    expect(TestBed.inject(AuthService).signedIn()).toBe(true);
    expect(navigation).toHaveBeenCalledWith('/');
  });

  it('requests confirmation of the suggested name before completing customer signup', () => {
    const { callback, http } = setupGoogle();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    callback({ credential: 'token' });
    http
      .expectOne(environment.apiUrl + '/auth/google')
      .flush({ token: 'ok', suggestedName: 'Ana' });
    http
      .expectOne(environment.apiUrl + '/auth/me')
      .flush({ user: { name: '', customerEnabled: false }, memberships: [] });
    expect(navigate).toHaveBeenCalledWith(['/meus-dados'], {
      queryParams: { returnUrl: '/' },
      replaceUrl: true,
    });
  });
  it('shows an API rejection and allows another attempt', () => {
    const { callback, http, fixture, navigation } = setupGoogle();
    callback({ credential: 'invalid-token' });
    http
      .expectOne(environment.apiUrl + '/auth/google')
      .flush(
        { title: 'Credencial Google inválida ou expirada.' },
        { status: 401, statusText: 'Unauthorized' },
      );
    expect(TestBed.inject(FeedbackService).error()).toBe('Credencial Google inválida ou expirada.');
    expect(fixture.componentInstance.busy()).toBe(false);
    expect(TestBed.inject(AuthService).signedIn()).toBe(false);
    expect(navigation).not.toHaveBeenCalled();
  });
});
