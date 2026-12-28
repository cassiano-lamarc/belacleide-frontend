import { DetailsAction } from './appointment-details';
import { Avatar } from '../../shared/ui/photos';
import { ButtonLoading, LoadingOverlay } from '../../shared/ui/loading';
import { customerPhonePattern, CustomerPhoneInput } from '../../core/customer-phone';
import { customerNamePattern, validCustomerName } from '../../core/customer-name';
import { CurrencyPipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { provideNativeDateAdapter, MAT_DATE_LOCALE } from '@angular/material/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  debounceTime,
  distinctUntilChanged,
  Subject,
  Subscription,
  switchMap,
  catchError,
  of,
  finalize,
} from 'rxjs';
import { Appointment, Customer, Professional, Service } from '../../core/models';
import { MATERIAL } from '../../shared/ui/material';
import { SearchSelect } from '../../shared/ui/search-select';
import { ZonedDatePipe } from '../../shared/zoned-date.pipe';
import { clock, localDate } from '../../shared/time';
import { BookingService } from '../booking/booking.service';
import { CalendarService } from './calendar.service';

export interface BookingDialogData {
  tenant: string;
  date: string;
  timeZone: string;
  canManage: boolean;
  canCancel: boolean;
  appointment?: Appointment;
  membershipId?: string;
  startLabel?: string;
}

