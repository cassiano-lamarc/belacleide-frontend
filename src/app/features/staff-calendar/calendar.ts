import { APP_AREA } from '../../core/area';
import { AppointmentActions } from '../booking/appointment-actions';
import { Avatar } from '../../shared/ui/photos';
import { ButtonLoading, Skeleton } from '../../shared/ui/loading';
import { DetailsAction } from './appointment-details';
import { MATERIAL } from '../../shared/ui/material';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, EMPTY, finalize, Subscription, switchMap, timer } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { FeedbackService } from '../../core/http/feedback.service';
import { Appointment, Notice } from '../../core/models';
import { TenantService } from '../../core/tenant.service';
import { WorkspaceNav } from '../../shared/ui/workspace-nav';
import { localDate } from '../../shared/time';
import { ZonedDatePipe } from '../../shared/zoned-date.pipe';
import { CalendarService } from './calendar.service';
@Component({
  selector: 'app-calendar',
  imports: [
    AppointmentActions,
    Avatar,
    ButtonLoading,
    Skeleton,
    DetailsAction,
    ...MATERIAL,
    FormsModule,
    ZonedDatePipe,
    RouterLink,
    WorkspaceNav,
  ],
  templateUrl: './calendar.html',
  styleUrl: './calendar.scss',
})
export class Calendar {
  readonly catalogPath = inject(APP_AREA) === 'combined' ? '/customer' : '/';
  readonly auth = inject(AuthService);
  readonly tenant = inject(TenantService);
  private readonly api = inject(CalendarService);
  private readonly feedback = inject(FeedbackService);
  readonly team = inject(ActivatedRoute).snapshot.data['team'] === true;
  readonly appointmentId = this.team
    ? undefined
    : (inject(ActivatedRoute).snapshot.queryParamMap?.get('appointmentId') ?? undefined);
  readonly date = signal(localDate());
  readonly page = signal(1);
  readonly rows = signal<Appointment[]>([]);
  readonly notices = signal<Notice[]>([]);
  readonly loading = signal(false);
  readonly cancelling = signal<Appointment | null>(null);
  readonly reason = signal('');
  readonly saving = signal(false);
  readonly confirmed = computed(() => this.rows().filter((a) => a.status === 'Confirmed').length);
  readonly unread = computed(() => this.notices().filter((n) => !n.read).length);
  readonly showNotices = signal(false);
  private request?: Subscription;
  constructor() {
    effect((onCleanup) => {
      const id = this.team ? this.tenant.id() : null;
      const date = this.date();
      const page = this.page();
      untracked(() => this.load(id, date, page));
      onCleanup(() => this.request?.unsubscribe());
    });
    effect((onCleanup) => {
      const id = this.tenant.id();
      if (!this.team || !id) return;
      const sub = timer(0, 30000)
        .pipe(switchMap(() => this.api.notifications(id).pipe(catchError(() => EMPTY))))
        .subscribe((n) => this.notices.set(n));
      onCleanup(() => {
        sub.unsubscribe();
        this.notices.set([]);
      });
    });
  }
  load(
    id: string | null = this.team ? this.tenant.id() : null,
    date = this.date(),
    page = this.page(),
  ) {
    this.request?.unsubscribe();
    this.rows.set([]);
    if (this.team && !id) return;
    this.loading.set(true);
    this.request = this.api
      .appointments(id, date, page, this.appointmentId)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (rows) =>
          this.rows.set(
            rows.sort((a, b) =>
              this.team
                ? a.startsAt.localeCompare(b.startsAt)
                : b.startsAt.localeCompare(a.startsAt),
            ),
          ),
        error: () => {},
      });
  }
  canCancel(a: Appointment) {
    return (
      a.status === 'Confirmed' &&
      (a.customerId === this.auth.identity()?.user.id ||
        (this.team &&
          (!this.tenant.provider() ||
            (!!a.membershipId && a.membershipId === this.tenant.membership()?.id))))
    );
  }
  openCancel(a: Appointment) {
    this.cancelling.set(a);
    this.reason.set('');
  }
  cancel() {
    if (!this.reason().trim() || this.saving()) return;
    this.saving.set(true);
    this.api
      .cancel(this.cancelling()!.id, this.reason(), this.team ? this.tenant.id() : undefined)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.cancelling.set(null);
          this.feedback.done('Agendamento cancelado. Você pode reservar um novo horário.');
          this.load();
        },
        error: () => {},
      });
  }
  markRead(n: Notice) {
    this.api.read(this.tenant.id(), n.id).subscribe({
      next: () =>
        this.notices.update((list) => list.map((x) => (x.id === n.id ? { ...x, read: true } : x))),
      error: () => {},
    });
  }
}
