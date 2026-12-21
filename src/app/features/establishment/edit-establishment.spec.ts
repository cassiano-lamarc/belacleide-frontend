import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ActivatedRouteSnapshot,
  convertToParamMap,
  provideRouter,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { editEstablishmentGuard } from '../../core/auth/auth.guard';
import { EditEstablishment } from './edit-establishment';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';

describe('Edição de estabelecimento', () => {
  beforeEach(() => {
    const params = convertToParamMap({ id: 'salon' });
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(params), snapshot: { queryParamMap: convertToParamMap({}) } },
        },
      ],
    });
    TestBed.inject(AuthService).identity.set({
      user: { id: '1', name: 'Ana', email: 'a@example.com' },
      memberships: [
        {
          id: 'a',
          establishmentId: 'salon',
          establishmentName: 'Bela',
          role: 'Admin',
          jobTitle: 'Gerente',
        },
        {
          id: 'b',
          establishmentId: 'other',
          establishmentName: 'Outro',
          role: 'Provider',
          jobTitle: 'Equipe',
        },
      ],
    });
  });
  it('exige administração no estabelecimento da URL', () => {
    const guard = (id: string) =>
      TestBed.runInInjectionContext(() =>
        editEstablishmentGuard(
          { paramMap: convertToParamMap({ id }) } as ActivatedRouteSnapshot,
          {} as RouterStateSnapshot,
        ),
      );
    expect(guard('salon')).toBe(true);
    expect(guard('other')).toBeInstanceOf(UrlTree);
    expect(guard('missing')).toBeInstanceOf(UrlTree);
  });
  it('mantém endereço e fuso ao editar o nome e preserva o formulário em caso de erro', () => {
    const http = TestBed.inject(HttpTestingController);
    const editor = TestBed.createComponent(EditEstablishment).componentInstance;
    http
      .expectOne((r) => r.url.endsWith('/establishments/salon'))
      .flush({
        establishment: {
          id: 'salon',
          name: 'Bela',
          type: 'Salão',
          address: 'Rua A',
          timeZone: 'America/Manaus',
        },
      });
    editor.data()!.name = 'Novo';
    editor.save();
    editor.save();
    const req = http.expectOne((r) => r.method === 'PUT');
    expect(req.request.body).toMatchObject({
      name: 'Novo',
      address: 'Rua A',
      timeZone: 'America/Manaus',
    });
    req.flush({}, { status: 400, statusText: 'Erro' });
    expect(editor.saving()).toBe(false);
    expect(editor.data()?.name).toBe('Novo');
    editor.location.set(null);
    editor.save();
    http.verify();
  });
});
