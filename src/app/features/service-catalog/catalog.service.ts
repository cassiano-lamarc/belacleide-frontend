import { inject, Injectable } from '@angular/core';
import { ApiService } from '../../core/http/api.service';
import { Block, Service } from '../../core/models';
@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly api = inject(ApiService);
  list(id: string, admin: boolean) {
    return this.api.get<Service[]>('/establishments/' + id + '/services?includeInactive=' + admin);
  }
  update(id: string, s: Service) {
    return this.api.put('/establishments/' + id + '/services/' + s.id, {
      durationMinutes: s.durationMinutes,
      active: s.active,
      name: s.name,
      category: s.category,
      price: s.price ?? 0,
    });
  }
  mine(id: string) {
    return this.api.get<string[]>('/establishments/' + id + '/professionals/me/services');
  }
  create(id: string, input: { name: string; category: string; durationMinutes: number }) {
    return this.api.post<Service>('/establishments/' + id + '/services', input);
  }
  seed(id: string) {
    return this.api.post('/establishments/' + id + '/services/catalog', {});
  }
  setMine(id: string, ids: string[]) {
    return this.api.put('/establishments/' + id + '/professionals/me/services', ids);
  }
  blocks(id: string) {
    return this.api.get<Block[]>('/establishments/' + id + '/availability/blocks');
  }
  block(id: string, input: Omit<Block, 'id'>) {
    return this.api.post('/establishments/' + id + '/availability/blocks', input);
  }
  removeBlock(id: string, blockId: string) {
    return this.api.delete('/establishments/' + id + '/availability/blocks/' + blockId);
  }
}
