import { destination as safeDestination } from '../../core/destination';
import { APP_AREA } from '../../core/area';
import { PhotoEditor } from '../../shared/ui/photos';
import { ButtonLoading } from '../../shared/ui/loading';
import { customerPhonePattern, CustomerPhoneInput, displayPhone } from '../../core/customer-phone';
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
  imports: [PhotoEditor, ButtonLoading, CustomerPhoneInput, FormsModule, ...MATERIAL],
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
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Telefone</mat-label>
        <input
          matInput
          type="tel"
          autocomplete="tel-national"
          name="phoneNumber"
          required
          customerPhone
          placeholder="(99) 9 9999-9999"
          [pattern]="phonePattern"
          [(ngModel)]="phoneNumber"
        />
        <mat-error>Informe o celular no formato (99) 9 9999-9999.</mat-error>
      </mat-form-field>
      @if (failed()) {
        <p role="alert">{{ failed() }}</p>
      }
      <button matButton="filled" [disabled]="saving()">
        <app-button-loading
          [busy]="saving()"
          [label]="auth.needsName() ? 'Confirmar dados' : 'Salvar alterações'"
          busyLabel="Salvando…"
        />
      </button>
    </form>
    @if (!auth.needsName()) {
      <section class="panel profile"><app-photo-editor /></section>
    }
  </section>`,
})
export class CustomerProfile {
  private readonly context = inject(APP_AREA);
  readonly phonePattern = customerPhonePattern;
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroy = inject(DestroyRef);
  private readonly feedback = inject(FeedbackService);
  readonly pattern = customerNamePattern;
  readonly saving = signal(false);
  readonly failed = signal('');
  phoneNumber = displayPhone(this.auth.identity()?.user.phoneNumber ?? '');
  name = this.auth.identity()?.user.name || this.auth.suggestedName();
  save(form: NgForm) {
    if (this.saving()) return;
    if (form.invalid || !this.phoneNumber.trim() || !validCustomerName(this.name)) {
      form.control.markAllAsTouched();
      return;
    }
    this.failed.set('');
    this.saving.set(true);
    const target = this.route.snapshot.queryParamMap.get('returnUrl');
    this.auth
      .updateProfile(this.name, this.phoneNumber)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: ({ name, phoneNumber }) => {
          this.phoneNumber = displayPhone(phoneNumber);
          this.name = name;
          this.feedback.done('Dados salvos.');
          const destination = safeDestination(target, false, this.context === 'combined');
          void this.router.navigateByUrl(destination, { replaceUrl: true });
        },
        error: (error) =>
          this.failed.set(
            error.status === 409
              ? 'Telefone já cadastrado.'
              : 'Não foi possível salvar seus dados. Tente novamente.',
          ),
      });
  }
}
