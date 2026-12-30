import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/http/api.service';

interface Preferences {
  minutes: number;
  confirmation: boolean;
  reminder: boolean;
  cancellation: boolean;
  reschedule: boolean;
}
@Component({
  selector: 'app-reminders',
  imports: [FormsModule],
  styles: [
    'summary,label{display:flex;align-items:center;gap:8px;min-height:44px}summary{cursor:pointer}input[type=number]{width:96px;min-height:44px}',
  ],
  template: ` <details (toggle)="load(panel.open)" #panel>
    <summary>Notificações</summary>
    <p>WhatsApp desativado. As preferências serão salvas sem enviar mensagens.</p>
    @if (settings(); as p) {
      <label
        >Minutos antes<input type="number" min="5" max="10080" [(ngModel)]="p.minutes"
      /></label>
      <label><input type="checkbox" [(ngModel)]="p.confirmation" /> Confirmação</label>
      <label><input type="checkbox" [(ngModel)]="p.reminder" /> Lembrete</label>
      <label><input type="checkbox" [(ngModel)]="p.cancellation" /> Cancelamento</label>
      <label><input type="checkbox" [(ngModel)]="p.reschedule" /> Reagendamento</label>
      <button class="button" [disabled]="busy()" (click)="save(p)">Salvar preferências</button>
    }
    <span role="status">{{ message() }}</span>
  </details>`,
})
export class Reminders {
  readonly tenant = input.required<string>();
  readonly settings = signal<Preferences | null>(null);
  readonly message = signal('');
  readonly busy = signal(false);
  private api = inject(ApiService);
  private path() {
    return '/establishments/' + this.tenant() + '/reminders';
  }
  load(open: boolean) {
    if (!open || this.settings() || this.busy()) return;
    this.busy.set(true);
    this.message.set('Carregando…');
    this.api.get<Preferences>(this.path()).subscribe({
      next: (p) => {
        this.settings.set(p);
        this.busy.set(false);
        this.message.set('');
      },
      error: () => this.fail(),
    });
  }
  save(p: Preferences) {
    this.busy.set(true);
    this.api.put<Preferences>(this.path(), p).subscribe({
      next: () => {
        this.message.set('Preferências salvas.');
        this.busy.set(false);
      },
      error: () => this.fail(),
    });
  }
  private fail() {
    this.busy.set(false);
    this.message.set('Não foi possível concluir. Tente novamente.');
  }
}
