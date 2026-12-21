import { inject, Injectable } from '@angular/core';
import { ApiService } from '../../core/http/api.service';
import { Invitation, Role, Staff } from '../../core/models';
@Injectable({ providedIn: 'root' })
export class StaffService {
  private readonly api = inject(ApiService);
  list(tenant: string) {
    return this.api.get<Staff[]>('/establishments/' + tenant + '/staff');
  }
  invitations(tenant: string) {
    return this.api.get<Invitation[]>('/invitations/establishments/' + tenant);
  }
  invite(
    tenant: string,
    input: {
      email: string;
      role: Role;
      jobTitle: string;
      membershipId?: string | null;
      performsServices?: boolean;
    },
  ) {
    return this.api.post('/invitations/establishments/' + tenant, input);
  }
  revoke(tenant: string, id: string) {
    return this.api.delete('/invitations/establishments/' + tenant + '/' + id);
  }
  accept(token: string) {
    return this.api.post('/invitations/accept', { token });
  }
  create(
    tenant: string,
    input: {
      name: string;
      jobTitle: string;
      performsServices: boolean;
      email?: string;
      role?: Role;
    },
  ) {
    return this.api.post('/establishments/' + tenant + '/staff', input);
  }
  update(tenant: string, member: Staff) {
    return this.api.put('/establishments/' + tenant + '/staff/' + member.id, member);
  }
  myself(tenant: string) {
    return this.api.post('/establishments/' + tenant + '/staff/me', {});
  }
  services(tenant: string, member: string) {
    return this.api.get<string[]>(
      '/establishments/' + tenant + '/professionals/' + member + '/services',
    );
  }
  setServices(tenant: string, member: string, ids: string[]) {
    return this.api.put(
      '/establishments/' + tenant + '/professionals/' + member + '/services',
      ids,
    );
  }
}
