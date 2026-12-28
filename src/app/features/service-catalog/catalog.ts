import { Skeleton, ButtonLoading } from '../../shared/ui/loading';
import { MATERIAL } from '../../shared/ui/material';
import { TimeSelect } from '../../shared/ui/time-select';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { concat, finalize, Subscription, tap } from 'rxjs';
import { FeedbackService } from '../../core/http/feedback.service';
import { Block, Service } from '../../core/models';
import { TenantService } from '../../core/tenant.service';
import { WorkspaceNav } from '../../shared/ui/workspace-nav';
import { localDate, minuteLabel } from '../../shared/time';
import { CatalogService } from './catalog.service';
@Component({
  selector: 'app-catalog',
  imports: [Skeleton, ButtonLoading, ...MATERIAL, TimeSelect, FormsModule, WorkspaceNav],
  templateUrl: './catalog.html',
  styleUrl: './catalog.scss',
})
export class Catalog {
  readonly durationOptions = Array.from({ length: 10 }, (_, i) => ({
    value: (i + 1) * 20,
    label: (i + 1) * 20 + ' minutos',
  }));
  get dayOptions() {
    return this.days.map((label, value) => ({ label, value }));
  }
  readonly tenant = inject(TenantService);
  private readonly api = inject(CatalogService);
  private readonly feedback = inject(FeedbackService);
  readonly services = signal<Service[]>([]);
  readonly drafts = signal<Record<string, Service>>({});
  readonly selected = signal<string[]>([]);
  private readonly savedSelection = signal<string[]>([]);
  readonly selectionReady = signal(false);
  private readonly selectionChanged = computed(() => {
    const before = this.savedSelection();
    const current = new Set(this.selected());
    return before.length !== current.size || before.some((id) => !current.has(id));
  });
  readonly pending = computed(() => Object.values(this.drafts()));
  readonly hasChanges = computed(() => this.pending().length > 0 || this.selectionChanged());
  readonly invalidDraft = computed(() =>
    this.pending().some(
      (s) =>
        !s.name.trim() ||
        !s.category.trim() ||
        !s.durationMinutes ||
        s.price === null ||
        (s.price ?? 0) < 0 ||
        (s.price ?? 0) > 999999.99,
    ),
  );
  readonly blocks = signal<Block[]>([]);
  readonly saving = signal(false);
  readonly savingAction = signal('');
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly categories = computed(() => [...new Set(this.services().map((s) => s.category))]);
  readonly minuteLabel = minuteLabel;
  readonly durations = Array.from({ length: 10 }, (_, i) => (i + 1) * 20);
  readonly days = [
    'Domingo',
    'Segunda-feira',
    'Terça-feira',
    'Quarta-feira',
    'Quinta-feira',
    'Sexta-feira',
    'Sábado',
  ];
  blockForm = { recurring: false, date: localDate(), day: 2, start: 14 * 60, end: 16 * 60 };
  serviceForm = { name: '', category: '', durationMinutes: 20, price: 0 };
  private requests = new Subscription();
  constructor() {
    effect((onCleanup) => {
      onCleanup(() => this.requests.unsubscribe());
      const id = this.tenant.id();
      const role = this.tenant.membership()?.role;
      const performs = this.tenant.performsServices();
      untracked(() => {
        this.services.set([]);
        this.drafts.set({});
        this.blocks.set([]);
        this.selected.set([]);
        this.savedSelection.set([]);
        this.selectionReady.set(false);
        this.serviceForm = { name: '', category: '', durationMinutes: 20, price: 0 };
        if (id && (role === 'Admin' || performs)) this.load();
      });
    });
  }
  load() {
    this.requests.unsubscribe();
    this.requests = new Subscription();
    const id = this.tenant.id();
    this.loading.set(true);
    this.failed.set(false);
    this.selectionReady.set(false);
    this.requests.add(
      this.api
        .list(id, this.tenant.admin())
        .pipe(finalize(() => this.loading.set(false)))
        .subscribe({ next: (rows) => this.services.set(rows), error: () => this.failed.set(true) }),
    );
    if (this.tenant.performsServices()) {
      this.requests.add(
        this.api.mine(id).subscribe({
          next: (ids) => {
            if (!this.selectionChanged()) this.selected.set(ids);
            this.savedSelection.set(ids);
            this.selectionReady.set(true);
          },
          error: () => this.failed.set(true),
        }),
      );
      this.loadBlocks();
    }
  }
  categorySuggestions() {
    const query = this.serviceForm.category.trim().toLocaleLowerCase('pt-BR');
    return this.categories().filter((name) => name.toLocaleLowerCase('pt-BR').includes(query));
  }
  private categoryName(value: string) {
    const clean = value.trim();
    return (
      this.categories().find(
        (name) => name.localeCompare(clean, 'pt-BR', { sensitivity: 'accent' }) === 0,
      ) ?? clean
    );
  }
  inCategory(category: string) {
    return this.services().filter((s) => s.category === category);
  }
  changeService(
    id: string,
    key: 'durationMinutes' | 'price' | 'active' | 'name' | 'category',
    value: number | boolean | string,
  ) {
    const service = this.services().find((s) => s.id === id);
    if (!service) return;
    const draft = { ...this.draft(service), [key]: value };
    this.drafts.update((rows) => {
      const next = { ...rows };
      if (
        draft.name === service.name &&
        draft.category === service.category &&
        draft.durationMinutes === service.durationMinutes &&
        draft.active === service.active &&
        draft.price === service.price
      )
        delete next[id];
      else next[id] = draft;
      return next;
    });
  }
  draft(service: Service) {
    return this.drafts()[service.id] ?? service;
  }
  toggle(id: string, enabled: boolean) {
    this.selected.update((ids) => (enabled ? [...ids, id] : ids.filter((x) => x !== id)));
  }
  saveAll() {
    if (this.saving() || !this.hasChanges() || this.invalidDraft()) return;
    const tenant = this.tenant.id();
    const updates = this.pending().map((draft) => {
      const updated = {
        ...draft,
        name: draft.name.trim(),
        category: this.categoryName(draft.category),
      };
      return this.api.update(tenant, updated).pipe(
        tap(() => {
          this.services.update((rows) =>
            rows.map((row) => (row.id === updated.id ? updated : row)),
          );
          this.drafts.update((rows) => {
            const next = { ...rows };
            delete next[updated.id];
            return next;
          });
        }),
      );
    });
    if (this.selectionChanged()) {
      if (!this.selectionReady()) return;
      const ids = [...this.selected()];
      updates.push(this.api.setMine(tenant, ids).pipe(tap(() => this.savedSelection.set(ids))));
    }
    this.savingAction.set('catalog');
    this.saving.set(true);
    this.requests.add(
      concat(...updates)
        .pipe(
          finalize(() => {
            this.saving.set(false);
            this.savingAction.set('');
          }),
        )
        .subscribe({
          complete: () => this.feedback.done('Alterações salvas.'),
          error: () =>
            this.feedback.warn('Há alterações pendentes. Confira os dados e salve novamente.'),
        }),
    );
  }
  createService() {
    if (this.saving()) return;
    const category = this.categoryName(this.serviceForm.category);
    if (!category || !this.serviceForm.name.trim()) return;
    this.savingAction.set('create');
    this.saving.set(true);
    this.api
      .create(this.tenant.id(), { ...this.serviceForm, category })
      .pipe(
        finalize(() => {
          this.saving.set(false);
          this.savingAction.set('');
        }),
      )
      .subscribe({
        next: () => {
          this.serviceForm = { name: '', category: '', durationMinutes: 20, price: 0 };
          this.feedback.done('Serviço próprio criado neste estabelecimento.');
          this.load();
        },
        error: () => {},
      });
  }
  seedCatalog() {
    if (this.saving()) return;
    this.savingAction.set('seed');
    this.saving.set(true);
    this.api
      .seed(this.tenant.id())
      .pipe(
        finalize(() => {
          this.saving.set(false);
          this.savingAction.set('');
        }),
      )
      .subscribe({
        next: () => {
          this.feedback.done('Catálogo ampliado sem substituir suas personalizações.');
          this.load();
        },
        error: () => {},
      });
  }
  loadBlocks() {
    this.requests.add(
      this.api
        .blocks(this.tenant.id())
        .subscribe({ next: (rows) => this.blocks.set(rows), error: () => {} }),
    );
  }
  addBlock() {
    if (this.saving()) return;
    this.savingAction.set('block');
    this.saving.set(true);
    const f = this.blockForm;
    this.api
      .block(this.tenant.id(), {
        date: f.recurring ? null : f.date,
        dayOfWeek: f.recurring ? Number(f.day) : null,
        startMinute: f.start,
        endMinute: f.end,
      })
      .pipe(
        finalize(() => {
          this.saving.set(false);
          this.savingAction.set('');
        }),
      )
      .subscribe({
        next: () => {
          this.feedback.done('Período bloqueado. Reservas confirmadas foram preservadas.');
          this.loadBlocks();
        },
        error: () => {},
      });
  }
  removeBlock(id: string) {
    this.api
      .removeBlock(this.tenant.id(), id)
      .subscribe({ next: () => this.loadBlocks(), error: () => {} });
  }
}
