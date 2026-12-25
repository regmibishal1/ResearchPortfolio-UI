import { Injector, afterNextRender } from '@angular/core'

/**
 * Moves keyboard focus to the first match inside `host` once the page has
 * redrawn. Swapping a button for another one removes the focused element, and
 * focus would otherwise fall back to the top of the document.
 */
export function focusAfterRender(host: HTMLElement, selector: string, injector: Injector): void {
  afterNextRender(() => host.querySelector<HTMLElement>(selector)?.focus(), { injector })
}
