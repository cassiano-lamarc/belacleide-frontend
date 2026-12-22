import { Directive, ElementRef, inject } from '@angular/core';

export const customerPhonePattern = /^\([1-9][1-9]\) 9 [0-9]{4}-[0-9]{4}$/;

export function displayPhone(value: string): string {
  if (!/^[+0-9 ().-]*$/.test(value)) return value;
  const local = value.trim().replace(/^[+]55/, '');
  if (local.includes('+')) return value;
  const digits = local.replace(/[^0-9]/g, '');
  if (digits.length > 11) return value;
  if (!digits) return '';
  let result = '(' + digits.slice(0, 2);
  if (digits.length > 2) result += ') ' + digits[2];
  if (digits.length > 3) result += ' ' + digits.slice(3, 7);
  if (digits.length > 7) result += '-' + digits.slice(7);
  return result;
}

@Directive({ selector: 'input[customerPhone]' })
export class CustomerPhoneInput {
  private input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

  // Format before Angular's default value accessor reads the input event.
  constructor() {
    this.input.addEventListener('input', this.format, true);
  }

  ngOnDestroy() {
    this.input.removeEventListener('input', this.format, true);
  }

  private format = () => {
    const input = this.input;
    const end = input.selectionStart ?? input.value.length;
    const prefix = input.value.slice(0, end);
    const atEnd = end === input.value.length;
    input.value = displayPhone(input.value);
    if (!atEnd) {
      const position = displayPhone(prefix).length;
      input.setSelectionRange(position, position);
    }
  };
}
