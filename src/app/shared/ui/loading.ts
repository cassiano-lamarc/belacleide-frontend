import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-spinner',
  template: `
    <div class="spinner-status" role="status">
      <span class="bc-spinner" aria-hidden="true"></span>
      <span>{{ label() }}</span>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .spinner-status {
        display: grid;
        justify-items: center;
        gap: var(--space-2);
        padding: var(--space-4) var(--space-2);
        color: var(--plum);
        font-size: var(--text-sm);
        line-height: var(--line-sm);
        text-align: center;
      }
      .bc-spinner {
        width: 36px;
        height: 36px;
        border-width: 3px;
      }
    `,
  ],
})
export class Spinner {
  readonly label = input('Carregando…');
}

@Component({
  selector: 'app-loading-bar',
  template: `@if (active()) {
    <div class="loading-track" role="progressbar" aria-label="Carregando dados"><span></span></div>
  }`,
  styles: [
    `
      .loading-track {
        position: fixed;
        z-index: 1200;
        inset: 0 0 auto;
        height: 3px;
        pointer-events: none;
        overflow: hidden;
        background: var(--lavender);
        visibility: hidden;
        animation: bc-reveal 0s 0.12s forwards;
      }
      .loading-track span {
        display: block;
        width: 42%;
        height: 100%;
        background: var(--plum);
        border-radius: var(--radius-sm);
        animation: bc-progress 1.3s ease-in-out infinite;
      }
      @keyframes bc-reveal {
        to {
          visibility: visible;
        }
      }
      @keyframes bc-progress {
        from {
          transform: translateX(-100%);
        }
        to {
          transform: translateX(340%);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .loading-track span {
          animation: none;
          width: 100%;
        }
      }
    `,
  ],
})
export class LoadingBar {
  readonly active = input(false);
}

@Component({
  selector: 'app-skeleton',
  template: `
    <div
      class="skeleton-grid"
      [class.rows]="variant() === 'rows'"
      role="status"
      [attr.aria-label]="label()"
    >
      @for (item of items(); track $index) {
        <div class="skeleton-card" aria-hidden="true">
          <span class="shape icon"></span>
          <div class="lines">
            <span class="shape short"></span><span class="shape long"></span
            ><span class="shape medium"></span>
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .skeleton-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--space-2);
      }
      .skeleton-grid.rows {
        grid-template-columns: 1fr;
        gap: var(--space-1);
      }
      .skeleton-card {
        display: flex;
        align-items: center;
        gap: var(--space-2);
        padding: var(--space-2);
        background: #fff;
        border: 1px solid var(--border);
        border-radius: var(--radius-md);
        min-width: 0;
      }
      .rows .skeleton-card {
        padding: var(--space-1) var(--space-2);
      }
      .shape {
        display: block;
        border-radius: var(--radius-sm);
        background: #eee8f0;
        animation: bc-pulse 1.5s ease-in-out infinite alternate;
      }
      .icon {
        width: 42px;
        height: 44px;
        border-radius: var(--radius-sm);
        flex-shrink: 0;
      }
      .lines {
        display: grid;
        gap: var(--space-1);
        flex: 1;
      }
      .short {
        width: 42%;
        height: 9px;
      }
      .long {
        width: 85%;
        height: 13px;
      }
      .medium {
        width: 65%;
        height: 9px;
      }
      @keyframes bc-pulse {
        from {
          opacity: 1;
        }
        to {
          opacity: 0.45;
        }
      }
      @media (max-width: 600px) {
        .skeleton-grid {
          grid-template-columns: 1fr;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .shape {
          animation: none;
        }
      }
    `,
  ],
})
export class Skeleton {
  readonly label = input('Carregando dados…');
  readonly count = input(4);
  readonly variant = input<'cards' | 'rows'>('cards');
  readonly items = computed(() => Array.from({ length: Math.max(0, Math.min(12, this.count())) }));
}

@Component({
  selector: 'app-button-loading',
  template: `<span class="button-content">
    @if (busy()) {
      <span class="bc-spinner" aria-hidden="true"></span>
    }
    <span>{{ busy() ? busyLabel() : label() }}</span></span
  >`,
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
      }
      .button-content {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: var(--space-1);
      }
      .bc-spinner {
        width: 16px;
        height: 16px;
      }
    `,
  ],
})
export class ButtonLoading {
  readonly busy = input(false);
  readonly label = input.required<string>();
  readonly busyLabel = input('Aguarde…');
}

@Component({
  selector: 'app-loading-overlay',
  imports: [Spinner],
  template: `<div class="loading-backdrop">
    <div class="loading-panel"><app-spinner [label]="label()" /></div>
  </div>`,
  styles: [
    `
      .loading-backdrop {
        position: fixed;
        z-index: 1300;
        inset: 0;
        display: grid;
        place-items: center;
        background: #30263566;

        padding: var(--space-3);
      }
      @supports ((backdrop-filter: blur(12px)) or (-webkit-backdrop-filter: blur(12px))) {
        .loading-backdrop .loading-panel {
          background: var(--glass-bg);
          border-color: var(--glass-border);
          -webkit-backdrop-filter: blur(var(--glass-blur));
          backdrop-filter: blur(var(--glass-blur));
        }
      }
      .loading-panel {
        background: white;
        border: 1px solid var(--border);
        border-radius: var(--radius-md);
        box-shadow: var(--shadow-raised);
        width: min(100%, 320px);
        padding: var(--space-2);
      }
    `,
  ],
})
export class LoadingOverlay {
  readonly label = input('Aguarde…');
}
