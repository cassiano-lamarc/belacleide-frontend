import { Component, effect, inject, input, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiService } from '../../core/http/api.service';
import { MATERIAL } from './material';

const profile = '/users/me/profile-image';
const gallery = (tenant: string) => '/establishments/' + tenant + '/images';
const url = (tenant: string, id: string, small = true) =>
  environment.apiUrl + gallery(tenant) + '/' + id + '?small=' + small;

@Component({
  selector: 'app-avatar',
  imports: [...MATERIAL],
  template: `@if (src()) {
      <img [src]="src()" alt="" (error)="src.set('')" />
    } @else {
      <mat-icon svgIcon="person" />
    }`,
  styles: [
    `
      :host {
        display: inline-grid;
        place-items: center;
        vertical-align: middle;
        width: var(--avatar, 28px);
        aspect-ratio: 1;
        border-radius: 50%;
        overflow: hidden;
        background: #f2eaf2;
        color: #784968;
        margin-right: var(--space-half);
        flex: none;
      }
      img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        background: var(--surface);
      }
      mat-icon {
        width: 75%;
        height: 75%;
      }
    `,
  ],
})
export class Avatar {
  readonly id = input<string | null>();
  readonly tenant = input('');
  readonly src = signal('');
  private http = inject(HttpClient);
  constructor() {
    effect((cleanup) => {
      const id = this.id(),
        tenant = this.tenant();
      this.src.set('');
      if (!id) return;
      let object = '';
      const sub = this.http
        .get(
          environment.apiUrl +
            '/users/images/' +
            id +
            (tenant ? '?tenant=' + tenant + '&small=true' : ''),
          { responseType: 'blob' },
        )
        .subscribe({
          next: (blob) => this.src.set((object = URL.createObjectURL(blob))),
          error: () => this.src.set(''),
        });
      cleanup(() => {
        sub.unsubscribe();
        if (object) URL.revokeObjectURL(object);
      });
    });
  }
}

