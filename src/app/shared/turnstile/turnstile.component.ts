import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  InjectionToken,
  Injector,
  OnDestroy,
  PLATFORM_ID,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core'
import { isPlatformBrowser } from '@angular/common'

interface TurnstileApi {
  render(
    element: HTMLElement,
    options: {
      sitekey: string
      action?: string
      theme?: 'light' | 'dark' | 'auto'
      callback: (token: string) => void
      'expired-callback': () => void
      'error-callback': () => void
    }
  ): string
  reset(widgetId: string): void
  remove(widgetId: string): void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

/** Loads Cloudflare's Turnstile script once, the first time a form needs it. */
const LOAD_TURNSTILE = new InjectionToken<() => Promise<TurnstileApi>>('LOAD_TURNSTILE', {
  providedIn: 'root',
  factory: () => {
    let loading: Promise<TurnstileApi> | null = null
    return () => {
      loading ??= requestScript().catch((error: unknown) => {
        // Forget a failed attempt, so the next one asks for the script again.
        loading = null
        throw error
      })
      return loading
    }
  },
})

function requestScript(): Promise<TurnstileApi> {
  return new Promise<TurnstileApi>((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile)
    const script = document.createElement('script')
    const fail = (reason: string) => {
      script.remove()
      reject(new Error(reason))
    }
    script.src = SCRIPT_URL
    script.async = true
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : fail('Turnstile missing'))
    script.onerror = () => fail('Turnstile did not load')
    document.head.appendChild(script)
  })
}

/**
 * Cloudflare Turnstile, the bot check on the sign-in and forgot-password
 * forms. Emits the token to send with the form, or '' when it expires or
 * fails. Rendered only in the browser and only when a site key is set. When
 * its script cannot load, it says so and offers another try.
 */
@Component({
  selector: 'app-turnstile',
  templateUrl: './turnstile.component.html',
  styleUrl: './turnstile.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TurnstileComponent implements OnDestroy {
  readonly siteKey = input.required<string>()
  /** Cloudflare's name for the form, shown in its analytics. */
  readonly action = input<string>()
  readonly token = output<string>()

  /** The script could not load, so there is no check to complete. */
  readonly failed = signal(false)
  readonly retrying = signal(false)

  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box')
  private api?: TurnstileApi
  private widgetId?: string
  private destroyed = false
  private readonly injector = inject(Injector)
  private readonly loadApi = inject(LOAD_TURNSTILE)

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return
    afterNextRender(() => void this.load())
  }

  private async load(): Promise<void> {
    let api: TurnstileApi
    try {
      api = await this.loadApi()
    } catch {
      if (this.destroyed) return
      this.failed.set(true)
      this.token.emit('')
      return
    }
    if (this.destroyed) return
    this.api = api
    this.failed.set(false)
    this.widgetId = api.render(this.box().nativeElement, {
      sitekey: this.siteKey(),
      action: this.action(),
      theme: 'dark',
      callback: (token) => this.token.emit(token),
      'expired-callback': () => this.token.emit(''),
      'error-callback': () => this.token.emit(''),
    })
  }

  /** Asks for the script again. The button goes away when that works, so focus moves to the check. */
  async retry(): Promise<void> {
    if (this.retrying()) return
    this.retrying.set(true)
    await this.load()
    if (this.destroyed) return
    this.retrying.set(false)
    if (this.failed()) return
    afterNextRender(() => this.box().nativeElement.focus(), { injector: this.injector })
  }

  /** Tokens work once; call after each submit so the next one gets a fresh check. */
  reset(): void {
    if (this.api && this.widgetId) this.api.reset(this.widgetId)
    this.token.emit('')
  }

  ngOnDestroy(): void {
    this.destroyed = true
    if (this.api && this.widgetId) this.api.remove(this.widgetId)
  }
}
