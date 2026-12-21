import { computed, Injectable, OnDestroy, signal } from '@angular/core';

export const TOAST_DURATION = 8000;
type Toast = { id: number; message: string; kind: 'success' | 'error' | 'warning' | 'info' };

@Injectable({ providedIn: 'root' })
export class FeedbackService implements OnDestroy {
  private sequence = 0;
  private timers = new Map<number, ReturnType<typeof setTimeout>>();
  readonly messages = signal<Toast[]>([]);
  readonly error = computed(
    () =>
      this.messages()
        .filter((t) => t.kind === 'error')
        .at(-1)?.message ?? '',
  );
  fail(message: string) {
    this.show('error', message);
  }
  done(message: string) {
    this.show('success', message);
  }
  warn(message: string) {
    this.show('warning', message);
  }
  info(message: string) {
    this.show('info', message);
  }
  private show(kind: Toast['kind'], message: string) {
    const id = ++this.sequence;
    this.messages.update((list) => [...list, { id, kind, message }]);
    this.timers.set(
      id,
      setTimeout(() => this.remove(id), TOAST_DURATION),
    );
  }
  remove(id: number) {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
    this.messages.update((list) => list.filter((t) => t.id !== id));
  }
  clear() {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    this.messages.set([]);
  }
  ngOnDestroy() {
    this.clear();
  }
}
