import { AppointmentActions } from '../booking/appointment-actions';
import { Skeleton, ButtonLoading } from '../../shared/ui/loading';
import { MatTabsModule } from '@angular/material/tabs';
import { MATERIAL } from '../../shared/ui/material';
import { Component, DestroyRef, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/http/api.service';
import { FeedbackService } from '../../core/http/feedback.service';
import { AuthService } from '../../core/auth/auth.service';
import { Appointment } from '../../core/models';
import { ZonedDatePipe } from '../../shared/zoned-date.pipe';

@Component({
  selector: 'app-customer-bookings',
  imports: [
    AppointmentActions,
    Skeleton,
    ButtonLoading,
    ...MATERIAL,
    MatTabsModule,
    FormsModule,
    ZonedDatePipe,
  ],
  styles: [
    `
      .reservations {
        display: grid;
        gap: 1rem;
        padding-block: 1rem;
        grid-template-columns: minmax(0, 1fr);
      }
    `,
  ],
  templateUrl: './customer-bookings.html',
})
export class CustomerBookings {
  readonly establishmentId = input.required<string>();
  readonly cancelled = output<string>();
  readonly reschedule = output<void>();
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly feedback = inject(FeedbackService);
  private readonly destroy = inject(DestroyRef);
  readonly rows = signal<Appointment[]>([]);
  readonly history = signal(false);
  readonly page = signal(1);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly saving = signal(false);
  readonly action = signal<{ appointment: Appointment; reschedule: boolean } | null>(null);
  readonly reason = signal('');
  private readonly reload = signal(0);
  constructor() {
    effect((onCleanup) => {
      const id = this.establishmentId(),
        page = this.page(),
        signedIn = this.auth.signedIn();
      this.reload();
      this.rows.set([]);
      if (!signedIn) return;
      this.loading.set(true);
      this.failed.set(false);
      const request = this.api
        .get<Appointment[]>(
          '/establishments/' + id + '/my-appointments?page=' + page + '&history=' + this.history(),
        )
        .subscribe({
          next: (rows) => {
            this.rows.set(rows);
            this.loading.set(false);
          },
          error: () => {
            this.loading.set(false);
            this.failed.set(true);
          },
        });
      onCleanup(() => request.unsubscribe());
    });
  }
  selectTab(history: boolean) {
    if (this.saving() || this.history() === history) return;
    this.action.set(null);
    this.page.set(1);
    this.history.set(history);
  }
  open(appointment: Appointment, reschedule: boolean) {
    if (this.saving()) return;
    this.action.set({ appointment, reschedule });
    this.reason.set('');
  }
  retry() {
    this.reload.update((n) => n + 1);
  }
  cancel() {
    const action = this.action(),
      reason = this.reason().trim();
    if (!action || !reason || this.saving()) return;
    const tenant = this.establishmentId();
    this.saving.set(true);
    this.api
      .post('/establishments/' + tenant + '/my-appointments/' + action.appointment.id + '/cancel', {
        reason,
      })
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.action.set(null);
          this.retry();
          this.cancelled.emit(action.appointment.id);
          this.feedback.done('Reserva cancelada. O novo horário depende de disponibilidade.');
          if (action.reschedule && tenant === this.establishmentId()) this.reschedule.emit();
        },
        error: () => this.saving.set(false),
      });
  }
}
