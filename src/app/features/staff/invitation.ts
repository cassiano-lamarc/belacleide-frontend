import { ButtonLoading } from '../../shared/ui/loading';
import { MATERIAL } from '../../shared/ui/material';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { StaffService } from './staff.service';
@Component({
  selector: 'app-invitation',
  imports: [ButtonLoading, ...MATERIAL, RouterLink],
  templateUrl: './invitation.html',
  styleUrl: './invitation.scss',
})
export class InvitationPage {
  readonly auth = inject(AuthService);
  private readonly api = inject(StaffService);
  readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';
  readonly returnUrl = '/convite?token=' + encodeURIComponent(this.token);
  readonly saving = signal(false);
  readonly accepted = signal(false);
  accept() {
    if (this.saving()) return;
    this.saving.set(true);
    this.api
      .accept(this.token)
      .pipe(
        switchMap(() => this.auth.refresh()),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({ next: () => this.accepted.set(true), error: () => {} });
  }
}
