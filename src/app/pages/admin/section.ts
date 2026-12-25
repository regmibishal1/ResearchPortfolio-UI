import { HttpErrorResponse } from '@angular/common/http'
import { signal } from '@angular/core'
import { Observable } from 'rxjs'

/** One block of data on the page: null until loaded, with any error beside it. */
export class Section<T> {
  readonly data = signal<T | null>(null)
  readonly error = signal('')
  readonly loading = signal(false)
  /** Only the newest load may update the section; older answers are dropped. */
  private latest = 0

  /** Back to nothing loaded; an answer still on its way is dropped. */
  clear(): void {
    this.latest++
    this.data.set(null)
    this.error.set('')
    this.loading.set(false)
  }

  /** Loads the section again; `then` runs with the new data, unless a newer load took over. */
  load(source: Observable<T>, then?: (value: T) => void): void {
    const id = ++this.latest
    this.loading.set(true)
    this.error.set('')
    source.subscribe({
      next: (value) => {
        if (id !== this.latest) return
        this.data.set(value)
        this.loading.set(false)
        then?.(value)
      },
      error: (err: unknown) => {
        if (id !== this.latest) return
        // Old data under an error line would read as current.
        this.data.set(null)
        this.error.set(describeError(err))
        this.loading.set(false)
      },
    })
  }
}

/** A readable message for a failed request. Uses the server's own message when there is one. */
export function describeError(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Could not reach the server.'
    // The status alone can mislead: a 403 may be about the site's API key and
    // a 503 about data changes being switched off. Show the reason if it came.
    const message = err.error?.message ?? err.error?.detail
    if (typeof message === 'string' && message.trim()) return message
    if (err.status === 403) return 'This needs an admin account.'
    if (err.status === 503) return 'The database is not available right now.'
    return `The server answered ${err.status}.`
  }
  return 'Something went wrong.'
}
