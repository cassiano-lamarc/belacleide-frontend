import { Component, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, switchMap, timer, map } from 'rxjs';
import { Address, AddressService } from '../../core/address.service';
import { MATERIAL } from '../../shared/ui/material';

@Component({
  selector: 'app-address-field',
  imports: [...MATERIAL],
  styles: [
    `
      :host {
        display: grid;
        gap: 8px;
        min-width: 0;
      }
      mat-form-field {
        text-align: left;
        min-width: 0;
      }
      button {
        justify-self: center;
      }
      small {
        color: var(--muted);
      }
    `,
  ],
  template: `
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>Endereço do estabelecimento</mat-label>
      <input
        #field
        matInput
        required
        autocomplete="off"
        placeholder="Rua, número, bairro e cidade"
        [value]="text()"
        (input)="change(field.value)"
        [matAutocomplete]="auto"
        aria-describedby="address-status"
      />
      <mat-autocomplete
        #auto="matAutocomplete"
        [displayWith]="display"
        (optionSelected)="select($event.option.value)"
      >
        @for (item of results(); track $index) {
          <mat-option [value]="item">{{ item.address }}</mat-option>
        }
      </mat-autocomplete>
    </mat-form-field>
    <small id="address-status" role="status">{{ status() }}</small>
    <button type="button" matButton (click)="locate()" [disabled]="locating()">
      <mat-icon svgIcon="my_location" />Minha localização
    </button>
    <small
      >©
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener"
        >OpenStreetMap contributors</a
      >
      · Photon</small
    >
  `,
})
export class AddressField {
  private api = inject(AddressService);
  private requests = new Subject<string | null>();
  readonly selected = output<Address | null>();
  readonly text = signal('');
  readonly status = signal('Digite pelo menos 3 caracteres e selecione um endereço.');
  readonly results = signal<Address[]>([]);
  readonly locating = signal(false);
  readonly display = (item: Address | null) => item?.address ?? '';
  readonly initial = input('');
  ngOnInit() {
    if (this.initial()) {
      this.text.set(this.initial());
      this.status.set('Para mudar o endereço, selecione uma nova sugestão.');
    }
  }
  constructor() {
    this.requests
      .pipe(
        switchMap((query) => {
          this.results.set([]);
          this.locating.set(query === null);
          if (query !== null && query.length < 3) {
            this.status.set('Digite pelo menos 3 caracteres e selecione um endereço.');
            return EMPTY;
          }
          this.status.set(query === null ? 'Obtendo localização…' : 'Buscando endereços…');
          const request =
            query === null
              ? this.api.current()
              : timer(400).pipe(switchMap(() => this.api.search(query)));
          return request.pipe(
            map((items) => ({ items, query })),
            catchError((error) => {
              this.locating.set(false);
              this.status.set(
                (typeof error === 'string' ? error : 'Não foi possível consultar o endereço.') +
                  ' Pesquise pelo endereço ou tente novamente.',
              );
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe(({ items, query }) => {
        this.locating.set(false);
        if (!items.length) {
          this.status.set('Nenhum endereço encontrado. Tente outra pesquisa.');
          return;
        }
        if (query === null) {
          this.select(items[0]);
          return;
        }
        this.results.set(items);
        this.status.set('Selecione um endereço da lista.');
      });
  }
  change(value: string) {
    this.selected.emit(null);
    this.text.set(value);
    this.requests.next(value.trim());
  }
  locate() {
    this.selected.emit(null);
    this.requests.next(null);
  }
  select(item: Address) {
    this.requests.next('');
    this.text.set(item.address);
    this.selected.emit(item);
    this.status.set('Confira o endereço antes de cadastrar.');
  }
}
