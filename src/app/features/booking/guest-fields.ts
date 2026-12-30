import { Component, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-guest-fields',
  imports: [FormsModule],
  templateUrl: './guest-fields.html',
  styleUrl: './guest-fields.scss',
})
export class GuestFields {
  readonly guestTerms = input.required<{ document: string; version: string } | null>();
  readonly guestName = model('');
  readonly guestPhone = model('');
  readonly guestAccepted = model(false);
  format(raw: string) {
    const digits = raw.replace(/\D/g, '').replace(/^55(?=\d{11}$)/, '');
    if (digits.length > 11) {
      this.guestPhone.set(raw);
      return;
    }
    this.guestPhone.set(
      digits.replace(/^(\d{2})(\d+)/, '($1) $2').replace(/(\d{5})(\d{1,4})$/, '$1-$2'),
    );
  }
}
