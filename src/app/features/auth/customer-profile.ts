import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { customerNamePattern, validCustomerName } from '../../core/customer-name';
import { FeedbackService } from '../../core/http/feedback.service';
import { MATERIAL } from '../../shared/ui/material';

@Component({
  selector: 'app-customer-profile',
  imports: [FormsModule, ...MATERIAL],
  styles: [
    `
      .profile {
        max-width: 520px;
        margin: 32px auto;
        display: grid;
        gap: 16px;
        grid-template-columns: minmax(0, 1fr);
      }
      .profile h1,
      .profile p {
        margin: 0;
      }
      .profile button {
        justify-self: start;
      }
    `,
  ],
  template: ` <section class="page">
    <form #form="ngForm" class="panel profile" (ngSubmit)="save(form)">
      <h1>Meus dados</h1>
      @if (auth.needsName()) {
        <p>Confirme como você quer ser identificado na agenda.</p>
      }
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Nome</mat-label>
        <input
          matInput
          name="name"
          autocomplete="name"
          required
          [pattern]="pattern"
          [(ngModel)]="name"
          maxlength="150"
        />
        <mat-error
          >Informe um nome com até 150 caracteres. Use letras, espaços, hífens ou
          apóstrofos.</mat-error
        >
      </mat-form-field>
      @if (failed()) {
        <p role="alert">Não foi possível salvar seu nome. Tente novamente.</p>
      }
      <button matButton="filled" [disabled]="saving()">
        {{ saving() ? 'Salvando…' : auth.needsName() ? 'Confirmar nome' : 'Salvar alterações' }}
      </button>
    </form>
  </section>`,
})
export class CustomerProfile {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroy = inject(DestroyRef);
  private readonly feedback = inject(FeedbackService);
  readonly pattern = customerNamePattern;
  readonly saving = signal(false);
  readonly failed = signal(false);
  name = this.auth.identity()?.user.name || this.auth.suggestedName();
  save(form: NgForm) {
    if (this.saving()) return;
    if (form.invalid || !validCustomerName(this.name)) {
      form.control.markAllAsTouched();
      return;
    }
    this.failed.set(false);
    this.saving.set(true);
    const target = this.route.snapshot.queryParamMap.get('returnUrl');
    this.auth
      .updateName(this.name)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: ({ name }) => {
          this.name = name;
          this.feedback.done('Nome salvo.');
          if (target?.startsWith('/') && !target.startsWith('//'))
            void this.router.navigateByUrl(target, { replaceUrl: true });
        },
        error: () => this.failed.set(true),
      });
  }
}
