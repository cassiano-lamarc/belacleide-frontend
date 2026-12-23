import { ButtonLoading, Spinner } from '../../shared/ui/loading';
import { typeOptions } from './types';
import { AddressField } from './address-field';
import { Address } from '../../core/address.service';
import { CnpjValidator } from '../../shared/ui/cnpj-validator';
import { MATERIAL } from '../../shared/ui/material';
import { TimeSelect } from '../../shared/ui/time-select';
import { SearchSelect } from '../../shared/ui/search-select';
import { afterNextRender, Component, effect, inject, Injector, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { finalize, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { FeedbackService } from '../../core/http/feedback.service';
import { Establishment, OpeningPeriod } from '../../core/models';
import { TenantService } from '../../core/tenant.service';
import { WorkspaceNav } from '../../shared/ui/workspace-nav';
import { minuteLabel, toMinute } from '../../shared/time';
import { EstablishmentService } from './establishment.service';
@Component({
  selector: 'app-establishment',
  imports: [
    ButtonLoading,
    Spinner,
    RouterLink,
    AddressField,
    CnpjValidator,
    ...MATERIAL,
    SearchSelect,
    TimeSelect,
    FormsModule,
    WorkspaceNav,
  ],
  templateUrl: './establishment.html',
  styleUrl: './establishment.scss',
})
export class EstablishmentPage {
  readonly typeOptions = typeOptions;
  readonly tenant = inject(TenantService);
  private readonly auth = inject(AuthService);
  private readonly api = inject(EstablishmentService);
  private readonly feedback = inject(FeedbackService);
  readonly establishment = signal<Establishment | null>(null);
  readonly loading = signal(false);
  readonly failed = signal(false);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  readonly creating = signal(this.route.snapshot.queryParamMap.get('cadastro') === 'novo');
  readonly saving = signal(false);
  readonly periods = signal<OpeningPeriod[]>([]);
  readonly days = [
    'Domingo',
    'Segunda-feira',
    'Terça-feira',
    'Quarta-feira',
    'Quinta-feira',
    'Sexta-feira',
    'Sábado',
  ];
  readonly address = signal<Address | null>(null);
  readonly onboarding = signal(
    this.route.snapshot.queryParamMap.get('cadastro') === 'funcionamento',
  );
  form = {
    name: '',
    cnpj: '',
    type: 'Salão de beleza',
    timeZone: 'America/Sao_Paulo',
    jobTitle: '',
  };
  readonly minuteLabel = minuteLabel;
  constructor() {
    effect((onCleanup) => {
      const id = this.tenant.id();
      this.establishment.set(null);
      this.loading.set(!!id);
      this.failed.set(false);
      if (!id) return;
      const sub = this.api
        .get(id)
        .pipe(finalize(() => this.loading.set(false)))
        .subscribe({
          next: (r) => {
            this.establishment.set(r.establishment);
            this.periods.set(r.periods);
            if (this.onboarding() || this.route.snapshot.fragment === 'funcionamento') {
              afterNextRender(
                () => {
                  const heading = document.getElementById('funcionamento');
                  heading?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
                  heading?.focus({ preventScroll: true });
                },
                { injector: this.injector },
              );
            }
          },
          error: () => this.failed.set(true),
        });
      onCleanup(() => sub.unsubscribe());
    });
  }
  dayPeriods(day: number) {
    return this.periods().filter((p) => p.dayOfWeek === day);
  }
  add(day: number) {
    this.periods.update((p) => [...p, { dayOfWeek: day, startMinute: 540, endMinute: 1320 }]);
  }
  remove(period: OpeningPeriod) {
    this.periods.update((p) => p.filter((x) => x !== period));
  }
  change(period: OpeningPeriod, key: 'startMinute' | 'endMinute', value: string | number) {
    const minute = typeof value === 'number' ? value : toMinute(value);
    this.periods.update((p) => p.map((x) => (x === period ? { ...x, [key]: minute } : x)));
  }
  repeatDay(day: number) {
    if (!this.tenant.admin()) return;
    const source = this.dayPeriods(day);
    if (!source.length) return;
    this.periods.set(
      this.days.flatMap((_, index) =>
        source.map((p) => ({
          dayOfWeek: index,
          startMinute: p.startMinute,
          endMinute: p.endMinute,
        })),
      ),
    );
    this.feedback.done(
      'Horários copiados para todos os dias. Revise as faixas e clique em Salvar funcionamento para aplicar.',
    );
  }
  saveOpening() {
    if (!this.tenant.admin() || this.saving()) return;
    const id = this.tenant.id();
    this.saving.set(true);
    this.api
      .opening(id, this.periods())
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.feedback.done(
            'Funcionamento atualizado. Reservas já confirmadas foram preservadas.',
          );
          if (this.onboarding()) {
            this.tenant.select(id);
            this.onboarding.set(false);
            void this.router.navigate(['/painel'], { replaceUrl: true });
          }
        },
        error: () => {},
      });
  }
  create() {
    const address = this.address();
    if (!address || this.saving() || !this.creating()) return;
    this.saving.set(true);
    this.api
      .create({ ...this.form, ...address })
      .pipe(
        switchMap((e) => {
          this.tenant.select(e.id);
          return this.auth.refresh();
        }),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: () => {
          this.creating.set(false);
          this.onboarding.set(true);
          this.address.set(null);
          void this.router.navigate(['/estabelecimento'], {
            queryParams: { cadastro: 'funcionamento' },
            fragment: 'funcionamento',
            replaceUrl: true,
          });
          this.feedback.done(
            'Estabelecimento cadastrado. Convide a equipe e configure os serviços.',
          );
        },
        error: () => {},
      });
  }
}
