import { computed, Injectable, signal } from '@angular/core';
import { defer, finalize, Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private readonly pending = signal(0);
  private readonly blocking = signal<readonly { id: symbol; label: string }[]>([]);
  readonly active = computed(() => this.pending() > 0);
  readonly pendingCount = this.pending.asReadonly();
  readonly blockingLabel = computed(() => this.blocking().at(-1)?.label ?? '');

  /** Count actual subscriptions, including errors, cancellations and retries. */
  track<T>(request: () => Observable<T>): Observable<T> {
    return defer(() => {
      this.pending.update((count) => count + 1);
      return defer(request).pipe(finalize(() => this.pending.update((count) => count - 1)));
    });
  }

  /** Only explicitly critical operations block the UI. */
  block<T>(label: string, operation: () => Observable<T>): Observable<T> {
    return defer(() => {
      const id = Symbol(label);
      this.blocking.update((items) => [...items, { id, label }]);
      return defer(operation).pipe(
        finalize(() => this.blocking.update((items) => items.filter((item) => item.id !== id))),
      );
    });
  }
}
