import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { registerIcons } from './icons';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { PhotoEditor, Gallery } from './photos';

beforeEach(() => {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  registerIcons(TestBed.inject(MatIconRegistry), TestBed.inject(DomSanitizer));
});
const path = environment.apiUrl + '/establishments/salon/images';

it('orders the cover and replaces it at capacity', async () => {
  const fixture = TestBed.createComponent(PhotoEditor);
  fixture.componentRef.setInput('tenant', 'salon');
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  http.expectOne(path).flush(ids);
  await vi.waitFor(() => expect(fixture.componentInstance.busy()).toBe(false));
  const editor = fixture.componentInstance;
  editor.move(1, 0);
  const req = http.expectOne(path + '/order');
  expect(req.request.body.slice(0, 2)).toEqual(['b', 'a']);
  req.flush(req.request.body);
  await vi.waitFor(() => expect(fixture.componentInstance.busy()).toBe(false));
  editor.target = 'b';
  editor.upload({ files: [new File(['x'], 'foto.jpg')] } as unknown as HTMLInputElement);
  const upload = http.expectOne(path + '/b');
  expect(upload.request.method).toBe('PUT');
  expect(upload.request.body instanceof FormData).toBe(true);
  upload.flush(['new', 'a', ...ids.slice(2)]);
  await vi.waitFor(() => expect(fixture.componentInstance.busy()).toBe(false));
  expect(editor.ids()[0]).toBe('new');
  expect(editor.ids()).toHaveLength(8);
  http.verify();
});

it('wraps gallery navigation and stays usable when there are no photos', () => {
  const fixture = TestBed.createComponent(Gallery);
  fixture.componentRef.setInput('tenant', 'salon');
  fixture.detectChanges();
  TestBed.inject(HttpTestingController).expectOne(path).flush([]);
  const gallery = fixture.componentInstance;
  gallery.move(-1);
  expect(gallery.index()).toBe(0);
  gallery.ids.set(['a', 'b']);
  gallery.move(-1);
  expect(gallery.index()).toBe(1);
  gallery.move(1);
  expect(gallery.index()).toBe(0);
});
