import { TestBed } from '@angular/core/testing';
import { onTestFinished, vi } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { WorkspaceNav } from './workspace-nav';
import { environment } from '../../../environments/environment';
describe('Workspace navigation', () => {
  it('retrieves the stable link for the selected membership and hides it after switching establishments', () => {
    TestBed.configureTestingModule({
      imports: [WorkspaceNav],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const auth = TestBed.inject(AuthService);
    auth.token.set('signed-in');
    auth.identity.set({
      user: { id: 'u', name: 'Ana', email: 'ana@example.com' },
      memberships: [
        {
          id: 'm',
          establishmentId: 'first',
          establishmentName: 'Primeiro',
          role: 'Provider',
          jobTitle: 'Manicure',
        },
        {
          id: 'm2',
          establishmentId: 'second',
          establishmentName: 'Segundo',
          role: 'Admin',
          jobTitle: 'Gerente',
        },
      ],
    });
    const fixture = TestBed.createComponent(WorkspaceNav),
      c = fixture.componentInstance;
    c.tenant.select('first');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Gerar link para cliente');
    const http = TestBed.inject(HttpTestingController);
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', Object.create(navigator, { clipboard: { value: { writeText } } }));
    onTestFinished(() => void vi.unstubAllGlobals());
    c.generateLink();
    expect(writeText).not.toHaveBeenCalled();
    http
      .expectOne(environment.apiUrl + '/establishments/first/booking-link')
      .flush({ url: 'https://bela.example/agendar/first-token' });
    expect(c.url()).toBe('https://bela.example/agendar/first-token');
    expect(writeText).toHaveBeenCalledExactlyOnceWith(c.url());
    fixture.detectChanges();
    const copyButton = fixture.nativeElement.querySelector('.link-actions button.button-outline');
    expect(copyButton.textContent).toContain('Copiar link');
    copyButton.click();
    expect(writeText).toHaveBeenCalledTimes(2);
    expect(writeText).toHaveBeenLastCalledWith(c.url());
    c.generateLink();
    http
      .expectOne(environment.apiUrl + '/establishments/first/booking-link')
      .flush({ url: 'https://bela.example/agendar/first-token' });
    expect(c.url()).toBe('https://bela.example/agendar/first-token');
    c.tenant.select('second');
    expect(c.url()).toBe('');
    c.generateLink();
    http
      .expectOne(environment.apiUrl + '/establishments/second/booking-link')
      .flush({ url: 'https://bela.example/agendar/second-token' });
    expect(c.url()).toBe('https://bela.example/agendar/second-token');
    http.verify();
    sessionStorage.removeItem('bc-tenant');
  });
  it('hides the team management link for a provider', () => {
    TestBed.configureTestingModule({
      imports: [WorkspaceNav],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(AuthService).identity.set({
      user: { id: 'u', name: 'Ana', email: 'ana@gmail.com' },
      memberships: [
        {
          id: 'm',
          establishmentId: 'e',
          establishmentName: 'Bela',
          role: 'Provider',
          jobTitle: 'Manicure',
          performsServices: true,
        },
      ],
    });
    const fixture = TestBed.createComponent(WorkspaceNav);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a[href="/equipe"]')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Meus serviços e horários');
  });
});
