import { Reminders } from './reminders';
import { Skeleton, ButtonLoading } from '../../shared/ui/loading';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { MATERIAL } from '../../shared/ui/material';
import { FeedbackService } from '../../core/http/feedback.service';
import { AuthService } from '../../core/auth/auth.service';
import { TenantService } from '../../core/tenant.service';
import { ReceivedInvitation, Role } from '../../core/models';
import { StaffService } from '../staff/staff.service';

@Component({
  selector: 'app-business',
  imports: [Reminders, Skeleton, ButtonLoading, RouterLink, ...MATERIAL],
  templateUrl: './business.html',
  styleUrl: './business.scss',
})
export class Business {
  readonly auth = inject(AuthService);
  readonly tenant = inject(TenantService);
  readonly memberships = computed(() => this.auth.identity()?.memberships ?? []);
  readonly invitations = signal<ReceivedInvitation[]>([]);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly acting = signal('');
  readonly accepting = signal(false);
  readonly entering = signal('');
  readonly opening = signal(false);
  private readonly router = inject(Router);
  private readonly feedback = inject(FeedbackService);
  private readonly api = inject(StaffService);
  private readonly destroy = inject(DestroyRef);
  constructor() {
    effect((cleanup) => {
      const userId = this.auth.identity()?.user.id;
      this.invitations.set([]);
      if (userId && this.auth.signedIn()) {
        const request = this.load();
        cleanup(() => request.unsubscribe());
      }
    });
  }
  role(role: Role) {
    return { Admin: 'Admin', Receptionist: 'Recepcionista', Provider: 'Prestador' }[role];
  }
  load() {
    this.loading.set(true);
    this.failed.set(false);
    return this.api
      .received()
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (rows) => this.invitations.set(rows),
        error: () => this.failed.set(true),
      });
  }
  respond(id: string, accept: boolean) {
    if (this.acting()) return;
    this.accepting.set(accept);
    this.acting.set(id);
    const action = accept ? this.api.acceptReceived(id) : this.api.rejectReceived(id);
    action
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.acting.set('')),
      )
      .subscribe({
        next: () => {
          this.invitations.update((rows) => rows.filter((i) => i.id !== id));
          this.feedback.done(accept ? 'Vínculo aceito com sucesso.' : 'Convite recusado.');
          if (accept)
            this.auth
              .refresh()
              .pipe(takeUntilDestroyed(this.destroy))
              .subscribe({
                error: () =>
                  this.feedback.fail(
                    'Vínculo aceito. Atualize a página para ver seu estabelecimento.',
                  ),
              });
        },
        error: () => this.load(),
      });
  }
  async enter(id: string) {
    if (this.opening()) return;
    this.tenant.select(id);
    this.entering.set(id);
    this.opening.set(true);
    try {
      if (!(await this.router.navigate(['/painel'])))
        this.feedback.fail('Não foi possível abrir o painel. Tente novamente.');
    } catch {
      this.feedback.fail('Não foi possível abrir a agenda. Tente novamente.');
    } finally {
      this.opening.set(false);
      this.entering.set('');
    }
  }
}