@Component({
  selector: 'app-gallery',
  imports: [...MATERIAL],
  template: `
    @if (ids()[index()]; as id) {
      <button type="button" class="hero" aria-label="Ampliar foto" (click)="zoom.showModal()">
        <img [src]="url(tenant(), id, false)" alt="Foto do estabelecimento" (error)="discard(id)" />
      </button>
      <div class="strip">
        @for (photo of ids(); track photo) {
          <button
            type="button"
            [attr.aria-pressed]="index() === $index"
            (click)="index.set($index)"
          >
            <img
              loading="lazy"
              (error)="useOriginal(thumbnail, photo)"
              #thumbnail
              [src]="url(tenant(), photo)"
              [alt]="'Foto ' + ($index + 1)"
            />
          </button>
        }
      </div>
      <dialog #zoom>
        <img [src]="url(tenant(), id, false)" alt="Foto ampliada" (error)="discard(id)" />
        <div>
          <button matButton type="button" (click)="move(-1)">Anterior</button>
          <button matButton type="button" (click)="zoom.close()">Fechar</button>
          <button matButton type="button" (click)="move(1)">Próxima</button>
        </div>
      </dialog>
    } @else {
      <div class="empty"><mat-icon svgIcon="store" /></div>
    }
  `,
  host: { '(touchstart)': 'start=$event.touches[0].clientX', '(touchend)': 'swipe($event)' },
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
        touch-action: pan-y pinch-zoom;
      }
      .hero,
      .strip button,
      .empty {
        background: #f4edf3;
        border: 0;
        border-radius: var(--radius-md);
        overflow: hidden;
        padding: 0;
        cursor: pointer;
      }
      .hero,
      .empty {
        width: 100%;
        display: grid;
        place-items: center;
        min-height: 90px;
      }
      img {
        display: block;
        object-fit: contain;
        background: var(--surface);
        width: 100%;
        aspect-ratio: 16 / 9;
        height: clamp(160px, 32vw, 360px);
      }
      .strip {
        display: flex;
        gap: var(--space-1);
        overflow: auto;
        padding: var(--space-1) 0;
      }
      .strip button {
        flex: none;
      }
      .strip img {
        width: 72px;
        height: 56px;
      }
      [aria-pressed='true'] {
        outline: 3px solid currentColor;
        outline-offset: -3px;
      }
      dialog {
        padding: var(--space-1);
        border: 0;
        border-radius: var(--radius-md);
        text-align: center;
      }
      dialog > div {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
      }
      dialog img {
        width: 86vw;
        max-width: 100%;
        height: 75dvh;
        object-fit: contain;
      }
      dialog::backdrop {
        background: #170e19cf;
      }
    `,
  ],
})
export class Gallery {
  tenant = input.required<string>();
  ids = signal<string[]>([]);
  index = signal(0);
  start = 0;
  url = url;
  private api = inject(ApiService);
  constructor() {
    effect((cleanup) => {
      this.index.set(0);
      this.ids.set([]);
      const sub = this.api
        .get<string[]>(gallery(this.tenant()))
        .subscribe({ next: (ids) => this.ids.set(ids), error: () => {} });
      cleanup(() => sub.unsubscribe());
    });
  }
  useOriginal(image: HTMLImageElement, id: string) {
    const original = this.url(this.tenant(), id, false);
    if (image.getAttribute('src') !== original) image.src = original;
  }
  discard(id: string) {
    this.ids.update((ids) => ids.filter((photo) => photo !== id));
    this.index.set(Math.min(this.index(), Math.max(0, this.ids().length - 1)));
  }
  swipe(e: TouchEvent) {
    const distance = this.start - e.changedTouches[0].clientX;
    if (Math.abs(distance) > 50) this.move(Math.sign(distance));
  }
  move(step: number) {
    const n = this.ids().length;
    if (n) this.index.update((i) => (i + step + n) % n);
  }
}

@Component({
  selector: 'app-photo-editor',
  imports: [...MATERIAL, Avatar],
  template: ` <section [attr.aria-busy]="busy()">
    <h2>{{ tenant() ? 'Fotos do estabelecimento' : 'Foto de perfil' }}</h2>
    @if (tenant()) {
      <p>{{ ids().length }} de 8 fotos · A primeira é a capa</p>
    }
    <p>JPEG, PNG ou WebP · até 5 MB por foto</p>
    <fieldset [disabled]="busy() || !!pending">
      @if (!tenant()) {
        <app-avatar [id]="ids()[0]" style="--avatar:88px" />
      } @else if (!ids().length) {
        <mat-icon svgIcon="store" />
      }
      <input
        hidden
        type="file"
        #files
        accept="image/jpeg,image/png,image/webp"
        [multiple]="!!tenant() && !target"
        (change)="select(files)"
      />
      @if (tenant() || !ids().length) {
        <button
          matButton
          type="button"
          [disabled]="ids().length >= 8"
          (click)="target = ''; files.multiple = !!tenant(); files.click()"
        >
          {{ tenant() ? 'Adicionar fotos' : 'Adicionar foto' }}
        </button>
      }
      <div class="grid">
        @for (id of ids(); track id; let i = $index) {
          <article>
            @if (tenant()) {
              <img
                loading="lazy"
                [src]="url(tenant(), id, !$first)"
                [alt]="$first ? 'Capa' : 'Foto ' + (i + 1)"
              />
              @if (!$first) {
                <button type="button" matButton (click)="move(i, 0)">Definir como capa</button>
                <button type="button" matButton [disabled]="i <= 1" (click)="move(i, i - 1)">
                  Antes
                </button>
                <button type="button" matButton [disabled]="$last" (click)="move(i, i + 1)">
                  Depois
                </button>
              }
            }
            <button
              type="button"
              matButton
              (click)="target = id; files.multiple = false; files.click()"
            >
              Substituir{{ tenant() && $first ? ' capa' : '' }}
            </button>
            <button type="button" matButton (click)="remove(id)">Remover</button>
          </article>
        }
      </div>
    </fieldset>
    @if (preview()) {
      <img class="preview" [src]="preview()" alt="Pré-visualização" />
      @if (pending) {
        <button type="button" matButton (click)="discard()">Voltar</button>
        <button type="button" matButton="filled" (click)="confirmPhoto()">Salvar foto</button>
      }
    }
    <p role="status">{{ message() }}</p>
    @for (error of errors(); track $index) {
      <p role="alert">{{ error }}</p>
    }
  </section>`,
  styles: [
    `
      fieldset {
        border: 0;
        min-width: 0;
        padding: 0;
        margin: 0;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
        gap: var(--space-2);
      }
      article:first-child {
        grid-column: 1/-1;
      }
      img {
        display: block;
        width: 100%;
        height: 144px;
        object-fit: contain;
        background: var(--surface);
        border-radius: var(--radius-md);
      }
      article:first-child img {
        height: 232px;
      }
      .preview {
        object-fit: contain;
      }
      p {
        overflow-wrap: anywhere;
      }
    `,
  ],
})
export class PhotoEditor {
  tenant = input('');
  ids = signal<string[]>([]);
  busy = signal(false);
  preview = signal('');
  message = signal('');
  errors = signal<string[]>([]);
  target = '';
  url = url;
  private api = inject(ApiService);
  ngOnInit() {
    this.run(async () => {
      const id = this.tenant();
      if (id) this.ids.set(await firstValueFrom(this.api.get<string[]>(gallery(id))));
      else {
        const photo = await firstValueFrom(this.api.get<{ id: string | null }>(profile));
        this.ids.set(photo.id ? [photo.id] : []);
      }
    }, true);
  }
  async run(action: () => Promise<void>, loading = false) {
    if (this.busy()) return;
    this.busy.set(true);
    this.errors.set([]);
    this.message.set(loading ? 'Carregando…' : 'Salvando…');
    try {
      await action();
      this.message.set(
        loading ? '' : this.errors().length ? 'Envio finalizado com erros.' : 'Fotos atualizadas.',
      );
    } catch {
      this.message.set('Não foi possível atualizar as fotos.');
    } finally {
      this.busy.set(false);
    }
  }
  pending?: HTMLInputElement;
  select(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    if (
      input.files?.length === 1 &&
      file.size <= 5242880 &&
      ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
    ) {
      this.pending = input;
      this.preview.set(URL.createObjectURL(file));
      this.message.set('');
    } else this.upload(input);
  }
  discard() {
    if (this.pending) this.pending.value = '';
    this.pending = undefined;
    if (this.preview()) URL.revokeObjectURL(this.preview());
    this.preview.set('');
  }
  ngOnDestroy() {
    this.discard();
  }
  confirmPhoto() {
    const input = this.pending;
    if (!input) return;
    this.pending = undefined;
    this.discard();
    this.upload(input);
  }
  upload(input: HTMLInputElement) {
    const files = Array.from(input.files ?? []),
      tenant = this.tenant(),
      target = this.target;
    input.value = '';
    this.run(async () => {
      for (const [i, file] of files.entries()) {
        this.message.set('Enviando ' + (i + 1) + ' de ' + files.length + '…');
        try {
          if (file.size > 5242880) throw Error('Limite de 5 MB.');
          if (!target && this.ids().length >= 8) throw Error('Limite de 8 fotos.');
          const form = new FormData();
          form.append('file', file);
          if (URL.createObjectURL) this.preview.set(URL.createObjectURL(file));
          if (!tenant)
            this.ids.set([(await firstValueFrom(this.api.put<{ id: string }>(profile, form))).id]);
          else
            this.ids.set(
              await firstValueFrom(
                target
                  ? this.api.put<string[]>(gallery(tenant) + '/' + target, form)
                  : this.api.post<string[]>(gallery(tenant), form),
              ),
            );
        } catch (e: any) {
          this.errors.update((rows) => [
            ...rows,
            file.name +
              ' — ' +
              (e.error?.detail ?? e.error?.title ?? e.message ?? 'Falha no envio'),
          ]);
        } finally {
          if (this.preview()) URL.revokeObjectURL(this.preview());
          this.preview.set('');
        }
      }
    });
  }
  move(from: number, to: number) {
    const ids = [...this.ids()];
    ids.splice(to, 0, ...ids.splice(from, 1));
    this.run(async () =>
      this.ids.set(
        await firstValueFrom(this.api.put<string[]>(gallery(this.tenant()) + '/order', ids)),
      ),
    );
  }
  remove(id: string) {
    if (!confirm('Remover esta foto?')) return;
    this.run(async () =>
      this.ids.set(
        (await firstValueFrom(
          this.api.delete<string[]>(this.tenant() ? gallery(this.tenant()) + '/' + id : profile),
        )) ?? [],
      ),
    );
  }
}
