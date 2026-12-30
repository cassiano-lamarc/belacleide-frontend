import { GuestFields } from './guest-fields';
import { APP_AREA } from '../../core/area';
import { AppointmentActions } from '../booking/appointment-actions';
import { environment } from '../../../environments/environment';
import { Gallery } from '../../shared/ui/photos';
import { Spinner, Skeleton, ButtonLoading } from '../../shared/ui/loading';
import { LoadingService } from '../../core/http/loading.service';
import { DayPicker } from '../../shared/ui/day-picker';
import { DiscoveryMap } from './discovery-map';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { NgTemplateOutlet } from '@angular/common';
import { FeedbackService } from '../../core/http/feedback.service';
import { MatPaginatorModule, MatPaginatorIntl } from '@angular/material/paginator';
import { PortuguesePaginator } from '../../shared/ui/portuguese-paginator';
import { MATERIAL } from '../../shared/ui/material';
import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { finalize, Subscription } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import {
  Appointment,
  Establishment,
  OpeningPeriod,
  Professional,
  Service,
  TimeWindow,
  AvailabilityWeek,
} from '../../core/models';
import { clock, localDate, toMinute } from '../../shared/time';

import { BookingService } from './booking.service';
import { CustomerBookings } from './customer-bookings';

interface BookingDraft {
  establishmentId: string;
  serviceId: string;
  professionalId: string;
  date: string;
  time: string;
}

