import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  get<T>(path: string) {
    return this.http.get<T>(environment.apiUrl + path);
  }
  post<T>(path: string, body: unknown, headers: Record<string, string> = {}) {
    return this.http.post<T>(environment.apiUrl + path, body, { headers });
  }
  put<T>(path: string, body: unknown, headers: Record<string, string> = {}) {
    return this.http.put<T>(environment.apiUrl + path, body, { headers });
  }
  delete<T>(path: string) {
    return this.http.delete<T>(environment.apiUrl + path);
  }
}
