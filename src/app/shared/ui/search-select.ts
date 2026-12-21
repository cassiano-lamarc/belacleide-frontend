import { Component, computed, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

export interface SelectOption {
  value: string | number;
  label: string;
}
@Component({
  selector: 'app-search-select',
  imports: [MatAutocompleteModule, MatFormFieldModule, MatInputModule],
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SearchSelect), multi: true },
  ],
  styles: [':host, mat-form-field { display: block; width: 100%; }'],
  template: `<mat-form-field appearance="outline" subscriptSizing="dynamic">
    <mat-label>{{ label() }}</mat-label>
    <input
      matInput
      [value]="text()"
      [disabled]="disabled() || locked()"
      [matAutocomplete]="auto"
      (input)="query($any($event.target).value)"
      (blur)="blur()"
      autocomplete="off"
    />
    <mat-autocomplete #auto="matAutocomplete" (optionSelected)="select($event.option.value)">
      @for (o of filtered(); track o.value) {
        <mat-option [value]="o.value">{{ o.label }}</mat-option>
      } @empty {
        <mat-option disabled>Nenhuma opção encontrada</mat-option>
      }
    </mat-autocomplete>
  </mat-form-field>`,
})
export class SearchSelect implements ControlValueAccessor {
  readonly options = input<SelectOption[]>([]);
  readonly label = input('Selecione');
  readonly disabled = signal(false);
  readonly locked = input(false, { alias: 'disabled' });
  readonly value = signal<string | number>('');
  readonly search = signal<string | null>(null);
  readonly text = computed(
    () => this.search() ?? this.options().find((o) => o.value === this.value())?.label ?? '',
  );
  readonly filtered = computed(() =>
    this.options().filter((o) =>
      o.label.toLocaleLowerCase('pt-BR').includes((this.search() ?? '').toLocaleLowerCase('pt-BR')),
    ),
  );
  private changed: (value: string | number) => void = () => {};
  private touched = () => {};
  writeValue(value: string | number) {
    this.value.set(value ?? '');
    this.search.set(null);
  }
  registerOnChange(fn: (value: string | number) => void) {
    this.changed = fn;
  }
  registerOnTouched(fn: () => void) {
    this.touched = fn;
  }
  setDisabledState(disabled: boolean) {
    this.disabled.set(disabled);
  }
  query(text: string) {
    this.search.set(text);
    this.value.set('');
    this.changed('');
  }
  select(value: string | number) {
    this.value.set(value);
    this.search.set(null);
    this.changed(value);
    this.touched();
  }
  blur() {
    this.touched();
  }
}
