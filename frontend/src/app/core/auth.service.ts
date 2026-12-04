import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { User } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private loaded: Promise<User | null> | null = null;

  /** Utente loggato, oppure null. */
  readonly user = signal<User | null>(null);

  /** Chiede al backend chi è l'utente (il cookie di sessione viaggia da solo). */
  ensureLoaded(): Promise<User | null> {
    this.loaded ??= firstValueFrom(this.http.get<User>('/api/auth/me'))
      .catch(() => null)
      .then((user) => {
        this.user.set(user);
        return user;
      });
    return this.loaded;
  }

  async login(username: string, password: string): Promise<void> {
    const user = await firstValueFrom(
      this.http.post<User>('/api/auth/login', { username, password }),
    );
    this.setUser(user);
  }

  async register(username: string, password: string): Promise<void> {
    const user = await firstValueFrom(
      this.http.post<User>('/api/auth/register', { username, password }),
    );
    this.setUser(user);
  }

  async logout(): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/logout', {})).catch(() => undefined);
    this.setUser(null);
  }

  private setUser(user: User | null): void {
    this.user.set(user);
    this.loaded = Promise.resolve(user);
  }
}
