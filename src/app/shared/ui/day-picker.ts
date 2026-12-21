import { Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { provideNativeDateAdapter, MAT_DATE_LOCALE } from '@angular/material/core';
import { MATERIAL } from './material';
@Component({
  selector: 'app-day-picker',
  imports: [...MATERIAL, FormsModule, MatDatepickerModule],
  providers: [provideNativeDateAdapter(), { provide: MAT_DATE_LOCALE, useValue: 'pt-BR' }],
  templateUrl: './day-picker.html',
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }
      .date-navigation {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
      }
      mat-form-field {
        width: 190px;
        max-width: 100%;
        min-width: 0;
      }
      @media (max-width: 600px) {
        mat-form-field {
          order: -1;
          flex: 1 0 100%;
        }
      }
    `,
  ],
})
export class DayPicker {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly min = input('');
  readonly changed = output<string>();
  readonly today = output<void>();
  readonly selectedDate = computed(() =>
    this.value() ? new Date(this.value() + 'T12:00:00') : null,
  );
  readonly minimum = computed(() => (this.min() ? new Date(this.min() + 'T00:00:00') : null));
  setDate(d: Date | null) {
    if (!d || isNaN(d.getTime()) || (this.minimum() && d < this.minimum()!)) return;
    this.changed.emit(
      [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, '0'),
        String(d.getDate()).padStart(2, '0'),
      ].join('-'),
    );
  }
  moveDay(delta: number) {
    const current = this.selectedDate();
    if (!current) return;
    const d = new Date(current);
    d.setDate(d.getDate() + delta);
    this.setDate(d);
  }
}
