import { Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-time-select',
  imports: [FormsModule],
  template: `
    <div class="time-select" role="group" [attr.aria-label]="label()">
      <select
        [attr.aria-label]="label() + ' — hora'"
        [disabled]="disabled()"
        [ngModel]="hour()"
        (ngModelChange)="setHour($event)"
      >
        @for (h of hours(); track h) {
          <option [ngValue]="h">{{ pad(h) }}</option>
        }
      </select>
      <span aria-hidden="true">:</span>
      <select
        [attr.aria-label]="label() + ' — minuto'"
        [disabled]="disabled() || hour() === 24"
        [ngModel]="minute()"
        (ngModelChange)="setMinute($event)"
      >
        @for (m of minutes; track m) {
          <option [ngValue]="m">{{ pad(m) }}</option>
        }
      </select>
    </div>
  `,
  styles: [
    `
      :host {
        display: inline-block;
        min-width: 0;
      }
      .time-select {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        min-height: 38px;
        background: white;
        border: 1px solid #d9d2df;
        border-radius: 8px;
        padding: 2px 4px;
        color: var(--ink);
      }
      select {
        appearance: auto;
        background: transparent;
        border: 0;
        color: inherit;
        font: inherit;
        font-variant-numeric: tabular-nums;
        font-weight: 600;
        padding: 6px 3px;
        min-width: 42px;
        cursor: pointer;
      }
      select:disabled {
        cursor: default;
        opacity: 0.65;
      }
      select:focus-visible {
        outline: 2px solid var(--plum);
        outline-offset: 1px;
        border-radius: 4px;
      }
      @media (max-width: 400px) {
        select {
          min-width: 36px;
          padding: 6px 1px;
        }
      }
    `,
  ],
})
export class TimeSelect {
  readonly value = input.required<number>();
  readonly label = input.required<string>();
  readonly disabled = input(false);
  readonly allowMidnight = input(false);
  readonly valueChange = output<number>();

  readonly hours = computed(() =>
    Array.from({ length: this.allowMidnight() ? 25 : 24 }, (_, i) => i),
  );
  readonly minutes = Array.from({ length: 60 }, (_, i) => i);
  readonly hour = computed(() => Math.floor(this.value() / 60));
  readonly minute = computed(() => this.value() % 60);
  pad(n: number) {
    return String(n).padStart(2, '0');
  }

  setHour(hour: number) {
    if (this.disabled() || !this.hours().includes(hour)) return;
    this.valueChange.emit(hour === 24 ? 1440 : hour * 60 + this.minute());
  }

  setMinute(minute: number) {
    if (this.disabled() || this.hour() === 24 || !this.minutes.includes(minute)) return;
    this.valueChange.emit(this.hour() * 60 + minute);
  }
}