@Component({
  selector: 'app-booking',
  providers: [{ provide: MatPaginatorIntl, useClass: PortuguesePaginator }],
  imports: [
    GuestFields,
    AppointmentActions,
    Gallery,
    Spinner,
    Skeleton,
    ButtonLoading,
    DayPicker,
    DiscoveryMap,
    MatPaginatorModule,
    MatTabsModule,
    NgTemplateOutlet,
    ...MATERIAL,
    FormsModule,
    DatePipe,
    CurrencyPipe,
    RouterLink,
    CustomerBookings,
  ],
  templateUrl: './booking.html',
  styleUrl: './booking.scss',
})
export class Booking implements OnInit {
  readonly catalogPath = inject(APP_AREA) === 'combined' ? '/customer' : '/';
  readonly guestMode = signal(false);
  readonly guestTerms = signal<{ version: string; document: string } | null>(null);
  guestName = '';
  guestPhone = '';
  guestAccepted = false;
  private secret = '';
  readonly manageLink = signal('');
  private bookGuest() {
    if (!this.secret)
      this.secret = Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
        n.toString(16).padStart(2, '0'),
      ).join('');
    return this.api.guest({
      establishmentId: this.establishment()!.id,
      serviceId: this.service()!.id,
      membershipId: this.professional()!.id,
      startsAt: this.startsAt(),
      name: this.guestName,
      phone: this.guestPhone,
      accepted: this.guestAccepted,
      version: this.guestTerms()?.version,
      secret: this.secret,
    });
  }
  readonly auth = inject(AuthService);
  private readonly api = inject(BookingService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroy = inject(DestroyRef);
  readonly apiUrl = environment.apiUrl;
  readonly linkToken = signal('');
  readonly week = signal<AvailabilityWeek | null>(null);
  private readonly progress = inject(LoadingService);
  private readonly feedback = inject(FeedbackService);
  selectTab(index: number) {
    const mine = index === 1;
    if (this.showMyBookings() === mine) return;
    this.showMyBookings.set(mine);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParamsHandling: 'merge',
      queryParams: {
        tab: mine ? 'meus' : null,
        establishment: this.linkToken() ? null : this.establishment()?.id,
      },
    });
  }
  readonly showMyBookings = signal(false);
  readonly unavailable = signal(false);
  readonly bookingMessage = signal('');
  private weekRequest?: Subscription;
  private linkRequest?: Subscription;
  private clockTimer?: ReturnType<typeof setInterval>;
  readonly currentInstant = signal(Date.now());

  readonly suggestions = signal<Establishment[]>([]);
  private searchTimer?: ReturnType<typeof setTimeout>;
  private suggestionRequest?: Subscription;
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly position = signal<[number, number] | null>(null);
  readonly followPosition = signal(false);
  private locationVersion = 0;
  query = '';
  readonly searched = signal(false);
  private unique(items: Establishment[]) {
    return [...new Map(items.map((e) => [e.id, e])).values()];
  }
  changeQuery(value: string | Establishment) {
    if (typeof value !== 'string') return;
    this.query = value;
    this.locationMessage.set('');
    this.followPosition.set(false);
    this.establishmentsRequest?.unsubscribe();
    this.suggestionRequest?.unsubscribe();
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.establishments.set([]);
    this.suggestions.set([]);
    this.locationVersion++;
    this.total.set(0);
    this.page.set(1);
    this.searched.set(false);
    this.loading.set(false);
    this.failed.set(false);
    if (!value.trim()) {
      this.search();
      return;
    }
    this.searchTimer = setTimeout(() => {
      this.loading.set(true);
      this.suggestionRequest = this.api
        .establishments(new URLSearchParams({ query: value, pageSize: '8' }).toString())
        .subscribe({
          next: (r) => {
            this.loading.set(false);
            this.suggestions.set(this.unique(r.items));
            this.searched.set(!r.items.length);
          },
          error: () => {
            this.loading.set(false);
            this.failed.set(true);
          },
        });
    }, 250);
  }
  displaySuggestion(value: string | Establishment): string {
    return typeof value === 'string' ? value : (value?.name ?? '');
  }
  selectSearchSuggestion(value: Establishment) {
    this.query = value.name;
    this.openProfile(value.id);
  }
  readonly page = signal(1);
  readonly total = signal(0);
  readonly locationMessage = signal('');
  readonly periods = signal<OpeningPeriod[]>([]);

  readonly days = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  openingMinute(value: number) {
    return (
      String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0')
    );
  }
  search(page = 1) {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.suggestionRequest?.unsubscribe();
    this.suggestions.set([]);
    this.page.set(page);
    this.loadEstablishments();
  }
  locate() {
    if (!this.browser) return;
    const version = ++this.locationVersion;
    const active = () =>
      !this.destroy.destroyed &&
      version === this.locationVersion &&
      !this.establishment() &&
      !this.linkToken();
    const failed = () => {
      if (!active()) return;
      this.followPosition.set(false);
      this.locationMessage.set('Localização indisponível ou recusada. Use a busca manual.');
      if (this.query.trim()) this.search();
    };
    if (!navigator.geolocation) {
      failed();
      return;
    }
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (!active()) return;
          this.position.set([coords.latitude, coords.longitude]);
          this.followPosition.set(true);
          this.locationMessage.set('Sua localização está indicada no mapa.');
          this.search();
        },
        failed,
        { timeout: 10000 },
      );
    } catch {
      failed();
    }
  }
  readonly establishments = signal<Establishment[]>([]);
  readonly establishment = signal<Establishment | null>(null);
  readonly services = signal<Service[]>([]);
  readonly servicesFailed = signal(false);
  readonly professionals = signal<Professional[]>([]);
  readonly service = signal<Service | null>(null);
  readonly professional = signal<Professional | null>(null);
  readonly windows = signal<TimeWindow[]>([]);
  readonly visibleWindows = computed(() => {
    const duration = (this.service()?.durationMinutes ?? 20) * 60000;
    const slots: TimeWindow[] = [];
    const day = new Date(this.date() + 'T12:00:00Z').getUTCDay();
    for (const w of this.windows()) {
      const from = new Date(w.start).getTime();
      const localMinute = toMinute(
        clock(w.start, this.establishment()?.timeZone ?? 'America/Sao_Paulo'),
      );
      const opening = this.periods().find(
        (p) => p.dayOfWeek === day && p.startMinute <= localMinute && p.endMinute > localMinute,
      );
      if (!opening) continue;
      const offset = (20 - ((localMinute - opening.startMinute) % 20)) % 20;
      for (
        let t = from + offset * 60000;
        t + duration <= new Date(w.end).getTime() &&
        t + duration <= from + (opening.endMinute - localMinute) * 60000;
        t += 20 * 60000
      ) {
        if (t > this.currentInstant())
          slots.push({
            start: new Date(t).toISOString(),
            end: new Date(t + duration).toISOString(),
          });
      }
    }
    return slots;
  });
  readonly date = signal(localDate());
  readonly time = signal('');
  readonly step = signal(0);
  private readonly bookingMain = viewChild<ElementRef<HTMLElement>>('bookingMain');
  private readonly injector = inject(Injector);

  goToStep(next: number) {
    this.step.set(next);
    if (!this.browser) return;
    afterNextRender(
      () => {
        if (this.step() !== next || this.showMyBookings() || this.completed()) return;
        const panel = this.bookingMain()?.nativeElement;
        if (!panel) return;
        const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        panel.scrollIntoView?.({ block: 'start', behavior: reduceMotion ? 'instant' : 'smooth' });
        panel.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }
  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly reservation = signal<Appointment | undefined>(undefined);
  readonly completed = signal(false);
  readonly failed = signal(false);
  readonly category = signal('Todos');
  readonly categories = computed(() => [
    'Todos',
    ...new Set(this.services().map((s) => s.category)),
  ]);
  readonly visibleServices = computed(() =>
    this.services().filter((s) => this.category() === 'Todos' || s.category === this.category()),
  );
  readonly today = computed(() =>
    localDate(this.establishment()?.timeZone, new Date(this.currentInstant())),
  );
  readonly steps = ['Serviço', 'Profissional', 'Data e horário'];
  readonly startsAt = computed(() => {
    const time = this.time();
    if (!time || !this.service()) return '';
    const zone = this.establishment()?.timeZone;
    const slot = this.visibleWindows().find(
      (w) => this.label(w.start) === time && localDate(zone, new Date(w.start)) === this.date(),
    );
    return slot?.start ?? '';
  });

  private key = crypto.randomUUID();
  private draft: BookingDraft | null = null;
  private servicesRequest?: Subscription;
  private professionalsRequest?: Subscription;
  private availabilityRequest?: Subscription;
  private establishmentsRequest?: Subscription;
  private bookingRequest?: Subscription;

  constructor() {
    if (this.browser)
      try {
        this.draft = JSON.parse(sessionStorage.getItem('bc-booking-draft') ?? 'null');
      } catch {
        this.draft = null;
      }
    this.destroy.onDestroy(() => {
      if (this.searchTimer) clearTimeout(this.searchTimer);
      this.suggestionRequest?.unsubscribe();
      this.locationVersion++;
      this.establishmentsRequest?.unsubscribe();
      this.servicesRequest?.unsubscribe();
      this.professionalsRequest?.unsubscribe();
      this.availabilityRequest?.unsubscribe();
      this.bookingRequest?.unsubscribe();
      this.weekRequest?.unsubscribe();
      this.linkRequest?.unsubscribe();
      if (this.clockTimer) clearInterval(this.clockTimer);
    });
  }

  ngOnInit() {
    if (this.route.snapshot.queryParamMap.get('guest') === '1' && !this.auth.signedIn()) {
      this.guestMode.set(true);
      this.auth.terms().subscribe({
        next: (t) => this.guestTerms.set(t),
        error: () => this.feedback.fail('Termos indisponíveis.'),
      });
    }
    if (this.browser)
      this.clockTimer = setInterval(() => {
        this.currentInstant.set(Date.now());
        if (this.time() && !this.completed() && !this.submitting() && !this.startsAt()) {
          this.time.set('');
          this.bookingMessage.set('O horário selecionado expirou. Escolha outro horário.');
        }
        if (
          !this.loading() &&
          !this.submitting() &&
          this.step() === 2 &&
          this.linkToken() &&
          this.week() &&
          !this.completed() &&
          !this.showMyBookings() &&
          localDate(this.establishment()?.timeZone) > this.week()!.today
        ) {
          this.step.set(2);
          this.loadWeek();
        }
      }, 1000);
    const token = this.route.snapshot.paramMap?.get('token');
    this.route.paramMap?.pipe(takeUntilDestroyed(this.destroy)).subscribe((params) => {
      const nextToken = params.get('token');
      if (nextToken && nextToken !== this.linkToken()) this.openLink(nextToken);
    });
    this.showMyBookings.set(this.route.snapshot.queryParamMap.get('tab') === 'meus');
    this.route.queryParamMap?.pipe(takeUntilDestroyed(this.destroy)).subscribe((params) => {
      this.showMyBookings.set(params.get('tab') === 'meus');
      const id = params.get('establishment');
      if (!this.linkToken() && id && this.establishment() && id !== this.establishment()?.id)
        this.openProfile(id);
    });
    if (token) {
      if (token !== this.linkToken()) this.openLink(token);
      return;
    }
    const wanted = this.route.snapshot.queryParamMap.get('establishment');
    if (wanted) this.openProfile(wanted);
    else {
      if (this.browser && !this.establishment()) {
        this.loadEstablishments();
        if (!this.query.trim()) this.locate();
      }
    }
  }
  private openLink(token: string) {
    this.linkRequest?.unsubscribe();
    this.establishmentsRequest?.unsubscribe();
    this.servicesRequest?.unsubscribe();
    this.professionalsRequest?.unsubscribe();
    this.weekRequest?.unsubscribe();
    this.availabilityRequest?.unsubscribe();
    this.linkToken.set(token);
    this.establishment.set(null);
    this.week.set(null);
    this.showMyBookings.set(false);
    this.completed.set(false);
    this.unavailable.set(false);
    this.loading.set(true);
    this.linkRequest = this.api.resolveLink(token).subscribe({
      next: (r) => {
        this.establishments.set([r.establishment]);
        this.periods.set(r.periods);
        this.chooseEstablishment(r.establishment.id);
      },
      error: () => {
        this.loading.set(false);
        this.unavailable.set(true);
      },
    });
  }

  loadEstablishments() {
    this.establishmentsRequest?.unsubscribe();
    const position = this.followPosition() ? this.position() : null;
    this.establishments.set([]);
    this.loading.set(true);
    this.failed.set(false);
    this.searched.set(true);
    this.total.set(0);
    this.establishmentsRequest = this.api
      .establishments(
        new URLSearchParams({
          query: this.query,
          page: String(this.page()),
          ...(position
            ? {
                latitude: String(position[0]),
                longitude: String(position[1]),
              }
            : {}),
        }).toString(),
      )
      .subscribe({
        next: (list) => {
          this.loading.set(false);
          this.establishments.set(this.unique(list.items));
          this.total.set(list.total);
        },
        error: () => {
          this.loading.set(false);
          this.failed.set(true);
          this.total.set(0);
        },
      });
  }

  openProfile(id: string) {
    this.locationVersion++;
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.suggestionRequest?.unsubscribe();
    this.establishmentsRequest?.unsubscribe();
    this.loading.set(true);
    this.establishmentsRequest = this.api.profile(id).subscribe({
      next: (r) => {
        this.establishments.set([r.establishment]);
        this.periods.set(r.periods);
        this.chooseEstablishment(id);
      },
      error: () => {
        this.loading.set(false);
        this.failed.set(true);
      },
    });
  }
  chooseEstablishment(id: string) {
    this.weekRequest?.unsubscribe();
    this.week.set(null);
    this.servicesRequest?.unsubscribe();
    this.professionalsRequest?.unsubscribe();
    this.availabilityRequest?.unsubscribe();
    this.establishment.set(this.establishments().find((e) => e.id === id) ?? null);
    this.service.set(null);
    this.professional.set(null);
    this.services.set([]);
    this.servicesFailed.set(false);
    this.windows.set([]);
    this.time.set('');
    this.goToStep(0);
    this.category.set('Todos');
    this.completed.set(false);
    this.date.set(localDate(this.establishment()?.timeZone));
    this.key = crypto.randomUUID();
    if (this.draft?.establishmentId !== id) this.clearDraft();
    this.loading.set(true);
    this.servicesRequest = this.api.services(id).subscribe({
      next: (rows) => {
        this.loading.set(false);
        this.services.set(rows);
        const saved = rows.find((s) => s.id === this.draft?.serviceId);
        if (saved) this.chooseService(saved);
      },
      error: () => {
        this.loading.set(false);
        this.servicesFailed.set(true);
      },
    });
  }

  chooseService(s: Service) {
    this.weekRequest?.unsubscribe();
    this.week.set(null);
    this.professionalsRequest?.unsubscribe();
    this.availabilityRequest?.unsubscribe();
    this.service.set(s);
    this.professional.set(null);
    this.professionals.set([]);
    this.windows.set([]);
    this.time.set('');
    this.goToStep(1);
    this.key = crypto.randomUUID();
    this.loading.set(true);
    this.professionalsRequest = this.api.professionals(this.establishment()!.id, s.id).subscribe({
      next: (rows) => {
        this.loading.set(false);
        this.professionals.set(rows);
        const saved = rows.find((p) => p.id === this.draft?.professionalId);
        if (saved) {
          this.date.set(this.draft!.date);
          this.chooseProfessional(saved);
        }
      },
      error: () => this.loading.set(false),
    });
  }

  chooseProfessional(p: Professional) {
    this.professional.set(p);
    this.goToStep(2);
    if (this.linkToken()) this.loadWeek(this.draft?.date);
    else this.loadAvailability();
  }
  shiftDate(date: string, days: number) {
    const d = new Date(date + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }
  dayLabel(date: string) {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'UTC',
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
    }).format(new Date(date + 'T12:00:00Z'));
  }
  moveWeek(delta: number) {
    const first = this.week()?.days[0]?.date;
    if (first) {
      this.clearDraft();
      this.loadWeek(this.shiftDate(first, delta * 7));
    }
  }
  loadWeek(start?: string) {
    if (!this.establishment() || !this.service() || !this.professional()) return;
    this.availabilityRequest?.unsubscribe();
    this.weekRequest?.unsubscribe();
    this.windows.set([]);
    this.time.set('');
    this.loading.set(true);
    this.key = crypto.randomUUID();
    if (start && start < localDate(this.establishment()!.timeZone)) start = undefined;
    this.weekRequest = this.api
      .week(this.establishment()!.id, this.service()!.id, this.professional()!.id, start)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (week) => {
          this.week.set(week);
          const selected = week.days.find((day) => day.date === this.draft?.date) ?? week.days[0];
          this.date.set(selected.date);
          this.windows.set(selected.windows);
          this.restoreDraft();
        },
        error: () => {
          this.week.set(null);
          this.clearDraft();
        },
      });
  }
  private restoreDraft() {
    if (!this.draft) return;
    this.time.set(this.draft.date === this.date() ? this.draft.time : '');
    this.clearDraft();
    this.step.set(2);
    if (!this.startsAt()) {
      this.time.set('');
      this.bookingMessage.set(
        'O horário escolhido não está mais disponível. Escolha outro horário.',
      );
    }
  }
  changeDate(date: string) {
    if (!date || date < this.today()) return;
    this.weekRequest?.unsubscribe();
    this.date.set(date);
    this.clearDraft();
    this.bookingMessage.set('');
    if (this.linkToken() && !this.week()?.days.some((day) => day.date === date))
      this.loadWeek(date);
    else this.loadAvailability();
  }
  changeTime(time: string) {
    this.currentInstant.set(Date.now());
    if (!this.visibleWindows().some((w) => this.label(w.start) === time)) {
      this.time.set('');
      return;
    }
    this.bookingMessage.set('');
    this.time.set(time);
    this.key = crypto.randomUUID();
  }

  loadAvailability() {
    this.availabilityRequest?.unsubscribe();
    this.windows.set([]);
    this.time.set('');
    this.key = crypto.randomUUID();
    this.loading.set(true);
    this.availabilityRequest = this.api
      .availability(
        this.establishment()!.id,
        this.service()!.id,
        this.professional()!.id,
        this.date(),
      )
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (r) => {
          this.windows.set(r.windows);
          this.restoreDraft();
        },
        error: () => this.clearDraft(),
      });
  }

  label(instant: string) {
    return clock(instant, this.establishment()!.timeZone);
  }
  lastStart(w: TimeWindow) {
    return this.label(
      new Date(new Date(w.end).getTime() - this.service()!.durationMinutes * 60000).toISOString(),
    );
  }

  confirm() {
    this.currentInstant.set(Date.now());
    if (
      !this.establishment() ||
      !this.professional() ||
      !this.service() ||
      !this.startsAt() ||
      this.submitting() ||
      this.completed()
    )
      return;
    // Also retain the draft if a previously authenticated session expires during confirmation.
    sessionStorage.setItem(
      'bc-booking-draft',
      JSON.stringify({
        establishmentId: this.establishment()!.id,
        serviceId: this.service()!.id,
        professionalId: this.professional()!.id,
        date: this.date(),
        time: this.time(),
      } satisfies BookingDraft),
    );
    if (
      !this.guestMode() &&
      (!this.auth.signedIn() ||
        this.auth.needsName() ||
        (this.auth.identity() && !this.auth.identity()?.user.phoneNumber?.trim()))
    ) {
      void this.router.navigate([this.auth.signedIn() ? '/meus-dados' : '/login/cliente'], {
        queryParams: {
          returnUrl: this.linkToken()
            ? '/agendar/' + this.linkToken()
            : '/?establishment=' + this.establishment()!.id,
        },
      });
      return;
    }
    this.submitting.set(true);
    this.bookingRequest = this.progress
      .block('Confirmando agendamento…', () =>
        this.guestMode()
          ? this.bookGuest()
          : this.api.book(
              this.establishment()!.id,
              this.service()!.id,
              this.professional()!.id,
              this.startsAt(),
              this.key,
            ),
      )
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (appointment) => {
          if (this.guestMode()) {
            this.manageLink.set(location.origin + '/customer/reserva#' + this.secret);
            this.secret = '';
          }
          this.clearDraft();
          this.service.update((service) =>
            service
              ? {
                  ...service,
                  durationMinutes: appointment.durationMinutes ?? service.durationMinutes,
                  price: appointment.price ?? service.price,
                }
              : service,
          );
          this.reservation.set({
            ...appointment,
            serviceName: this.service()!.name,
            professionalName: this.professional()!.name,
            establishmentName: this.establishment()!.name,
          });
          this.completed.set(true);
          this.feedback.done('Agendamento confirmado.');
        },
        error: (e) => {
          if (e.status === 409) {
            this.clearDraft();
            this.bookingMessage.set(
              'Este horário acabou de ser reservado. Escolha outro horário disponível.',
            );
            this.step.set(2);
            if (this.linkToken()) this.loadWeek(this.date());
            else this.loadAvailability();
          }
        },
      });
  }

  clearConfirmation(id: string) {
    if (this.reservation()?.id !== id) return;
    this.reservation.set(undefined);
    this.completed.set(false);
    this.time.set('');
    this.key = crypto.randomUUID();
    this.goToStep(0);
  }

  another() {
    this.manageLink.set('');
    this.guestAccepted = false;
    this.selectTab(0);
    this.weekRequest?.unsubscribe();
    this.availabilityRequest?.unsubscribe();
    this.week.set(null);
    this.clearDraft();
    this.completed.set(false);
    this.goToStep(0);
    this.service.set(null);
    this.professional.set(null);
    this.windows.set([]);
    this.time.set('');
    this.key = crypto.randomUUID();
  }

  private clearDraft() {
    this.draft = null;
    if (this.browser) sessionStorage.removeItem('bc-booking-draft');
  }
}
