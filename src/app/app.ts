import { LoadingService } from './core/http/loading.service';
import { LoadingBar, LoadingOverlay } from './shared/ui/loading';
import { APP_AREA } from './core/area';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule, MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { registerIcons } from './shared/ui/icons';
import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { FeedbackService } from './core/http/feedback.service';
import { TenantService } from './core/tenant.service';
@Component({
  selector: 'app-root',
  imports: [
    LoadingBar,
    LoadingOverlay,
    MatIconModule,
    MatButtonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  readonly loading = inject(LoadingService);
  readonly area = inject(APP_AREA);
  get businessArea() {
    return (
      this.area === 'estabelecimento' ||
      [
        '/area-estabelecimento',
        '/painel',
        '/equipe',
        '/servicos',
        '/estabelecimento',
        '/login/estabelecimento',
      ].some((path) => this.router.url.split(/[?#]/)[0] === path)
    );
  }
  readonly auth = inject(AuthService);
  readonly feedback = inject(FeedbackService);
  readonly tenant = inject(TenantService);
  private readonly router = inject(Router);
  logout() {
    this.auth.logout().subscribe({
      error: () =>
        this.feedback.fail('Não foi possível confirmar a saída no servidor. Tente sair novamente.'),
    });
    this.tenant.select('');
    this.feedback.clear();
    void this.router.navigateByUrl(
      this.businessArea ? '/login/estabelecimento' : '/login/cliente',
      { replaceUrl: true },
    );
  }
  constructor() {
    registerIcons(inject(MatIconRegistry), inject(DomSanitizer));
    if (this.auth.signedIn()) this.auth.refresh().subscribe({ error: () => {} });
  }
}
