import { Component, inject, signal } from '@angular/core';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { environment } from '../environments/environment';
import { Login } from './features/auth/login';

interface Summary {
  guests: number;
  establishments: number;
  users: number;
  customers: number;
  bookings: { status: string; total: number }[];
}

@Component({
  imports: [Login, RouterLink],
  styles: [
    `
      :host {
        display: block;
        background: #f6f7fa;
        min-height: 100dvh;
        color: #202738;
      }
      section {
        display: grid;
        grid-template-columns: minmax(180px, 20%) 1fr;
      }
      aside button {
        display: block;
        background: transparent;
        color: white;
        border: none;
        text-align: left;
        width: 100%;
        cursor: pointer;
      }
      aside button:hover,
      aside button:focus-visible {
        background: #365274;
      }
      td {
        overflow-wrap: anywhere;
      }
      article {
        min-width: 0;
      }
      aside {
        padding: 24px;
        background: #192339;
        color: white;
      }
      article {
        padding: clamp(16px, 4vw, 48px);
      }
      table {
        width: 100%;
        text-align: left;
        background: white;
        border-collapse: collapse;
      }
      th,
      td {
        padding: 12px;
        border-bottom: 1px solid #dee2ea;
      }
      button,
      select,
      a {
        min-height: 44px;
        padding: 8px;
        display: inline-block;
      }
      @media (max-width: 600px) {
        section {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
  template: `
    @if (error()) {
      <p role="alert">{{ error() }}</p>
    }
    @if (busy()) {
      <p role="status">Consultando…</p>
    }
    @if (terms(); as doc) {
      <article>
        <a [href]="doc.document" target="_blank" rel="noopener noreferrer"
          >Termos de Uso · {{ doc.version }}</a
        >
        <label><input type="checkbox" #check (change)="(0)" /> Li e aceito os Termos de Uso</label>
        <button [disabled]="!check.checked || busy()" (click)="accept(doc.version)">
          Continuar
        </button>
        <button (click)="clear()">Sair</button>
      </article>
    } @else if (summary(); as data) {
      <section>
        <aside>
          Administração
          <button (click)="section.set('')">Visão geral</button>
          @for (tab of tabs; track tab.id) {
            <button [disabled]="busy()" (click)="list(tab.id, 1, '')">{{ tab.label }}</button>
          }
          <button (click)="clear()">Sair</button>
        </aside>
        <article>
          @if (section()) {
            @for (tab of tabs; track tab.id) {
              @if (tab.id === section()) {
                <h1>{{ tab.label }}</h1>
              }
            }
            @if (['clients', 'users', 'establishments'].includes(section())) {
              <input
                type="search"
                #search
                placeholder="Buscar por nome"
                aria-label="Buscar por nome"
                [value]="query"
                (keyup.enter)="list(section(), 1, search.value)"
              />
              <button (click)="list(section(), 1, search.value)">Buscar</button>
            }
            @if (['appointments', 'reports'].includes(section())) {
              <label
                >Estado<select #status (change)="filter = status.value; list(section(), 1, '')">
                  <option value="">Todos</option>
                  <option value="Confirmed">Confirmado</option>
                  <option value="Completed">Concluído</option>
                  <option value="Cancelled">Cancelado</option>
                </select></label
              >
            }
            <table>
              <thead>
                <tr>
                  <th>Referência</th>
                  <th>Detalhe</th>
                  <th>Resultado</th>
                </tr>
              </thead>
              <tbody>
                @for (row of rows(); track $index) {
                  <tr>
                    <td>
                      @if (row.id) {
                        <button [disabled]="busy()" (click)="details(row.id, 1)">
                          {{ row.title }}
                        </button>
                      } @else {
                        {{ row.title }}
                      }
                    </td>
                    <td>{{ row.detail }}</td>
                    <td>{{ row.state }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="3">Sem registros.</td>
                  </tr>
                }
              </tbody>
            </table>
            <button [disabled]="busy() || page === 1" (click)="list(section(), page - 1, query)">
              Anterior
            </button>
            Página {{ page }}
            <button
              [disabled]="busy() || rows().length < 25"
              (click)="list(section(), page + 1, query)"
            >
              Próxima
            </button>
            @if (detail(); as info) {
              <h2>Detalhes</h2>
              <button (click)="detail.set(null)">Fechar</button>
              <table>
                <tbody>
                  @for (row of info.rows; track $index) {
                    <tr>
                      <th>{{ row.title }}</th>
                      <td>{{ row.detail }}</td>
                      <td>{{ row.state }}</td>
                    </tr>
                  }
                </tbody>
              </table>
              <button
                [disabled]="busy() || detailPage <= 1"
                (click)="details(detailId, detailPage - 1)"
              >
                Anterior
              </button>
              <button [disabled]="busy() || !info.more" (click)="details(detailId, detailPage + 1)">
                Próxima
              </button>
            }
          } @else {
            <h1>Visão geral</h1>
            <p>
              {{ data.establishments }} estabelecimentos · {{ data.users }} usuários ·
              {{ data.customers }} contas de clientes · {{ data.guests }} contatos visitantes
            </p>
            <label
              >Agendamentos nos últimos
              <select #period [disabled]="busy()" (change)="load(token, +period.value)">
                <option value="30">30 dias</option>
                <option value="7">7 dias</option>
                <option value="90">90 dias</option>
              </select>
            </label>
            <table>
              <thead>
                <tr>
                  <th>Estado</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                @for (item of data.bookings; track item.status) {
                  <tr>
                    <td>{{ item.status }}</td>
                    <td>{{ item.total }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="2">Sem agendamentos no período.</td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </article>
      </section>
    } @else {
      <a routerLink="/">Início</a>
      <app-login [admin]="true" (credential)="load($event, 30)" />
    }
  `,
})
export class Admin {
  readonly tabs = [
    ['establishments', 'Estabelecimentos'],
    ['clients', 'Clientes'],
    ['guests', 'Visitantes'],
    ['users', 'Usuários'],
    ['appointments', 'Agendamentos'],
    ['reports', 'Relatórios'],
    ['notifications', 'Notificações'],
    ['audit', 'Auditoria'],
  ].map(([id, label]) => ({ id, label }));
  readonly section = signal('');
  readonly rows = signal<{ title: string; detail: string; state: string; id?: string }[]>([]);
  detailId = '';
  detailPage = 1;
  readonly detail = signal<{
    rows: { title: string; detail: string; state: string }[];
    more: boolean;
  } | null>(null);
  details(id: string, page: number) {
    if (this.busy()) return;
    this.busy.set(true);
    this.request = this.http
      .get<{ rows: { title: string; detail: string; state: string }[]; more: boolean }>(
        environment.apiUrl + '/admin/details/' + this.section() + '/' + id,
        { params: { page }, headers: { Authorization: 'PlatformGoogle ' + this.token } },
      )
      .subscribe({
        next: (info) => {
          this.detailId = id;
          this.detailPage = page;
          this.detail.set(info);
          this.busy.set(false);
        },
        error: () => {
          this.clear();
          this.error.set('Detalhe indisponível. Entre novamente.');
        },
      });
  }
  page = 1;
  filter = '';
  query = '';
  list(id: string, page: number, q: string) {
    if (this.busy()) return;
    this.busy.set(true);
    this.request = this.http
      .get<{ title: string; detail: string; state: string; id?: string }[]>(
        environment.apiUrl + '/admin/list/' + id,
        {
          params: {
            page,
            ...(q ? { q } : {}),
            ...(this.filter && this.section() === id ? { status: this.filter } : {}),
          },
          headers: { Authorization: 'PlatformGoogle ' + this.token },
        },
      )
      .subscribe({
        next: (rows) => {
          this.query = q;
          this.page = page;
          this.detail.set(null);
          this.rows.set(rows);
          if (this.section() !== id) this.filter = '';
          this.section.set(id);
          this.busy.set(false);
        },
        error: () => {
          this.clear();
          this.error.set('Consulta indisponível. Entre novamente.');
        },
      });
  }
  private http = new HttpClient(inject(HttpBackend));
  readonly summary = signal<Summary | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly terms = signal<{ version: string; document: string } | null>(null);
  accept(version: string) {
    this.busy.set(true);
    this.request = this.http
      .post(
        environment.apiUrl + '/admin/terms/accept',
        { version, accepted: true },
        { headers: { Authorization: 'PlatformGoogle ' + this.token } },
      )
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.terms.set(null);
          this.load(this.token, 30);
        },
        error: () => {
          this.clear();
          this.error.set('Não foi possível aceitar os termos. Entre novamente.');
        },
      });
  }
  protected token = '';
  private request?: { unsubscribe(): void };

  clear() {
    this.request?.unsubscribe();
    this.terms.set(null);
    this.token = '';
    this.summary.set(null);
    this.detail.set(null);
    this.rows.set([]);
    this.section.set('');
    this.query = '';
    this.busy.set(false);
  }
  ngOnDestroy() {
    this.clear();
  }

  load(token: string, days: number) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.request = this.http
      .get<Summary>(environment.apiUrl + '/admin/dashboard', {
        params: { days },
        headers: { Authorization: 'PlatformGoogle ' + token },
      })
      .subscribe({
        next: (data) => {
          this.token = token;
          this.summary.set(data);
          this.busy.set(false);
        },
        error: (err) => {
          if (err.error?.code === 'TermsAcceptanceRequired') {
            this.busy.set(false);
            this.terms.set(err.error);
            this.token = token;
            return;
          }
          this.clear();
          this.error.set(
            [401, 403].includes(err.status)
              ? 'Acesso administrativo negado. Entre com uma conta Google autorizada.'
              : 'Painel indisponível. Tente novamente.',
          );
        },
      });
  }
}
