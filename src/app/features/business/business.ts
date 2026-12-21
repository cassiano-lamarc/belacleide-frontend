import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { SearchSelect } from '../../shared/ui/search-select';
import { MATERIAL } from '../../shared/ui/material';
import { FeedbackService } from '../../core/http/feedback.service';
import { AuthService } from '../../core/auth/auth.service';
import { TenantService } from '../../core/tenant.service';
@Component({
  selector: 'app-business',
  imports: [RouterLink, FormsModule, SearchSelect, ...MATERIAL],
  styles: [
    `
      .page {
        display: grid;
        place-items: center;
        min-height: calc(100dvh - 160px);
      }
      .panel {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 24px;
        text-align: center;
        width: min(100%, 560px);
      }
      .panel > * {
        margin: 0;
        max-width: 100%;
      }
      app-search-select {
        width: min(100%, 360px);
        text-align: left;
      }
      .muted {
        color: var(--muted);
      }
    `,
  ],
  template: ` <div class="page">
    <section class="panel">
      <h1>Escolha o estabelecimento que deseja gerenciar</h1>
      <a class="button" routerLink="/estabelecimento" [queryParams]="{ cadastro: 'novo' }"
        >Cadastrar meu estabelecimento</a
      >
      @if (auth.signedIn()) {
        <app-search-select
          label="Estabelecimento"
          [ngModel]="selected()"
          (ngModelChange)="choose($event)"
          [options]="options()"
        />
        @if (selected() && tenant.membership(); as member) {
          <p>
            Selecionado: <strong>{{ member.establishmentName }}</strong> · {{ member.jobTitle }}
          </p>
          @if (member.role === 'Admin') {
            <a
              matButton
              [routerLink]="['/estabelecimento', member.establishmentId, 'editar']"
              [attr.aria-label]="'Editar ' + member.establishmentName"
            >
              <mat-icon svgIcon="edit" /> Editar
            </a>
          }
        } @else {
          <p class="muted">Você não possui vínculo ativo com um estabelecimento.</p>
        }
        <button matButton class="button" [disabled]="!selected() || opening()" (click)="enter()">
          Entrar no painel
        </button>
      } @else {
        <p>Use sua conta Google para cadastrar ou acessar a gestão.</p>
        <a class="button" routerLink="/login/estabelecimento">Entrar com Google</a>
      }
    </section>
  </div>`,
})
export class Business {
  readonly auth = inject(AuthService);
  readonly tenant = inject(TenantService);
  readonly options = computed(() =>
    (this.auth.identity()?.memberships ?? []).map((m) => ({
      value: m.establishmentId,
      label: m.establishmentName,
    })),
  );
  readonly selected = signal(this.tenant.id());
  choose(id: string) {
    this.selected.set(id);
    if (id) this.tenant.select(id);
  }
  readonly opening = signal(false);
  private readonly router = inject(Router);
  private readonly feedback = inject(FeedbackService);
  async enter() {
    if (!this.selected() || this.opening()) return;
    this.opening.set(true);
    try {
      if (!(await this.router.navigate(['/painel'])))
        this.feedback.fail(
          'Não foi possível abrir o painel. Selecione o estabelecimento novamente.',
        );
    } catch {
      this.feedback.fail('Não foi possível abrir a agenda. Tente novamente.');
    } finally {
      this.opening.set(false);
    }
  }
}
