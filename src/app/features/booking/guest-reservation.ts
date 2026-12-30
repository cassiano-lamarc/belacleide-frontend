import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/http/api.service';
import { Appointment } from '../../core/models';

@Component({
  imports: [FormsModule, DatePipe],
  template: ` <section class="page">
    <h1>Minha reserva</h1>
    @if (item(); as a) {
      <p>
        {{ a.startsAt | date: 'dd/MM/yyyy HH:mm' : '-0300' }} · horário de Brasília ·
        {{ a.durationMinutes }} min
      </p>
      @if (a.status === 'Confirmed') {
        <label>Novo horário de Brasília<input type="datetime-local" [(ngModel)]="date" /></label>
        <button class="button" [disabled]="busy() || !date" (click)="send(true)">Reagendar</button>
        <label>Motivo do cancelamento<input [(ngModel)]="reason" maxlength="500" /></label>
        <button
          class="button button-outline"
          [disabled]="busy() || !reason.trim()"
          (click)="cancel()"
        >
          Cancelar reserva
        </button>
      } @else {
        <p>Reserva encerrada.</p>
      }
    }
    <p role="status">{{ busy() ? 'Aguarde…' : message() }}</p>
  </section>`,
})
export class GuestReservation {
  private api = inject(ApiService);
  private secret = location.hash.slice(1);
  readonly busy = signal(false);
  readonly message = signal('');
  readonly item = signal<Appointment | null>(null);
  date = '';
  reason = '';
  ngOnInit() {
    this.send();
  }
  cancel() {
    if (confirm('Cancelar esta reserva?')) this.send(false, this.reason);
  }
  send(move = false, reason?: string) {
    if (this.busy()) return;
    this.busy.set(true);
    this.api
      .post<Appointment>('/public/booking/access', {
        secret: this.secret,
        reason,
        newStart: move ? new Date(this.date + ':00-03:00').toISOString() : undefined,
      })
      .subscribe({
        next: (a) => {
          this.item.set(a);
          this.busy.set(false);
          this.message.set(move ? 'Reserva atualizada.' : '');
        },
        error: (e) => {
          this.busy.set(false);
          this.message.set(
            e.status === 404
              ? 'Link indisponível. Contate o estabelecimento.'
              : 'Não foi possível concluir. Confira o horário e tente novamente.',
          );
        },
      });
  }
}
