import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { HttpErrorResponse } from '@angular/common/http';

interface Challenge {
  challenge: string;
  delivered: boolean;
  retryAt: string;
  expiresAt: string;
  now: string;
}
@Component({
  selector: 'app-email-form',
  imports: [FormsModule],
  styleUrl: './email-form.scss',
  templateUrl: './email-form.html',
})
export class EmailForm {
  readonly business = input(false);
  readonly authenticated = output<void>();
  private readonly auth = inject(AuthService);
  private readonly key = 'bc.email.challenge';
  open = false;
  mode: 'login' | 'register' | 'reset' = 'login';
  email = '';
  name = '';
  phone = '';
  password = '';
  code = '';
  accepted = false;
  reveal = false;
  readonly busy = signal(false);
  readonly error = signal('');
  readonly terms = signal<{ version: string; document: string } | null>(null);
  readonly pending = signal<Challenge | null>(null);
  readonly remaining = signal(0);
  readonly expired = signal(false);
  private offset = 0;
  private deadline = 0;
  constructor() {
    const timer = setInterval(() => this.tick(), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
  ngOnInit() {
    const saved = sessionStorage.getItem(this.key);
    if (!saved) return;
    try {
      const state = JSON.parse(saved);
      if (
        state.business !== this.business() ||
        Date.parse(state.value.expiresAt) < Date.now() - 3600000
      )
        return;
      this.email = state.email;
      this.mode = state.mode;
      this.pending.set(state.value);
      this.offset = state.offset;
      this.deadline = Date.parse(state.value.retryAt);
      this.tick();
      this.open = true;
      this.readTerms();
    } catch {
      sessionStorage.removeItem(this.key);
    }
  }
  private tick() {
    this.expired.set(Date.parse(this.pending()?.expiresAt ?? '') <= Date.now() + this.offset);
    this.remaining.set(Math.max(0, Math.ceil((this.deadline - Date.now() - this.offset) / 1000)));
  }
  readTerms() {
    if (!this.terms())
      this.auth.terms().subscribe({
        next: (x) => this.terms.set(x),
        error: () => this.error.set('Termos indisponíveis.'),
      });
  }
  get rules() {
    return [
      { label: '8 ou mais caracteres', ok: this.password.length >= 8 },
      { label: 'Uma letra', ok: /\p{L}/u.test(this.password) },
      { label: 'Um número', ok: /\p{Nd}/u.test(this.password) },
      { label: 'Um caractere especial', ok: /[\p{P}\p{S}]/u.test(this.password) },
    ];
  }
  get strong() {
    return this.rules.every((r) => r.ok);
  }
  change(mode: 'login' | 'register' | 'reset') {
    if (this.pending() && this.mode === mode) {
      this.deadline = 0;
      this.remaining.set(0);
    }
    this.mode = mode;
    this.error.set('');
    this.code = '';
    this.accepted = false;
    this.pending.set(null);
    this.password = '';
    this.reveal = false;
    sessionStorage.removeItem(this.key);
    this.readTerms();
  }
  submit() {
    if (this.busy()) return;
    if (this.pending()) return this.confirm();
    if (this.mode !== 'login') return this.start();
    this.busy.set(true);
    this.error.set('');
    this.auth.emailLogin(this.email, this.password, this.business()).subscribe({
      next: () => {
        this.busy.set(false);
        this.authenticated.emit();
      },
      error: () => {
        this.busy.set(false);
        if (this.auth.requiredTerms()) return;
        this.error.set('Confira os dados e o acesso a esta área.');
      },
    });
  }
  start() {
    if (this.busy() || this.remaining()) return;
    this.busy.set(true);
    this.error.set('');
    this.code = '';
    const body = this.pending()
      ? { email: this.email, challenge: this.pending()?.challenge }
      : {
          email: this.email,
          password: this.password,
          name: this.name,
          phone: this.phone,
          accepted: this.accepted,
          version: this.terms()?.version,
        };
    this.auth.emailRequest<Challenge>('start?reset=' + (this.mode === 'reset'), body).subscribe({
      next: (value) => this.save(value),
      error: (e: HttpErrorResponse) => {
        if (e.error?.challenge) {
          this.save(e.error);
          return;
        }
        this.busy.set(false);
        if (e.error?.retryAt) {
          this.offset = Date.parse(e.error.now) - Date.now();
          this.deadline = Date.parse(e.error.retryAt);
          this.tick();
        }
        this.error.set(
          e.status === 429
            ? 'Aguarde para tentar novamente.'
            : e.error?.title || 'Não foi possível continuar.',
        );
      },
    });
  }
  private save(value: Challenge) {
    this.busy.set(false);
    this.password = '';
    this.pending.set(value);
    this.offset = Date.parse(value.now) - Date.now();
    this.deadline = Date.parse(value.retryAt);
    this.tick();
    if (!value.delivered) this.error.set('Falha no envio. Solicite outro código.');
    sessionStorage.setItem(
      this.key,
      JSON.stringify({
        business: this.business(),
        email: this.email,
        mode: this.mode,
        value,
        offset: this.offset,
      }),
    );
  }
  get masked() {
    return this.email.slice(0, 1) + '•••@' + this.email.split('@').pop();
  }
  get validCode() {
    return /^[0-9]{6}$/.test(this.code);
  }
  onCode(value: string) {
    this.code = value;
    if (this.validCode) this.confirm();
    else this.error.set(/^[0-9]{0,5}$/.test(value) ? '' : 'Use exatamente seis dígitos.');
  }
  confirm() {
    if (
      this.busy() ||
      !this.validCode ||
      !this.pending()?.delivered ||
      (this.mode === 'reset' && !this.strong)
    )
      return;
    this.busy.set(true);
    this.error.set('');
    this.auth
      .emailRequest('confirm', {
        challenge: this.pending()?.challenge,
        code: this.code,
        password: this.password,
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.change('login');
          this.error.set('Código confirmado. Entre com sua senha.');
        },
        error: (e: HttpErrorResponse) => {
          this.busy.set(false);
          this.code = '';
          this.error.set(e.error?.title || 'Tente novamente.');
        },
      });
  }
}
