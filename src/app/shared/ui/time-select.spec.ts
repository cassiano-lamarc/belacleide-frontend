import { TestBed } from '@angular/core/testing';
import { TimeSelect } from './time-select';

describe('TimeSelect', () => {
  it('selects hours and exact minutes without a free-text input and supports midnight closing', async () => {
    const fixture = TestBed.createComponent(TimeSelect);
    fixture.componentRef.setInput('label', 'Fechamento');
    fixture.componentRef.setInput('value', 727);
    fixture.componentRef.setInput('allowMidnight', true);
    const emitted: number[] = [];
    fixture.componentInstance.valueChange.subscribe((minute) => {
      emitted.push(minute);
      fixture.componentRef.setInput('value', minute);
    });
    fixture.detectChanges();
    await fixture.whenStable();
    const selects = fixture.nativeElement.querySelectorAll(
      'select',
    ) as NodeListOf<HTMLSelectElement>;
    expect(fixture.nativeElement.querySelector('input')).toBeNull();
    expect(selects[0].options[selects[0].selectedIndex].text).toBe('12');
    expect(selects[1].options[selects[1].selectedIndex].text).toBe('07');
    selects[0].selectedIndex = 13;
    selects[0].dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(emitted.at(-1)).toBe(787);
    selects[1].selectedIndex = 45;
    selects[1].dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(emitted.at(-1)).toBe(825);
    selects[0].selectedIndex = 24;
    selects[0].dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(emitted.at(-1)).toBe(1440);
    expect(selects[1].disabled).toBe(true);
  });

  it('does not offer 24:00 for opening and prevents updates when disabled', async () => {
    const fixture = TestBed.createComponent(TimeSelect);
    fixture.componentRef.setInput('label', 'Abertura');
    fixture.componentRef.setInput('value', 540);
    fixture.componentRef.setInput('disabled', true);
    const emitted = vi.fn();
    fixture.componentInstance.valueChange.subscribe(emitted);
    fixture.detectChanges();
    await fixture.whenStable();
    const selects = fixture.nativeElement.querySelectorAll(
      'select',
    ) as NodeListOf<HTMLSelectElement>;
    expect(selects[0].options).toHaveLength(24);
    expect(selects[0].disabled && selects[1].disabled).toBe(true);
    fixture.componentInstance.setHour(10);
    expect(emitted).not.toHaveBeenCalled();
  });
});
