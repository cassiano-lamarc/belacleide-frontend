import { PhotoEditor } from '../../shared/ui/photos';
import { ButtonLoading } from '../../shared/ui/loading';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, switchMap } from 'rxjs';
import { Address } from '../../core/address.service';
import { AuthService } from '../../core/auth/auth.service';
import { FeedbackService } from '../../core/http/feedback.service';
import { Establishment } from '../../core/models';
import { CnpjValidator } from '../../shared/ui/cnpj-validator';
import { MATERIAL } from '../../shared/ui/material';
import { SearchSelect } from '../../shared/ui/search-select';
import { AddressField } from './address-field';
import { EstablishmentService } from './establishment.service';
import { typeOptions } from './types';

@Component({
  selector: 'app-edit-establishment',
  imports: [
    PhotoEditor,
    ButtonLoading,
    ...MATERIAL,
    FormsModule,
    RouterLink,
    CnpjValidator,
    AddressField,
    SearchSelect,
  ],
  styleUrl: './establishment.scss',
  templateUrl: './edit-establishment.html',
})
export class EditEstablishment {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(EstablishmentService);
  private auth = inject(AuthService);
  private feedback = inject(FeedbackService);
  readonly back =
    this.route.snapshot.queryParamMap.get('origem') === 'painel'
      ? '/estabelecimento'
      : '/area-estabelecimento';
  readonly data = signal<Establishment | null>(null);
  readonly saving = signal(false);
  readonly failed = signal(false);
  readonly location = signal<Address | null | undefined>(undefined);
  options = typeOptions;
  constructor() {
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          this.data.set(null);
          this.location.set(undefined);
          return this.api.get(params.get('id')!);
        }),
        takeUntilDestroyed(),
      )
      .subscribe({
        next: ({ establishment: e }) => {
          this.options = typeOptions.some((o) => o.value === e.type)
            ? typeOptions
            : [...typeOptions, { label: e.type, value: e.type }];
          this.data.set(e);
        },
        error: () => this.failed.set(true),
      });
  }
  save() {
    const e = this.data(),
      location = this.location();
    if (!e || this.saving() || location === null) return;
    this.saving.set(true);
    this.api
      .update(e.id, {
        name: e.name.trim(),
        cnpj: e.cnpj?.trim() || null,
        type: e.type,
        timeZone: e.timeZone,
        address: location?.address ?? e.address,
        city: location?.city ?? e.city ?? '',
        neighborhood: location?.neighborhood ?? e.neighborhood ?? '',
        location,
      })
      .pipe(
        switchMap(() => this.auth.refresh()),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: () => {
          this.feedback.done('Dados do estabelecimento atualizados.');
          void this.router.navigateByUrl(this.back);
        },
        error: () => {},
      });
  }
}
