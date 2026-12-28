import { Skeleton, ButtonLoading } from '../../shared/ui/loading';
import { MATERIAL } from '../../shared/ui/material';
import { SearchSelect } from '../../shared/ui/search-select';
import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { afterNextRender, ElementRef, Injector, viewChild } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { finalize, forkJoin, Subscription, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CatalogService } from '../service-catalog/catalog.service';
import { FeedbackService } from '../../core/http/feedback.service';
import { Invitation, Role, Staff, Service } from '../../core/models';
import { TenantService } from '../../core/tenant.service';
import { WorkspaceNav } from '../../shared/ui/workspace-nav';
import { StaffService } from './staff.service';
@Component({
  selector: 'app-staff',
  imports: [
    Skeleton,
    ButtonLoading,
    ...MATERIAL,
    MatCheckboxModule,
    SearchSelect,
    FormsModule,
    DatePipe,
    WorkspaceNav,
  ],
  templateUrl: './staff.html',
  styleUrl: './staff.scss',
})
export class StaffPage {
  readonly roleOptions = [
    { value: 'Provider', label: 'Prestador' },
    { value: 'Receptionist', label: 'Recepcionista' },
    { value: 'Admin', label: 'Admin' },
  ];
  readonly tenant = inject(TenantService);
  private readonly api = inject(StaffService);
  private readonly feedback = inject(FeedbackService);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  readonly services = signal<Service[]>([]);
  readonly editingServices = signal<Staff | null>(null);
  readonly selectedServices = signal<string[]>([]);
  private readonly injector = inject(Injector);
  private readonly employeePanel = viewChild<ElementRef<HTMLElement>>('employeePanel');
  private readonly servicePanel = viewChild<ElementRef<HTMLElement>>('servicePanel');
  readonly servicesFailed = signal(false);
  readonly eligible = computed(() =>
    this.services()
      .filter((s) => s.active)
      .map((s) => s.id),
  );
  readonly selectedCount = computed(
    () => this.eligible().filter((id) => this.selectedServices().includes(id)).length,
  );
  readonly allSelected = computed(
    () => this.selectedCount() > 0 && this.selectedCount() === this.eligible().length,
  );
  readonly servicesLoading = signal(false);
  readonly editing = signal<Staff | null>(null);
  employee = {
    name: '',
    jobTitle: '',
    performsServices: true,
    email: '',
    role: 'Provider' as Role,
  };
  readonly staff = signal<Staff[]>([]);
  readonly invitations = signal<Invitation[]>([]);
  readonly saving = signal(false);
  readonly savingAction = signal('');
  readonly staffLoading = signal(false);
  readonly staffFailed = signal(false);
  readonly invitesLoading = signal(false);
  readonly invitesFailed = signal(false);
  readonly pending = computed(() =>
    this.invitations().filter(
      (i) => i.status === 'Pending' && new Date(i.expiresAt).getTime() > Date.now(),
    ),
  );
  readonly occupied = computed(
    () => this.staff().length + this.pending().filter((i) => !i.membershipId).length,
  );
  form: {
    email: string;
    role: Role;
    jobTitle: string;
    membershipId: string | null;
    performsServices: boolean;
  } = {
    email: '',
    role: 'Provider',
    jobTitle: '',
    membershipId: null,
    performsServices: true,
  };
  private requests = new Subscription();
  private servicesRequest?: Subscription;
  constructor() {
    effect((onCleanup) => {
      onCleanup(() => {
        this.requests.unsubscribe();
        this.servicesRequest?.unsubscribe();
      });
      const id = this.tenant.id();
      const admin = this.tenant.admin();
      untracked(() => {
        this.staff.set([]);
        this.invitations.set([]);
        this.editing.set(null);
        this.editingServices.set(null);
        this.form.membershipId = null;
        if (id && (admin || this.tenant.membership()?.role === 'Receptionist')) this.load();
      });
    });
  }
  load() {
    this.requests.unsubscribe();
    this.requests = new Subscription();
    const id = this.tenant.id();
    this.staffLoading.set(true);
    this.staffFailed.set(false);
    this.requests.add(
      this.api
        .list(id)
        .pipe(finalize(() => this.staffLoading.set(false)))
        .subscribe({ next: (r) => this.staff.set(r), error: () => this.staffFailed.set(true) }),
    );
    if (this.tenant.admin()) {
      this.invitesLoading.set(true);
      this.invitesFailed.set(false);
      this.requests.add(
        this.api
          .invitations(id)
          .pipe(finalize(() => this.invitesLoading.set(false)))
          .subscribe({
            next: (r) => this.invitations.set(r),
            error: () => this.invitesFailed.set(true),
          }),
      );
    }
  }
  accessState(member: Staff) {
    if (member.userId) return 'Acesso ativo';
    return this.pending().some((i) => i.membershipId === member.id)
      ? 'Convite pendente'
      : 'Sem convite';
  }
  role(role: Role) {
    return { Admin: 'Admin', Receptionist: 'Recepcionista', Provider: 'Prestador' }[role];
  }
  staffName(id: string) {
    return this.staff().find((m) => m.id === id)?.name ?? '';
  }
  invite() {
    if (this.saving()) return;
    this.savingAction.set('invite');
    this.saving.set(true);
    this.api
      .invite(this.tenant.id(), this.form)
      .pipe(
        finalize(() => {
          this.saving.set(false);
          this.savingAction.set('');
        }),
      )
      .subscribe({
        next: (result) => {
          this.form = {
            email: '',
            role: 'Provider',
            jobTitle: '',
            membershipId: null,
            performsServices: true,
          };
          this.feedback.done(
            result.notificationSent
              ? 'Convite disponível na aplicação e notificação enviada.'
              : 'Convite disponível na aplicação. Não foi possível enviar a notificação por e-mail.',
          );
          this.load();
        },
        error: () => {},
      });
  }
  revoke(id: string) {
    this.api.revoke(this.tenant.id(), id).subscribe({
      next: () => {
        this.feedback.done('Convite revogado. Cadastros existentes foram preservados.');
        this.load();
      },
      error: () => {},
    });
  }
  addMyself() {
    if (this.saving()) return;
    this.savingAction.set('myself');
    this.saving.set(true);
    this.api
      .myself(this.tenant.id())
      .pipe(
        switchMap(() => this.auth.refresh()),
        finalize(() => {
          this.saving.set(false);
          this.savingAction.set('');
        }),
      )
      .subscribe({
        next: () => {
          this.feedback.done(
            'Você já pode atender mantendo seu acesso de Admin. Associe seus serviços na equipe.',
          );
          this.load();
        },
        error: () => {},
      });
  }
  saveEmployee(form: NgForm) {
    if (form.invalid) {
      form.control.markAllAsTouched();
      return;
    }
    if (this.saving()) return;
    this.savingAction.set('employee');
    this.saving.set(true);
    const request = this.editing()
      ? this.api.update(this.tenant.id(), { ...this.editing()!, ...this.employee })
      : this.api.create(this.tenant.id(), this.employee);
    request
      .pipe(
        switchMap(() => this.auth.refresh()),
        finalize(() => {
          this.saving.set(false);
          this.savingAction.set('');
        }),
      )
      .subscribe({
        next: () => {
          this.editing.set(null);
          this.employee = {
            name: '',
            jobTitle: '',
            performsServices: true,
            email: '',
            role: 'Provider' as Role,
          };
          form.resetForm({
            employeeName: '',
            employeeJob: '',
            employeeEmail: '',
            employeeRole: this.employee.role,
            employeePerforms: this.employee.performsServices,
          });
          this.feedback.done(
            'Funcionário salvo. Se informado, o convite estará disponível na aplicação para a conta convidada.',
          );
          this.load();
        },
        error: (error) => {
          if (error.status === 502)
            this.api.list(this.tenant.id()).subscribe({
              next: (rows) => {
                this.staff.set(rows);
                const saved = rows.find(
                  (m) =>
                    m.email === this.employee.email.trim().toLowerCase() &&
                    m.name === this.employee.name.trim(),
                );
                if (saved) this.edit(saved);
              },
              error: () => {},
            });
        },
      });
  }
  edit(member: Staff, focusEmail = false) {
    this.editing.set(member);
    this.employee = {
      name: member.name,
      email: member.email ?? '',
      role: member.role,
      jobTitle: member.jobTitle,
      performsServices: !!member.performsServices,
    };
    afterNextRender(
      () => {
        const panel = this.employeePanel()?.nativeElement;
        panel?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
        panel
          ?.querySelector<HTMLInputElement>(
            focusEmail ? '[name="employeeEmail"]' : '[name="employeeName"]',
          )
          ?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }
  cancelEdit(form: NgForm) {
    this.editing.set(null);
    this.employee = { name: '', jobTitle: '', performsServices: true, email: '', role: 'Provider' };
    form.resetForm({
      employeeName: '',
      employeeJob: '',
      employeeEmail: '',
      employeeRole: 'Provider',
      employeePerforms: true,
    });
  }
  resend(id: string) {
    if (this.saving()) return;
    this.savingAction.set(id);
    this.saving.set(true);
    this.api
      .notify(this.tenant.id(), id)
      .pipe(
        finalize(() => {
          this.saving.set(false);
          this.savingAction.set('');
        }),
      )
      .subscribe({
        next: (result) =>
          result.notificationSent
            ? this.feedback.done('Notificação enviada.')
            : this.feedback.fail(
                'Não foi possível enviar a notificação. O convite continua disponível na aplicação.',
              ),
        error: () => {},
      });
  }
  link(member: Staff) {
    this.form = {
      email: '',
      role: 'Provider',
      jobTitle: member.jobTitle,
      membershipId: member.id,
      performsServices: !!member.performsServices,
    };
  }
  configureServices(member: Staff) {
    this.servicesRequest?.unsubscribe();
    this.servicesFailed.set(false);
    if (this.editingServices()?.id !== member.id) this.selectedServices.set([]);
    this.editingServices.set(member);
    afterNextRender(
      () => {
        this.servicePanel()?.nativeElement.scrollIntoView?.({
          block: 'start',
          behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
            ? 'instant'
            : 'smooth',
        });
      },
      { injector: this.injector },
    );
    this.services.set([]);
    this.servicesLoading.set(true);
    this.servicesRequest = forkJoin({
      services: this.catalog.list(this.tenant.id(), true),
      selected: this.api.services(this.tenant.id(), member.id),
    }).subscribe({
      next: (result) => {
        this.services.set(result.services);
        this.selectedServices.set(result.selected);
        this.servicesLoading.set(false);
      },
      error: () => {
        this.servicesFailed.set(true);
        this.servicesLoading.set(false);
      },
    });
  }
  toggleAll(checked: boolean) {
    const eligible = new Set(this.eligible());
    this.selectedServices.update((ids) =>
      checked ? [...new Set([...ids, ...eligible])] : ids.filter((id) => !eligible.has(id)),
    );
  }
  toggleService(id: string, checked: boolean) {
    if (!this.eligible().includes(id)) return;
    this.selectedServices.update((ids) =>
      checked ? [...new Set([...ids, id])] : ids.filter((x) => x !== id),
    );
  }
  saveServices() {
    const member = this.editingServices();
    if (!member || this.servicesFailed() || this.saving() || this.servicesLoading()) return;
    this.savingAction.set('services');
    this.saving.set(true);
    this.api
      .setServices(this.tenant.id(), member.id, this.selectedServices())
      .pipe(
        finalize(() => {
          this.saving.set(false);
          this.savingAction.set('');
        }),
      )
      .subscribe({
        next: () => {
          this.editingServices.set(null);
          this.feedback.done('Serviços do profissional atualizados.');
        },
        error: () => {},
      });
  }
}
