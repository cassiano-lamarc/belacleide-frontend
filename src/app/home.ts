import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  styleUrl: './features/auth/login.scss',
  template: ` <div class="login-page">
    <nav class="login-content" aria-label="Escolha como entrar">
      <div class="brand">
        <span class="brand-mark">bc<span>✦</span></span
        >Bela Cleide
      </div>
      <a class="button" routerLink="/customer">Quero agendar</a>
      <a class="button button-outline" routerLink="/business">Estabelecimento</a>
    </nav>
  </div>`,
})
export class Home {}
