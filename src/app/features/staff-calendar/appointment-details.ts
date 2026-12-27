import { Avatar } from '../../shared/ui/photos';
import { CurrencyPipe } from '@angular/common';
import { Component, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  MAT_DIALOG_DATA,
  MatDialogRef,
  MatDialog,
  MatDialogModule,
} from '@angular/material/dialog';
import { MATERIAL } from '../../shared/ui/material';
import { ZonedDatePipe } from '../../shared/zoned-date.pipe';
import { AppointmentDetails, CalendarService } from './calendar.service';

export function contactNumber(phone: string): string | null {
  const compact = phone.trim().replace(/[\s().-]/g, '');
  if (/^\+[1-9]\d{6,14}$/.test(compact)) {
    if (compact.startsWith('+55') && !/^\+55[1-9]\d{9,10}$/.test(compact)) return null;
    return compact.slice(1);
  }
  return /^[1-9]\d{9,10}$/.test(compact) ? '55' + compact : null;
}

@Component({
  selector: 'app-appointment-details',
  imports: [Avatar, ...MATERIAL, MatDialogModule, CurrencyPipe, ZonedDatePipe],
  templateUrl: './appointment-details.html',
  styles: [
    `
      header {
        display: flex;
        gap: 8px;
        align-items: center;
        justify-content: space-between;
        padding-right: 16px;
      }
      h2 {
        margin: 0;
        overflow-wrap: anywhere;
      }
      dl {
        display: grid;
        grid-template-columns: minmax(110px, 35%) minmax(0, 1fr);
        gap: 14px;
        margin: 8px 0;
      }
      dt {
        color: var(--muted);
      }
      .contact,
      .actions {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
      }
      .contact span {
        min-width: 0;
      }
      dd {
        margin: 0;
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      @media (max-width: 480px) {
        dl {
          grid-template-columns: minmax(0, 1fr);
          gap: 8px;
        }
        dd {
          margin-bottom: 8px;
        }
      }
    `,
  ],
})
export class AppointmentDetailsDialog {
  readonly tenant = inject(MAT_DIALOG_DATA).tenant;
  private ref = inject(MatDialogRef);
  private api = inject(CalendarService);
  cancelling = signal(false);
  reason = signal('');
  saving = signal(false);
  error = signal('');
  ended(end: string) {
    return Date.parse(end) <= Date.now();
  }
  submit(complete = false) {
    const row = this.details(),
      reason = this.reason().trim();
    if (!row || this.saving() || (!complete && (!reason || reason.length > 500))) return;
    this.ref.disableClose = true;
    this.saving.set(true);
    (complete
      ? this.api.complete(row.id, this.tenant)
      : this.api.cancel(row.id, reason, this.tenant)
    ).subscribe({
      next: () => this.ref.close(true),
      error: () => {
        this.ref.disableClose = false;
        this.saving.set(false);
        this.error.set('Não foi possível atualizar. Confira a situação da reserva.');
      },
    });
  }
  readonly destination = contactNumber;
  readonly details = signal<AppointmentDetails | null>(null);
  readonly failed = signal(false);
  constructor() {
    const { tenant, id } = inject<{ tenant: string; id: string }>(MAT_DIALOG_DATA);
    inject(CalendarService)
      .details(tenant, id)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (row) => this.details.set(row),
        error: () => this.failed.set(true),
      });
  }
}

@Component({
  selector: 'app-details-action',
  imports: [...MATERIAL],
  template: `<button
    type="button"
    matIconButton
    aria-label="Ver mais detalhes"
    matTooltip="Ver mais detalhes"
    (click)="open()"
  >
    <mat-icon svgIcon="info" />
  </button>`,
  styles: [':host{display:inline-flex;flex:none;}'],
})
export class DetailsAction {
  readonly tenant = input.required<string>();
  readonly changed = output<void>();
  readonly appointmentId = input.required<string>();
  private readonly dialog = inject(MatDialog);
  open() {
    this.dialog
      .open(AppointmentDetailsDialog, {
        data: { tenant: this.tenant(), id: this.appointmentId() },
        width: '520px',
        maxWidth: '100vw',
        maxHeight: '100dvh',
        ariaLabel: 'Detalhes do agendamento',
        restoreFocus: true,
      })
      .afterClosed()
      .subscribe((changed) => {
        if (changed) this.changed.emit();
      });
  }
}
