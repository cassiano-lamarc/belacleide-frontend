import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { authInterceptor } from '../http/auth.interceptor';
import { environment } from '../../../environments/environment';

const url = environment.apiUrl;
describe('Renewable sessions', () => {
  let auth: AuthService;
  let http: HttpClient;
  let requests: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpClient);
    requests = TestBed.inject(HttpTestingController);
  });
  afterEach(() => requests.verify());
  it('unblocks startup and ignores a late session when the API stalls', () => {
    vi.useFakeTimers();
    try {
      const restored = vi.fn();
      auth.restore().subscribe(restored);
      const pending = requests.expectOne(url + '/auth/refresh');
      vi.advanceTimersByTime(5000);
      expect(restored).toHaveBeenCalledWith(null);
      pending.flush({ token: 'late' });
      expect(auth.signedIn()).toBe(false);
      requests.expectNone(url + '/auth/me');
    } finally {
      vi.useRealTimers();
    }
  });
  it('keeps access tokens in memory and sends cookie requests with CSRF header', () => {
    auth.login('google').subscribe();
    const login = requests.expectOne(url + '/auth/google');
    expect(login.request.withCredentials).toBe(true);
    expect(login.request.headers.get('X-Session-Request')).toBe('1');
    login.flush({ token: 'access' });
    expect(auth.token()).toBe('access');
    expect(sessionStorage.getItem('bc-token')).toBeNull();
  });
  it('restores after reload using refresh followed by identity', () => {
    auth.restore().subscribe();
    requests.expectOne(url + '/auth/refresh').flush({ token: 'restored' });
    const identity = requests.expectOne(url + '/auth/me');
    expect(identity.request.headers.get('Authorization')).toBe('Bearer restored');
    identity.flush({ user: { id: 'user' }, memberships: [] });
    expect(auth.signedIn()).toBe(true);
    expect(auth.identity()).not.toBeNull();
  });
  it('shares one renewal for concurrent 401s and retries each request once', () => {
    auth.token.set('old');
    http.get(url + '/one').subscribe();
    http.get(url + '/two').subscribe();
    requests.expectOne(url + '/one').flush(null, { status: 401, statusText: 'Expired' });
    requests.expectOne(url + '/two').flush(null, { status: 401, statusText: 'Expired' });
    requests.expectOne(url + '/auth/refresh').flush({ token: 'new' });
    for (const path of ['/one', '/two']) {
      const retry = requests.expectOne(url + path);
      expect(retry.request.headers.get('Authorization')).toBe('Bearer new');
      retry.flush({});
    }
  });
  it('reuses renewed token for a late 401 without a second refresh', () => {
    auth.token.set('old');
    http.get(url + '/one').subscribe();
    http.get(url + '/two').subscribe();
    const late = requests.expectOne(url + '/two');
    requests.expectOne(url + '/one').flush(null, { status: 401, statusText: 'Expired' });
    requests.expectOne(url + '/auth/refresh').flush({ token: 'new' });
    requests.expectOne(url + '/one').flush({});
    late.flush(null, { status: 401, statusText: 'Expired' });
    requests.expectOne(url + '/two').flush({});
    requests.expectNone(url + '/auth/refresh');
  });
  it('clears invalid sessions and routes to Google login without loops', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    auth.token.set('old');
    http.get(url + '/private').subscribe({ error: () => {} });
    requests.expectOne(url + '/private').flush(null, { status: 401, statusText: 'Expired' });
    requests.expectOne(url + '/auth/refresh').flush(null, { status: 401, statusText: 'Invalid' });
    expect(auth.signedIn()).toBe(false);
    expect(navigate).toHaveBeenCalled();
    requests.expectNone(url + '/private');
  });
  it('does not refresh again if the retried request returns 401', () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    auth.token.set('old');
    http.get(url + '/private').subscribe({ error: () => {} });
    requests.expectOne(url + '/private').flush(null, { status: 401, statusText: 'Expired' });
    requests.expectOne(url + '/auth/refresh').flush({ token: 'new' });
    requests.expectOne(url + '/private').flush(null, { status: 401, statusText: 'Invalid' });
    requests.expectNone(url + '/auth/refresh');
    expect(auth.signedIn()).toBe(false);
  });
  it('waits for rotation before logout and never restores the local token', () => {
    auth.token.set('old');
    auth.renewSession().subscribe();
    auth.logout().subscribe();
    expect(auth.signedIn()).toBe(false);
    requests.expectOne(url + '/auth/refresh').flush({ token: 'rotated' });
    expect(auth.signedIn()).toBe(false);
    const logout = requests.expectOne(url + '/auth/logout');
    expect(logout.request.withCredentials).toBe(true);
    logout.flush(null);
  });
});
