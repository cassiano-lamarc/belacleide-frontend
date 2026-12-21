import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { InvitationPage } from './invitation';
describe('Invitation acceptance', () => {
  it('does not offer acceptance for a link without a token', () => {
    TestBed.configureTestingModule({
      imports: [InvitationPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: new Map() } } },
      ],
    });
    const fixture = TestBed.createComponent(InvitationPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('não contém um convite');
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });
});
