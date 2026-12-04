import { HttpClient, HttpEvent } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Track } from './models';

@Injectable({ providedIn: 'root' })
export class TracksService {
  private readonly http = inject(HttpClient);

  list(): Observable<Track[]> {
    return this.http.get<Track[]>('/api/tracks');
  }

  upload(file: File, title: string, artist: string): Observable<HttpEvent<Track>> {
    const form = new FormData();
    form.append('file', file);
    if (title.trim()) form.append('title', title.trim());
    if (artist.trim()) form.append('artist', artist.trim());
    return this.http.post<Track>('/api/tracks', form, {
      reportProgress: true,
      observe: 'events',
    });
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`/api/tracks/${id}`);
  }

  streamUrl(id: number): string {
    return `/api/tracks/${id}/stream`;
  }
}
