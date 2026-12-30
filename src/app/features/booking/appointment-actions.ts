import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';

import { finalize, of } from 'rxjs';
import { ApiService } from '../../core/http/api.service';
import { Appointment, Establishment } from '../../core/models';
import { MATERIAL } from '../../shared/ui/material';
import { DiscoveryMap } from './discovery-map';
import { destination, events, guestCalendar } from './appointment-links';

@Component({
  selector: 'app-appointment-actions',
  imports: [...MATERIAL, MatMenuModule, DiscoveryMap],
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
        overflow-wrap: anywhere;
        margin-block: 0.75rem;
      }
      .links {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.25rem;
      }
      a,
      button {
        max-width: 100%;
        white-space: normal;
        height: auto;
        min-height: 44px;
      }
    `,
  ],
  template: `
    @if (place(); as e) {
      <p>{{ e.address || 'Endereço não informado' }}</p>
      @if (links(); as l) {
        <div class="links">
          @if (l.point) {
            <button
              matButton
              type="button"
              [attr.aria-expanded]="expanded()"
              (click)="expanded.set(!expanded())"
            >
              <mat-icon svgIcon="map" />{{ expanded() ? 'Ocultar mapa' : 'Ver no mapa' }}
            </button>
          }
          <a matButton [href]="l.map" target="_blank" rel="noopener noreferrer"
            >Abrir no Google Maps</a
          >
        </div>
        @if (expanded() && l.point) {
          <app-discovery-map [items]="[e]" (choose)="openMap(l.map)" />
        }
      }
    }
    @if (calendar(); as c) {
      <button type="button" matButton [matMenuTriggerFor]="menu" [disabled]="busy()">
        <mat-icon svgIcon="calendar_add_on" />{{ busy() ? 'Baixando…' : 'Adicionar ao calendário' }}
      </button>
      <mat-menu #menu="matMenu">
        <button mat-menu-item type="button" (click)="download()">Apple Calendar (.ics)</button>
        <a mat-menu-item [href]="c.google" target="_blank" rel="noopener noreferrer"
          >Google Calendar</a
        >
        <a mat-menu-item [href]="c.outlook" target="_blank" rel="noopener noreferrer">Outlook</a>
        <button mat-menu-item type="button" (click)="download()">Baixar arquivo .ics</button>
      </mat-menu>
      @if (message()) {
        <p role="status">{{ message() }}</p>
      }
      @if (links(); as l) {
        <h4>Como chegar</h4>
        <div class="links">
          <a matButton [href]="l.route" target="_blank" rel="noopener noreferrer">Google Maps</a>
          <a matButton [href]="l.waze" target="_blank" rel="noopener noreferrer">Waze</a>
          @if (l.uber) {
            <a matButton [href]="l.uber" target="_blank" rel="noopener noreferrer">Uber</a>
          } @else {
            <small>Localização precisa indisponível.</small>
          }
          <a matButton href="https://m.uber.com/" target="_blank" rel="noopener noreferrer"
            >Uber · inserir destino manualmente</a
          >
        </div>
      }
    }
  `,
})
export class AppointmentActions {
  readonly guest = input(false);
  readonly history = input(false);
  readonly appointment = input<Appointment>();
  readonly establishment = input<Establishment>();
  readonly expanded = signal(false);
  readonly busy = signal(false);
  readonly message = signal('');
  private readonly api = inject(ApiService);
  private readonly now = signal(Date.now());
  readonly place = computed(() => {
    const a = this.appointment();
    return (
      this.establishment() ??
      (a && {
        id: a.establishmentId,
        name: a.establishmentName,
        address: a.address ?? '',
        latitude: a.latitude,
        longitude: a.longitude,
        type: '',
        timeZone: a.timeZone,
      })
    );
  });
  readonly links = computed(() => {
    const e = this.place();
    return e && destination(e);
  });
  readonly calendar = computed(() => {
    const a = this.appointment();
    return !this.history() && a && events(a, this.place()?.address ?? '', this.now());
  });
  constructor() {
    effect((onCleanup) => {
      const a = this.appointment();
      if (!a || a.status !== 'Confirmed') return;
      const remaining = Date.parse(a.startsAt) - this.now();
      if (!(remaining > 0)) return;
      const timeout = setTimeout(() => this.now.set(Date.now()), Math.min(remaining, 2147483647));
      onCleanup(() => clearTimeout(timeout));
    });
  }
  openMap(url: string) {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
  download() {
    const a = this.appointment();
    if (!a || !this.calendar() || this.busy()) return;
    this.busy.set(true);
    this.message.set('');
    const file = this.guest()
      ? of(
          new Blob([guestCalendar(a, this.place()?.address ?? '')], {
            type: 'text/calendar;charset=utf-8',
          }),
        )
      : this.api.calendar(a.id);
    file.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: (blob) => {
        const anchor = document.createElement('a');
        const url = URL.createObjectURL(blob);
        anchor.href = url;
        if (/iPhone|iPad|iPod/.test(navigator.userAgent)) {
          anchor.target = '_blank';
          anchor.rel = 'noopener noreferrer';
        } else anchor.download = 'agendamento.ics';
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        this.message.set(
          'Se o calendário não abrir, importe agendamento.ics da pasta de downloads. Confira o horário e o lembrete antes de salvar.',
        );
      },
      error: () =>
        this.message.set(
          'Não foi possível baixar. Confira se a reserva continua confirmada e tente novamente.',
        ),
    });
  }
}
