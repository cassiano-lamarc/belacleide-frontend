import { computed, inject, Injectable, signal } from '@angular/core';
import { AuthService } from './auth/auth.service';
@Injectable({ providedIn: 'root' })
export class TenantService {
  readonly auth = inject(AuthService);
  readonly selectedId = signal(sessionStorage.getItem('bc-tenant') ?? '');
  readonly membership = computed(() => {
    const list = this.auth.identity()?.memberships ?? [];
    return list.find((m) => m.establishmentId === this.selectedId()) ?? list[0] ?? null;
  });
  readonly id = computed(() => this.membership()?.establishmentId ?? '');
  readonly admin = computed(() => this.membership()?.role === 'Admin');
  readonly provider = computed(() => this.membership()?.role === 'Provider');
  readonly performsServices = computed(() => this.membership()?.performsServices === true);
  select(id: string) {
    this.selectedId.set(id);
    sessionStorage.setItem('bc-tenant', id);
  }
}
