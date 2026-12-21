import type { Address } from '../../core/address.service';
import { inject, Injectable } from '@angular/core';
import { ApiService } from '../../core/http/api.service';
import { Establishment, OpeningPeriod } from '../../core/models';
@Injectable({ providedIn: 'root' })
export class EstablishmentService {
  private readonly api = inject(ApiService);
  get(id: string) {
    return this.api.get<{ establishment: Establishment; periods: OpeningPeriod[] }>(
      '/establishments/' + id,
    );
  }
  create(
    input: Address & {
      name: string;
      cnpj: string;
      type: string;
      timeZone: string;
      jobTitle: string;
    },
  ) {
    return this.api.post<Establishment>('/establishments', input);
  }
  opening(id: string, periods: OpeningPeriod[]) {
    return this.api.put('/establishments/' + id + '/opening', periods);
  }
  update(id: string, input: Omit<Establishment, 'id'> & { location?: Address }) {
    return this.api.put<Establishment>('/establishments/' + id, input);
  }
}
