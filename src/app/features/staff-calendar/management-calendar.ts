import { Avatar } from '../../shared/ui/photos';
import { Skeleton } from '../../shared/ui/loading';
import { DetailsAction } from './appointment-details';
import { Component, computed, DestroyRef, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { MatDialog } from '@angular/material/dialog';
import { DayPicker } from '../../shared/ui/day-picker';
import { catchError, of, Subscription, switchMap, timer } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Appointment, Notice, PanelDay, Professional } from '../../core/models';
import { TenantService } from '../../core/tenant.service';
import { FeedbackService } from '../../core/http/feedback.service';
import { MATERIAL } from '../../shared/ui/material';
import { SearchSelect } from '../../shared/ui/search-select';
import { WorkspaceNav } from '../../shared/ui/workspace-nav';
import { ZonedDatePipe } from '../../shared/zoned-date.pipe';
import { clock, minuteLabel, toMinute } from '../../shared/time';
import { CalendarService } from './calendar.service';
import { BookingDialogData, PanelBookingDialog } from './booking-dialog';

@Component({
  selector: 'app-management-calendar',
  imports: [
    Avatar,
    Skeleton,
    DetailsAction,
    ...MATERIAL,
    DayPicker,
    FormsModule,

    SearchSelect,
    WorkspaceNav,
    ZonedDatePipe,
  ],
  templateUrl: './management-calendar.html',
  styleUrl: './management-calendar.scss',
})
export class ManagementCalendar {
  readonly tenant = inject(TenantService);
  private readonly api = inject(CalendarService);
  private readonly dialog = inject(MatDialog);
  private readonly feedback = inject(FeedbackService);
  private readonly destroy = inject(DestroyRef);
  private noticesRequest?: Subscription;
  readonly notices = signal<Notice[]>([]);
  readonly showNotices = signal(false);
  readonly noticesFailed = signal(false);
  readonly unread = computed(() => this.notices().filter((n) => !n.read).length);
  readonly snapshot = signal<PanelDay | null>(null);
  readonly date = signal('');
  readonly professional = signal('');
  readonly query = signal('');
  readonly loading = signal(false);
  readonly failed = signal(false);
  private readonly revision = signal(0);
  readonly canManage = computed(
    () => this.tenant.admin() || this.tenant.membership()?.role === 'Receptionist',
  );
  readonly displayedDate = computed(() => this.date() || this.snapshot()?.date || '');
  readonly selectedDate = computed(() =>
    this.displayedDate() ? new Date(this.displayedDate() + 'T12:00:00') : null,
  );
  readonly filtersOpen = signal(false);
  readonly calendarOpen = signal(false);
  readonly gridOpen = signal(false);
  readonly dateLabel = computed(() =>
    this.selectedDate()?.toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
  );
  readonly week = computed(() => {
    const selected = this.selectedDate();
    if (!selected) return [];
    return Array.from({ length: 7 }, (_, i) => {
      const day = new Date(selected);
      day.setDate(selected.getDate() - selected.getDay() + i);
      return {
        value: this.localDate(day),
        label: day.toLocaleDateString('pt-BR', { dateStyle: 'full' }),
        weekday: day.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''),
        number: day.getDate(),
      };
    });
  });
  private localDate(day: Date) {
    return [
      day.getFullYear(),
      String(day.getMonth() + 1).padStart(2, '0'),
      String(day.getDate()).padStart(2, '0'),
    ].join('-');
  }
  moveWeek(direction: number) {
    const selected = this.selectedDate();
    if (!selected) return;
    const day = new Date(selected);
    day.setDate(day.getDate() + direction * 7);
    this.date.set(this.localDate(day));
  }
  readonly professionalOptions = computed(() => [
    { value: '', label: 'Todos os profissionais' },
    ...(this.snapshot()?.professionals ?? []).map((p) => ({ value: p.id, label: p.name })),
  ]);
  readonly professionals = computed(() =>
    (this.snapshot()?.professionals ?? []).filter(
      (p) => !this.professional() || p.id === this.professional(),
    ),
  );
  readonly rows = computed(() =>
    (this.snapshot()?.appointments ?? [])
      .filter(
        (a) => (!this.professional() || a.membershipId === this.professional()) && this.matches(a),
      )
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)),
  );
  readonly minutes = computed(() => {
    const day = this.selectedDate()?.getDay();
    const periods = (this.snapshot()?.periods ?? []).filter((p) => p.dayOfWeek === day);
    const booked = (this.snapshot()?.appointments ?? []).filter((a) => a.status !== 'Cancelled');
    const zone = this.snapshot()?.timeZone ?? 'America/Sao_Paulo';
    const starts = [
      ...periods.map((p) => p.startMinute),
      ...booked.map((a) => toMinute(clock(a.startsAt, zone))),
    ];
    const ends = [
      ...periods.map((p) => p.endMinute),
      ...booked.map((a) => toMinute(clock(a.startsAt, zone)) + a.durationMinutes),
    ];
    const start = starts.length ? Math.min(...starts) : 540;
    const end = ends.length ? Math.max(...ends) : 1080;
    const minutes = new Set<number>();
    for (let minute = start; minute < end; minute += 20)
      if (!periods.some((p) => p.startMinute <= minute && p.endMinute > minute))
        minutes.add(minute);
    for (const period of periods)
      for (let minute = period.startMinute; minute < period.endMinute; minute += 20)
        minutes.add(minute);
    for (const a of booked) {
      const minute = toMinute(clock(a.startsAt, zone));
      for (let offset = 0; offset < a.durationMinutes; offset += 20) minutes.add(minute + offset);
    }
    return [...minutes].sort((a, b) => a - b);
  });
  readonly cancelledRows = computed(() => this.rows().filter((a) => a.status === 'Cancelled'));
  readonly minuteLabel = minuteLabel;
  constructor() {
    effect((onCleanup) => {
      const id = this.tenant.id();
      const date = this.date();
      this.revision();
      this.snapshot.set(null);
      this.loading.set(!!id);
      this.failed.set(false);
      if (!id) return;
      const sub = timer(0, 30000)
        .pipe(
          switchMap(() =>
            this.api.day(id, date || undefined).pipe(
              catchError(() => {
                this.failed.set(true);
                this.loading.set(false);
                return of(null);
              }),
            ),
          ),
        )
        .subscribe((day) => {
          if (day) {
            this.snapshot.set(day);
            this.loading.set(false);
            this.failed.set(false);
            this.loadNotices();
          }
        });
      onCleanup(() => sub.unsubscribe());
    });
    effect(() => {
      this.tenant.id();
      this.date.set('');
      this.professional.set('');
      this.query.set('');
      this.showNotices.set(false);
      this.notices.set([]);
      this.noticesRequest?.unsubscribe();
    });
    this.destroy.onDestroy(() => this.noticesRequest?.unsubscribe());
  }
  loadNotices() {
    this.noticesRequest?.unsubscribe();
    this.noticesRequest = this.api.notifications(this.tenant.id()).subscribe({
      next: (notices) => {
        this.notices.set(notices);
        this.noticesFailed.set(false);
      },
      error: () => this.noticesFailed.set(true),
    });
  }
  markRead(notice: Notice) {
    this.api
      .read(this.tenant.id(), notice.id)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: () =>
          this.notices.update((rows) =>
            rows.map((n) => (n.id === notice.id ? { ...n, read: true } : n)),
          ),
        error: () => {},
      });
  }
  refresh() {
    this.revision.update((n) => n + 1);
  }
  today() {
    this.date.set('');
    this.refresh();
  }
  matches(a: Appointment) {
    const normalize = (s: string) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase();
    return normalize(a.customerName).includes(normalize(this.query().trim()));
  }
  appointmentAt(professional: Professional, minute: number) {
    const zone = this.snapshot()?.timeZone ?? 'America/Sao_Paulo';
    return this.snapshot()?.appointments.find(
      (a) =>
        a.membershipId === professional.id &&
        a.status !== 'Cancelled' &&
        toMinute(clock(a.startsAt, zone)) < minute + 20 &&
        toMinute(clock(a.startsAt, zone)) + a.durationMinutes > minute,
    );
  }
  isFirstBlock(a: Appointment, minute: number) {
    const start = toMinute(clock(a.startsAt, this.snapshot()!.timeZone));
    return start === minute;
  }
  isWorking(professional: Professional, minute: number) {
    const day = this.selectedDate()?.getDay();
    return (
      !!this.snapshot()?.periods.some(
        (p) => p.dayOfWeek === day && p.startMinute <= minute && p.endMinute >= minute + 20,
      ) &&
      !this.snapshot()?.blocks.some(
        (b) =>
          b.membershipId === professional.id && b.startMinute < minute + 20 && b.endMinute > minute,
      )
    );
  }
  open(appointment?: Appointment, professional?: Professional, minute?: number) {
    const day = this.snapshot();
    if (!day || (!appointment && !this.canManage())) return;
    const data: BookingDialogData = {
      tenant: this.tenant.id(),
      date: day.date,
      timeZone: day.timeZone,
      canManage: this.canManage(),
      canCancel:
        !!appointment &&
        appointment.status === 'Confirmed' &&
        (this.canManage() || appointment.membershipId === this.tenant.membership()?.id),
      appointment,
      membershipId: professional?.id,
      startLabel: minute == null ? undefined : minuteLabel(minute),
    };
    const mobile = window.innerWidth <= 700;
    this.dialog
      .open(PanelBookingDialog, {
        data,
        width: mobile ? '100vw' : '680px',
        maxWidth: '100vw',
        height: mobile ? '100dvh' : undefined,
        maxHeight: mobile ? '100dvh' : '90vh',
        panelClass: 'panel-booking-dialog',
      })
      .afterClosed()
      .subscribe((changed) => {
        if (changed) {
          this.feedback.done('Agenda atualizada com sucesso.');
          this.refresh();
        }
      });
  }
}
