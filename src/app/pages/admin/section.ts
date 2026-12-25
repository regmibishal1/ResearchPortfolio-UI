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

  load(source: Observable<T>): void {
    const id = ++this.latest
    this.loading.set(true)
    this.error.set('')
    source.subscribe({
      next: (value) => {
        if (id !== this.latest) return
        this.data.set(value)
        this.loading.set(false)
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

/** A readable message for a failed request. Uses the server's own message when there is one, except for a 403. */
export function describeError(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Could not reach the server.'
    if (err.status === 403) return 'This needs an admin account.'
    // A 503 may carry its own reason, such as data changes being switched
    // off on the server; show that rather than a guess.
    const message = err.error?.message ?? err.error?.detail
    if (typeof message === 'string' && message.trim()) return message
    if (err.status === 503) return 'The database is not available right now.'
    return `The server answered ${err.status}.`
  }
  return 'Something went wrong.'
}
