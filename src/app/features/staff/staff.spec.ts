import { NgForm } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { of, Subject, throwError } from 'rxjs';
import { StaffService } from './staff.service';
import { CatalogService } from '../service-catalog/catalog.service';
import { AuthService } from '../../core/auth/auth.service';
import { Identity, Staff } from '../../core/models';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { StaffPage } from './staff';
describe('Team capacity display', () => {
  it('counts only pending invitations that have not expired', () => {
    TestBed.configureTestingModule({
      imports: [StaffPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const c = TestBed.createComponent(StaffPage).componentInstance;
    c.invitations.set([
      {
        id: 'a',
        email: 'a@gmail.com',
        role: 'Provider',
        status: 'Pending',
        expiresAt: '2099-01-01T00:00:00Z',
      },
      {
        id: 'b',
        email: 'b@gmail.com',
        role: 'Provider',
        status: 'Pending',
        expiresAt: '2020-01-01T00:00:00Z',
      },
      {
        id: 'c',
        email: 'c@gmail.com',
        role: 'Provider',
        status: 'Revoked',
        expiresAt: '2099-01-01T00:00:00Z',
      },
      {
        id: 'link-existing',
        membershipId: 'existing-member',
        email: 'link@example.com',
        role: 'Provider',
        status: 'Pending',
        expiresAt: '2099-01-01T00:00:00Z',
      },
    ]);
    expect(c.occupied()).toBe(1);
  });
});

describe('Staff editor', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const auth = TestBed.inject(AuthService);
    const identity: Identity = {
      user: { id: 'u', name: 'Ana', email: 'a@example.org' },
      memberships: [
        {
          id: 'a',
          role: 'Admin',
          establishmentId: 'salon',
          establishmentName: 'Salon',
          jobTitle: 'Admin',
          performsServices: true,
        },
      ],
    };
    auth.identity.set(identity);
    vi.spyOn(auth, 'refresh').mockReturnValue(of(identity));
    const api = TestBed.inject(StaffService);
    vi.spyOn(api, 'list').mockReturnValue(of([]));
    vi.spyOn(api, 'invitations').mockReturnValue(of([]));
    const fixture = TestBed.createComponent(StaffPage);
    fixture.detectChanges();
    const form = fixture.debugElement.query(By.directive(NgForm)).injector.get(NgForm);
    return { c: fixture.componentInstance, fixture, api, form };
  }
  it('resets submitted and touched only after success and keeps required validation', async () => {
    const { fixture, c, api, form } = setup();
    await fixture.whenStable();
    form.control.patchValue({ employeeName: 'Ana', employeeJob: 'Cabelo' });
    const create = vi
      .spyOn(api, 'create')
      .mockReturnValueOnce(throwError(() => ({ status: 400 })))
      .mockReturnValue(of({}));
    const submit = () => form.onSubmit(new Event('submit'));
    submit();
    expect(form.submitted).toBe(true);
    expect(c.employee.name).toBe('Ana');
    submit();
    expect(form.submitted).toBe(false);
    expect(form.pristine && form.untouched).toBe(true);
    expect(c.employee).toMatchObject({
      name: '',
      jobTitle: '',
      role: 'Provider',
      performsServices: true,
    });
    submit();
    expect(form.controls['employeeName'].hasError('required')).toBe(true);
    expect(form.controls['employeeJob'].touched).toBe(true);
    expect(create).toHaveBeenCalledTimes(2);
  });
  it('switches employees safely and preserves disabled associations when toggling all', () => {
    const { c, api } = setup();
    const member: Staff = {
      id: 'a',
      name: 'Ana',
      jobTitle: 'Cabelo',
      role: 'Provider',
      email: null,
      founder: false,
    };
    const delayed = new Subject<string[]>();
    vi.spyOn(api, 'services')
      .mockReturnValueOnce(delayed)
      .mockReturnValue(of(['b', 'inactive']));
    vi.spyOn(TestBed.inject(CatalogService), 'list').mockReturnValue(
      of(
        ['a', 'b', 'inactive'].map((id) => ({
          id,
          establishmentId: 'salon',
          name: id,
          category: 'Cabelo',
          durationMinutes: 20,
          active: id !== 'inactive',
        })),
      ),
    );
    c.configureServices(member);
    c.configureServices({ ...member, id: 'b' });
    delayed.next(['a']);
    delayed.complete();
    expect(c.selectedCount()).toBe(1);
    expect(c.allSelected()).toBe(false);
    c.toggleAll(true);
    expect(c.allSelected()).toBe(true);
    c.toggleService('b', false);
    expect(c.selectedCount()).toBe(1);
    c.toggleAll(false);
    expect(c.selectedServices()).toEqual(['inactive']);
    expect(c.selectedCount()).toBe(0);
  });
});
