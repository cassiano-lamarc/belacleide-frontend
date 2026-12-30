import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from './core/auth/auth.service';

@Component({
  imports: [RouterLink],
  template: `
    <section class="page">
      <a routerLink="/">Início</a>
      <h1>Termos de Uso</h1>
      @if (doc(); as terms) {
        <a class="button" [href]="terms.document" rel="noopener noreferrer"
          >Ler versão {{ terms.version }}</a
        >
      } @else {
        <p role="status">{{ status() }}</p>
      }
    </section>
  `,
})
export class Terms {
  readonly doc = signal<{ version: string; document: string } | null>(null);
  readonly status = signal('Carregando…');
  constructor() {
    inject(AuthService)
      .terms()
      .subscribe({
        next: (value) => this.doc.set(value),
        error: () =>
          this.status.set('O documento ainda não está disponível. Tente novamente mais tarde.'),
      });
  }
}
