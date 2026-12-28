import { MATERIAL } from './material';
import { SearchSelect } from './search-select';
import { Component, inject, signal, computed, DestroyRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TenantService } from '../../core/tenant.service';
import { ApiService } from '../../core/http/api.service';
import { FeedbackService } from '../../core/http/feedback.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
@Component({
  selector: 'app-workspace-nav',
  imports: [...MATERIAL, SearchSelect, FormsModule, RouterLink, RouterLinkActive],
  templateUrl: './workspace-nav.html',
  styleUrl: './workspace-nav.scss',
})
export class WorkspaceNav {
  readonly menuOpen = signal(false);
  readonly tenantOptions = computed(() =>
    (this.tenant.auth.identity()?.memberships ?? []).map((m) => ({
      value: m.establishmentId,
      label: m.establishmentName,
    })),
  );
  private readonly router = inject(Router);
  get currentPage() {
    return (
      (
        {
          '/painel': 'Agenda',
          '/equipe': 'Equipe',
          '/servicos': 'Serviços',
          '/estabelecimento': 'Dados e horários',
        } as Record<string, string>
      )[this.router.url.split(/[?#]/)[0]] ?? 'Painel'
    );
  }
  readonly tenant = inject(TenantService);
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);
  private readonly destroy = inject(DestroyRef);
  private readonly generated = signal<{ tenant: string; url: string } | null>(null);
  readonly url = computed(() =>
    this.generated()?.tenant === this.tenant.id() ? this.generated()!.url : '',
  );
  readonly generating = signal(false);
  generateLink() {
    const tenant = this.tenant.id();
    if (!tenant || this.generating()) return;
    this.generating.set(true);
    this.api
      .post<{ url: string }>('/establishments/' + tenant + '/booking-link', {})
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (result) => {
          this.generated.set({ tenant, url: result.url });
          this.generating.set(false);
          if (this.url()) void this.copyLink();
        },
        error: () => this.generating.set(false),
      });
  }
  async copyLink() {
    try {
      await navigator.clipboard.writeText(this.url());
      this.feedback.done('Link copiado.');
    } catch {
      this.feedback.fail(
        'Não foi possível copiar automaticamente. Selecione e copie o link exibido.',
      );
    }
  }
}
