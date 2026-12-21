import { Directive, forwardRef } from '@angular/core';
import { AbstractControl, NG_VALIDATORS, Validator } from '@angular/forms';
@Directive({
  selector: 'input[appCnpj]',
  providers: [
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => CnpjValidator), multi: true },
  ],
})
export class CnpjValidator implements Validator {
  validate(control: AbstractControl) {
    const value = String(control.value ?? '').trim();
    if (!value) return null;
    const digits = value.replace(/\D/g, '');
    if (!/^[\d.\/\-\s]+$/.test(value) || digits.length !== 14 || new Set(digits).size === 1)
      return { cnpj: true };
    const check = (weights: number[]) => {
      const remainder =
        weights.reduce((sum, weight, i) => sum + Number(digits[i]) * weight, 0) % 11;
      return remainder < 2 ? 0 : 11 - remainder;
    };
    return Number(digits[12]) === check([5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) &&
      Number(digits[13]) === check([6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
      ? null
      : { cnpj: true };
  }
}
