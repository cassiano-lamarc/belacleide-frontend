import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { EmailForm } from './email-form';
import { AuthService } from '../../core/auth/auth.service';

it('preserva zero inicial e rejeita colagem inválida e envio duplo', () => {
  const emailRequest = vi.fn(() => new Subject());
  TestBed.configureTestingModule({
    providers: [{ provide: AuthService, useValue: { emailRequest } }],
  });
  const form = TestBed.createComponent(EmailForm).componentInstance;
  form.pending.set({ challenge: 'id', delivered: true, expiresAt: '', retryAt: '', now: '' });
  form.mode = 'register';
  form.onCode('00001');
  form.onCode('0000123');
  expect(emailRequest).not.toHaveBeenCalled();
  form.onCode('000012');
  form.confirm();
  expect(emailRequest).toHaveBeenCalledTimes(1);
  expect(emailRequest).toHaveBeenCalledWith('confirm', expect.objectContaining({ code: '000012' }));
});
