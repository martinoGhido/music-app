import { HttpEventType } from '@angular/common/http';
import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { Track, apiErrorMessage } from '../../core/models';
import { TracksService } from '../../core/tracks.service';

@Component({
  selector: 'app-library-page',
  imports: [FormsModule],
  templateUrl: './library-page.html',
})
export class LibraryPage implements OnInit {
  private readonly tracksApi = inject(TracksService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);

  private readonly audio = viewChild<ElementRef<HTMLAudioElement>>('player');
  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');

  readonly tracks = signal<Track[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly selectedFile = signal<File | null>(null);
  title = '';
  artist = '';
  readonly uploadProgress = signal<number | null>(null);
  readonly uploadError = signal<string | null>(null);

  readonly currentId = signal<number | null>(null);
  readonly playing = signal(false);
  readonly current = computed(() => this.tracks().find((t) => t.id === this.currentId()) ?? null);

  ngOnInit(): void {
    this.tracksApi.list().subscribe({
      next: (tracks) => {
        this.tracks.set(tracks);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(apiErrorMessage(err, 'Impossibile caricare la libreria'));
        this.loading.set(false);
      },
    });
  }

  onFileChange(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.uploadError.set(null);
    if (file && !file.name.toLowerCase().endsWith('.mp3')) {
      this.uploadError.set('Puoi caricare solo file .mp3');
      this.selectedFile.set(null);
      return;
    }
    this.selectedFile.set(file);
  }

  upload(): void {
    const file = this.selectedFile();
    if (!file) return;
    this.uploadError.set(null);
    this.uploadProgress.set(0);

    this.tracksApi.upload(file, this.title, this.artist).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.UploadProgress && event.total) {
          this.uploadProgress.set(Math.round((event.loaded / event.total) * 100));
        } else if (event.type === HttpEventType.Response && event.body) {
          this.tracks.update((list) => [event.body!, ...list]);
          this.resetUploadForm();
        }
      },
      error: (err) => {
        this.uploadError.set(apiErrorMessage(err, 'Caricamento non riuscito'));
        this.uploadProgress.set(null);
      },
    });
  }

  play(track: Track): void {
    const audio = this.audio()?.nativeElement;
    if (!audio) return;
    if (this.currentId() === track.id) {
      if (audio.paused) void audio.play();
      else audio.pause();
      return;
    }
    this.currentId.set(track.id);
    audio.src = this.tracksApi.streamUrl(track.id);
    void audio.play();
  }

  /** Passa al brano successivo (o precedente) della lista. */
  skip(step: 1 | -1): void {
    const list = this.tracks();
    if (!list.length) return;
    const index = list.findIndex((t) => t.id === this.currentId());
    const next = list[(index + step + list.length) % list.length];
    this.play(next);
  }

  onEnded(): void {
    if (this.tracks().length > 1) this.skip(1);
  }

  remove(track: Track): void {
    if (!confirm(`Eliminare "${track.title}"?`)) return;
    this.tracksApi.remove(track.id).subscribe({
      next: () => {
        if (this.currentId() === track.id) {
          const audio = this.audio()?.nativeElement;
          audio?.pause();
          audio?.removeAttribute('src');
          this.currentId.set(null);
        }
        this.tracks.update((list) => list.filter((t) => t.id !== track.id));
      },
      error: (err) => this.error.set(apiErrorMessage(err, 'Eliminazione non riuscita')),
    });
  }

  async logout(): Promise<void> {
    this.audio()?.nativeElement.pause();
    await this.auth.logout();
    await this.router.navigateByUrl('/login');
  }

  formatDuration(sec: number | null): string {
    if (sec == null) return '–';
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  formatSize(bytes: number): string {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  private resetUploadForm(): void {
    this.selectedFile.set(null);
    this.title = '';
    this.artist = '';
    this.uploadProgress.set(null);
    const input = this.fileInput()?.nativeElement;
    if (input) input.value = '';
  }
}
