import { TestBed } from '@angular/core/testing';
import { ButtonLoading, Skeleton, LoadingBar, Spinner, LoadingOverlay } from './loading';

describe('Loading components', () => {
  it('exposes an indeterminate progress bar only while active', () => {
    const fixture = TestBed.createComponent(LoadingBar);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=progressbar]')).toBeNull();
    fixture.componentRef.setInput('active', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=progressbar]')).not.toBeNull();
    fixture.componentRef.setInput('active', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=progressbar]')).toBeNull();
  });
  it('renders the selected skeleton count and accessible loading label', () => {
    const fixture = TestBed.createComponent(Skeleton);
    fixture.componentRef.setInput('count', 3);
    fixture.componentRef.setInput('label', 'Carregando equipe');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.skeleton-card')).toHaveLength(3);
    expect(fixture.nativeElement.querySelector('[role=status]').getAttribute('aria-label')).toBe(
      'Carregando equipe',
    );
  });
  it('shows an inline spinner and action-specific text only while the button is busy', () => {
    const fixture = TestBed.createComponent(ButtonLoading);
    fixture.componentRef.setInput('label', 'Salvar');
    fixture.componentRef.setInput('busyLabel', 'Salvando…');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Salvar');
    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Salvando…');
    expect(fixture.nativeElement.querySelector('.bc-spinner')).not.toBeNull();
  });
  it('uses an accessible status for the central loader and blocking overlay', () => {
    const spinner = TestBed.createComponent(Spinner);
    spinner.componentRef.setInput('label', 'Entrando…');
    spinner.detectChanges();
    expect(spinner.nativeElement.querySelector('[role=status]').textContent).toContain('Entrando…');
    const overlay = TestBed.createComponent(LoadingOverlay);
    overlay.componentRef.setInput('label', 'Confirmando agendamento…');
    overlay.detectChanges();
    expect(overlay.nativeElement.querySelector('[role=status]').textContent).toContain(
      'Confirmando agendamento…',
    );
  });
});