@Component({
  selector: 'app-panel-booking',
  imports: [
    DetailsAction,
    Avatar,
    ButtonLoading,
    LoadingOverlay,
    CustomerPhoneInput,
    ...MATERIAL,
    MatDialogModule,
    MatDatepickerModule,
    FormsModule,
    SearchSelect,
    CurrencyPipe,
    ZonedDatePipe,
  ],
  providers: [provideNativeDateAdapter(), { provide: MAT_DATE_LOCALE, useValue: 'pt-BR' }],
  templateUrl: './booking-dialog.html',
  styleUrl: './booking-dialog.scss',
})
export class PanelBookingDialog {
  readonly phonePattern = customerPhonePattern;
  readonly data = inject<BookingDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<PanelBookingDialog>);
  private readonly api = inject(CalendarService);
  private readonly booking = inject(BookingService);
  private readonly destroy = inject(DestroyRef);
  readonly editing = signal(!this.data.appointment);
  readonly creatingCustomer = signal(false);
  readonly customers = signal<Customer[]>([]);
  readonly customerText = signal(this.data.appointment?.customerName ?? '');
  readonly customer = signal<Customer | null>(
    this.data.appointment
      ? {
          id: this.data.appointment.localCustomerId ?? this.data.appointment.customerId ?? '',
          name: this.data.appointment.customerName,
          email: null,
          phone: null,
        }
      : null,
  );
  readonly services = signal<Service[]>([]);
  readonly professionals = signal<Professional[]>([]);
  readonly serviceOptions = computed(() =>
    this.services().map((s) => ({ value: s.id, label: s.name })),
  );
  readonly professionalOptions = computed(() =>
    this.professionals().map((p) => ({ value: p.id, label: p.name })),
  );
  readonly durations = Array.from({ length: 10 }, (_, i) => ({
    value: (i + 1) * 20,
    label: `${(i + 1) * 20} minutos`,
  }));
  readonly slots = signal<string[]>([]);
  readonly timeText = signal('');
  readonly timeOptions = computed(() =>
    this.slots().filter((s) => clock(s, this.data.timeZone).includes(this.timeText())),
  );
  readonly startsAt = computed(
    () => this.slots().find((s) => clock(s, this.data.timeZone) === this.timeText()) ?? '',
  );
  readonly saving = signal(false);
  readonly criticalLabel = signal('');
  readonly loadingSlots = signal(false);
  readonly message = signal('');
  readonly cancelling = signal(false);
  reason = '';
  readonly namePattern = customerNamePattern;
  newCustomer = { name: '', email: '', phone: '' };
  form = {
    serviceId: this.data.appointment?.serviceId ?? '',
    membershipId: this.data.appointment?.membershipId ?? this.data.membershipId ?? '',
    date: this.data.appointment
      ? localDate(this.data.timeZone, new Date(this.data.appointment.startsAt))
      : this.data.date,
    durationMinutes: this.data.appointment?.durationMinutes ?? 20,
    price: this.data.appointment?.price ?? 0,
  };
  private key = crypto.randomUUID();
  private customerSearch = new Subject<string>();
  private slotsRequest?: Subscription;
  private professionalsRequest?: Subscription;
  get selectedDate() {
    return this.form.date ? new Date(this.form.date + 'T12:00:00') : null;
  }
  changeDate(value: Date | null) {
    this.form.date =
      value && !isNaN(value.getTime())
        ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
        : '';
    this.loadSlots();
  }

  constructor() {
    this.customerSearch
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        switchMap((query) =>
          this.api.customers(this.data.tenant, query).pipe(catchError(() => of([]))),
        ),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe((rows) => this.customers.set(rows));
    if (this.data.canManage) {
      this.customerSearch.next('');
      this.booking
        .services(this.data.tenant)
        .pipe(takeUntilDestroyed(this.destroy))
        .subscribe({
          next: (rows) => {
            this.services.set(rows);
            if (this.form.serviceId) this.loadProfessionals(true);
          },
          error: () =>
            this.message.set(
              'Não foi possível carregar os serviços. Feche e abra o formulário para tentar novamente.',
            ),
        });
    }
    this.destroy.onDestroy(() => {
      this.slotsRequest?.unsubscribe();
      this.professionalsRequest?.unsubscribe();
    });
  }
  searchCustomers(value: string | Customer) {
    if (typeof value !== 'string') return;
    this.customerText.set(value);
    this.customer.set(null);
    this.customerSearch.next(value);
  }
  displayCustomer(value: string | Customer) {
    return typeof value === 'string' ? value : (value?.name ?? '');
  }
  selectCustomer(value: Customer) {
    this.customer.set(value);
    this.customerText.set(value.name);
    this.key = crypto.randomUUID();
  }
  saveCustomer() {
    if (this.saving() || !validCustomerName(this.newCustomer.name)) return;
    this.saving.set(true);
    this.api
      .createCustomer(this.data.tenant, this.newCustomer)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (customer) => {
          this.selectCustomer(customer);
          this.creatingCustomer.set(false);
          this.newCustomer = { name: '', email: '', phone: '' };
        },
        error: (error) =>
          this.message.set(
            error.status === 409
              ? 'Telefone já cadastrado.'
              : 'Não foi possível salvar o cliente. Confira os dados e tente novamente.',
          ),
      });
  }
  serviceChanged(id: string) {
    const previousMember = this.form.membershipId || this.data.membershipId || '';
    this.form.serviceId = id;
    const service = this.services().find((s) => s.id === id);
    this.form.durationMinutes = service?.durationMinutes ?? 20;
    this.form.price = service?.price ?? 0;
    this.form.membershipId = previousMember;
    this.professionals.set([]);
    this.slotsRequest?.unsubscribe();
    this.slots.set([]);
    this.timeText.set('');
    if (id) this.loadProfessionals();
    else {
      this.form.membershipId = '';
      this.loadSlots();
    }
  }
  loadProfessionals(restoring = false) {
    this.professionalsRequest?.unsubscribe();
    this.professionalsRequest = this.booking
      .professionals(this.data.tenant, this.form.serviceId)
      .subscribe({
        next: (rows) => {
          this.professionals.set(rows);
          if (rows.length === 1) this.form.membershipId = rows[0].id;
          else if (!rows.some((p) => p.id === this.form.membershipId)) this.form.membershipId = '';
          if (restoring && this.data.appointment)
            this.timeText.set(clock(this.data.appointment.startsAt, this.data.timeZone));
          else if (this.data.startLabel) this.timeText.set(this.data.startLabel);
          this.loadSlots();
        },
        error: () =>
          this.message.set(
            'Não foi possível carregar os profissionais. Selecione o serviço novamente.',
          ),
      });
  }
  loadSlots() {
    this.slotsRequest?.unsubscribe();
    const chosen = this.timeText();
    this.slots.set([]);
    this.key = crypto.randomUUID();
    const f = this.form;
    if (
      !f.serviceId ||
      !f.membershipId ||
      !f.date ||
      !this.durations.some((d) => d.value === Number(f.durationMinutes))
    ) {
      this.timeText.set('');
      this.loadingSlots.set(false);
      return;
    }
    this.loadingSlots.set(true);
    this.slotsRequest = this.api
      .slots(
        this.data.tenant,
        f.serviceId,
        f.membershipId,
        f.date,
        Number(f.durationMinutes),
        this.data.appointment?.id,
      )
      .pipe(finalize(() => this.loadingSlots.set(false)))
      .subscribe({
        next: (result) => {
          this.slots.set(result.starts);
          this.timeText.set(
            result.starts.some((s) => clock(s, result.timeZone) === chosen) ? chosen : '',
          );
        },
        error: () => {
          this.timeText.set('');
          this.message.set('Não foi possível consultar os horários. Tente novamente.');
        },
      });
  }
  save() {
    if (this.saving() || !this.startsAt() || !this.customer() || !this.data.canManage) return;
    const originalDisableClose = this.ref.disableClose;
    this.ref.disableClose = true;
    this.criticalLabel.set('Confirmando agendamento…');
    this.saving.set(true);
    this.message.set('');
    this.api
      .book(
        this.data.tenant,
        {
          ...this.form,
          customerId: this.customer()!.id,
          startsAt: this.startsAt(),
          durationMinutes: Number(this.form.durationMinutes),
          price: Number(this.form.price),
        },
        this.key,
        this.data.appointment?.id,
      )
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => {
          this.saving.set(false);
          this.criticalLabel.set('');
          this.ref.disableClose = originalDisableClose;
        }),
      )
      .subscribe({
        next: () => this.ref.close(true),
        error: (e) => {
          if (e.status === 409) {
            this.message.set(
              'Este horário acabou de ficar indisponível. Os dados foram mantidos; escolha um dos horários atualizados.',
            );
            this.loadSlots();
          } else
            this.message.set(
              'Não foi possível salvar a reserva. Confira os dados e tente novamente.',
            );
        },
      });
  }
  updated() {
    this.ref.close(true);
  }
  cancel() {
    if (!this.data.canCancel || !this.data.appointment || !this.reason.trim() || this.saving())
      return;
    const originalDisableClose = this.ref.disableClose;
    this.ref.disableClose = true;
    this.criticalLabel.set('Cancelando atendimento…');
    this.saving.set(true);
    this.api
      .cancel(this.data.appointment.id, this.reason.trim(), this.data.tenant)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => {
          this.saving.set(false);
          this.criticalLabel.set('');
          this.ref.disableClose = originalDisableClose;
        }),
      )
      .subscribe({
        next: () => this.ref.close(true),
        error: () => this.message.set('Não foi possível cancelar a reserva. Tente novamente.'),
      });
  }
}
