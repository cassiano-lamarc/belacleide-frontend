import { Skeleton, ButtonLoading } from '../../shared/ui/loading';
import { MATERIAL } from '../../shared/ui/material';
import { SearchSelect } from '../../shared/ui/search-select';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, Subscription } from 'rxjs';
import { FeedbackService } from '../../core/http/feedback.service';
import { Block, Service } from '../../core/models';
import { TenantService } from '../../core/tenant.service';
import { WorkspaceNav } from '../../shared/ui/workspace-nav';
import { localDate, minuteLabel, toMinute } from '../../shared/time';
import { CatalogService } from './catalog.service';
@Component({
  selector: 'app-catalog',
  imports: [Skeleton, ButtonLoading, ...MATERIAL, SearchSelect, FormsModule, WorkspaceNav],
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
  blockForm = { recurring: false, date: localDate(), day: 2, start: '14:00', end: '16:00' };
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
    this.requests.add(
      this.api
        .list(id, this.tenant.admin())
        .pipe(finalize(() => this.loading.set(false)))
        .subscribe({ next: (rows) => this.services.set(rows), error: () => this.failed.set(true) }),
    );
    if (this.tenant.performsServices()) {
      this.requests.add(
        this.api.mine(id).subscribe({ next: (ids) => this.selected.set(ids), error: () => {} }),
      );
      this.loadBlocks();
    }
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
    if (service)
      this.drafts.update((rows) => ({ ...rows, [id]: { ...this.draft(service), [key]: value } }));
  }
  draft(service: Service) {
    return this.drafts()[service.id] ?? service;
  }
  toggle(id: string, enabled: boolean) {
    this.selected.update((ids) => (enabled ? [...ids, id] : ids.filter((x) => x !== id)));
  }
  save(s: Service) {
    if (this.saving()) return;
    this.savingAction.set(s.id);
    this.saving.set(true);
    const updated = { ...this.draft(s) };
    this.api
      .update(this.tenant.id(), updated)
      .pipe(
        finalize(() => {
          this.saving.set(false);
          this.savingAction.set('');
        }),
      )
      .subscribe({
        next: () => {
          this.services.update((rows) => rows.map((row) => (row.id === s.id ? updated : row)));
          this.drafts.update((rows) => {
            const next = { ...rows };
            delete next[s.id];
            return next;
          });
          this.feedback.done(
            'Serviço atualizado. A nova duração será aplicada às próximas reservas.',
          );
        },
        error: () => {},
      });
  }
  saveMine() {
    if (this.saving()) return;
    this.savingAction.set('mine');
    this.saving.set(true);
    this.api
      .setMine(this.tenant.id(), this.selected())
      .pipe(
        finalize(() => {
          this.saving.set(false);
          this.savingAction.set('');
        }),
      )
      .subscribe({
        next: () => this.feedback.done('Seus serviços foram atualizados.'),
        error: () => {},
      });
  }
  createService() {
    if (this.saving()) return;
    this.savingAction.set('create');
    this.saving.set(true);
    this.api
      .create(this.tenant.id(), this.serviceForm)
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
        startMinute: toMinute(f.start),
        endMinute: toMinute(f.end),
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
