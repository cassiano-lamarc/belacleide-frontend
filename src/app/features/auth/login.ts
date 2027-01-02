import { EmailForm } from './email-form';
import { destination as safeDestination } from '../../core/destination';
import { APP_AREA } from '../../core/area';
import { Spinner } from '../../shared/ui/loading';
import {
  AfterViewInit,
  input,
  output,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth.service';
import { FeedbackService } from '../../core/http/feedback.service';
declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(options: {
            client_id: string;
            ux_mode: 'popup';
            callback: (r: { credential: string }) => void;
          }): void;
          renderButton(element: HTMLElement, options: object): void;
        };
      };
    };
  }
}
@Component({
  selector: 'app-login',
  imports: [Spinner, RouterLink, EmailForm],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login implements AfterViewInit {
  private readonly context = inject(APP_AREA);
  readonly admin = input(false);
  readonly credential = output<string>();
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly feedback = inject(FeedbackService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly zone = inject(NgZone);
  readonly googleButton = viewChild<ElementRef<HTMLDivElement>>('googleButton');
  get area() {
    return this.route.snapshot.data?.['area'] === 'estabelecimento' ? 'estabelecimento' : 'cliente';
  }
  readonly configured = !!environment.googleClientId;
  readonly busy = signal(false);
  ngAfterViewInit() {
    if (!this.admin() && this.auth.signedIn()) {
      if (this.auth.requiredTerms()) return;
      if (this.area === 'cliente') {
        this.resume();
        return;
      }
      this.busy.set(true);
      this.auth
        .enableProfile(this.area)
        .pipe(
          switchMap(() => this.auth.refresh()),
          takeUntilDestroyed(this.destroyRef),
          finalize(() => this.busy.set(false)),
        )
        .subscribe({ next: () => this.resume(), error: () => {} });
      return;
    }
    if (!this.configured) {
      queueMicrotask(() => {
        if (!this.destroyRef.destroyed)
          this.feedback.fail('Login indisponível. Google Client ID não configurado.');
      });
      return;
    }
    if (window.google) {
      this.render();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    const script = existing ?? document.createElement('script');
    const loaded = () => this.render();
    const failed = () => {
      script.remove();
      this.feedback.fail('Não foi possível carregar o login Google. Verifique sua conexão.');
    };
    script.addEventListener('load', loaded);
    script.addEventListener('error', failed);
    this.destroyRef.onDestroy(() => {
      script.removeEventListener('load', loaded);
      script.removeEventListener('error', failed);
    });
    if (!existing) {
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      document.head.appendChild(script);
    }
  }
  get guestTarget() {
    const url = this.router.parseUrl(
      safeDestination(
        this.route.snapshot.queryParamMap.get('returnUrl'),
        false,
        this.context === 'combined',
      ),
    );
    if (this.route.snapshot.queryParamMap.has('returnUrl')) url.queryParams['guest'] = '1';
    return url;
  }
  resume() {
    const target =
      this.route.snapshot.queryParamMap.get('returnUrl') ??
      (this.route.snapshot.data?.['area'] === 'estabelecimento' ? '/area-estabelecimento' : '/');
    const destination = safeDestination(
      target,
      this.area === 'estabelecimento',
      this.context === 'combined',
    );
    if (this.area === 'cliente' && this.auth.needsName()) {
      void this.router.navigate(['/meus-dados'], {
        queryParams: { returnUrl: destination },
        replaceUrl: true,
      });
      return;
    }
    void this.router.navigateByUrl(destination);
  }
  private render() {
    window.google?.accounts.id.initialize({
      client_id: environment.googleClientId,
      ux_mode: 'popup',
      callback: (r) =>
        this.zone.run(() => {
          if (this.destroyRef.destroyed || this.busy()) return;
          if (!r.credential) {
            this.feedback.fail('O Google não retornou uma credencial. Tente novamente.');
            return;
          }
          if (this.admin()) {
            this.credential.emit(r.credential);
            return;
          }
          this.feedback.clear();
          this.busy.set(true);
          this.auth
            .login(r.credential, this.area)
            .pipe(
              switchMap(() => this.auth.refresh()),
              takeUntilDestroyed(this.destroyRef),
            )
            .subscribe({
              next: () => {
                this.busy.set(false);
                this.resume();
              },
              error: (error: HttpErrorResponse) => {
                this.busy.set(false);
                if (error.status === 403 && error.error?.code === 'TermsAcceptanceRequired') return;
                this.auth.clear();
                this.feedback.fail(
                  error.status === 0
                    ? 'Não foi possível acessar a API. Verifique se o backend está em execução.'
                    : (error.error?.detail ??
                        error.error?.title ??
                        'Não foi possível entrar com Google. Tente novamente.'),
                );
              },
            });
        }),
    });
    const host = this.googleButton()?.nativeElement;
    if (!host) return;
    let width = 0;
    const draw = () => {
      const next = Math.min(host.clientWidth, 360);
      if (next === width || !next || this.busy()) return;
      width = next;
      host.replaceChildren();
      window.google?.accounts.id.renderButton(host, {
        theme: 'outline',
        size: 'large',
        locale: 'pt-BR',
        text: 'continue_with',
        width,
      });
    };
    draw();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(draw);
      observer.observe(host);
      this.destroyRef.onDestroy(() => observer.disconnect());
    }
  }
}
