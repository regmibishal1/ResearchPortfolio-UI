import { TestBed } from '@angular/core/testing'
import { TurnstileComponent } from './turnstile.component'

type RenderOptions = Parameters<NonNullable<Window['turnstile']>['render']>[1]

describe('TurnstileComponent', () => {
  // Stands in for Cloudflare's script, forwarding to fresh spies.
  let api: { render: jasmine.Spy; reset: jasmine.Spy; remove: jasmine.Spy }
  const standIn: Window['turnstile'] = {
    render: (element, options) => api.render(element, options),
    reset: (id) => api.reset(id),
    remove: (id) => api.remove(id),
  }

  afterEach(() => {
    window.turnstile = undefined
  })

  beforeEach(() => {
    window.turnstile = standIn
    api = {
      render: jasmine.createSpy('render').and.returnValue('widget-1'),
      reset: jasmine.createSpy('reset'),
      remove: jasmine.createSpy('remove'),
    }
  })

  async function create() {
    const fixture = TestBed.createComponent(TurnstileComponent)
    fixture.componentRef.setInput('siteKey', 'site-key')
    fixture.componentRef.setInput('action', 'login')
    const tokens: string[] = []
    fixture.componentInstance.token.subscribe((t) => tokens.push(t))
    fixture.detectChanges()
    await fixture.whenStable()
    await new Promise((resolve) => setTimeout(resolve))
    const options = api.render.calls.mostRecent()?.args[1] as RenderOptions
    return { fixture, tokens, options }
  }

  it('renders the check with the site key and passes its token on', async () => {
    const { tokens, options } = await create()
    expect(api.render).toHaveBeenCalledTimes(1)
    expect(options.sitekey).toBe('site-key')
    expect(options.action).toBe('login')
    options.callback('cf-token')
    expect(tokens).toEqual(['cf-token'])
  })

  it('clears the token when the check expires or fails', async () => {
    const { tokens, options } = await create()
    options.callback('cf-token')
    options['expired-callback']()
    options.callback('cf-token-2')
    options['error-callback']()
    expect(tokens).toEqual(['cf-token', '', 'cf-token-2', ''])
  })

  it('says when the script could not load, and loads it again on request', async () => {
    window.turnstile = undefined
    // Catches the script tag, so nothing is fetched and the test decides the outcome.
    const scripts: HTMLScriptElement[] = []
    const append = document.head.appendChild.bind(document.head)
    spyOn(document.head, 'appendChild').and.callFake(<T extends Node>(node: T): T => {
      if (!(node instanceof HTMLScriptElement)) return append(node)
      scripts.push(node)
      return node
    })
    const { fixture, tokens } = await create()
    const el: HTMLElement = fixture.nativeElement
    const status = () => el.querySelector('[role="status"]')!.textContent!.trim()
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve))
      fixture.detectChanges()
      await fixture.whenStable()
    }
    expect(status()).toBe('')
    expect(el.querySelector('button')).toBeNull()

    scripts[0].onerror!('blocked')
    await settle()
    expect(status()).toContain('could not load')
    expect(tokens).toEqual([''])

    // Fails again: the message stays, with the button still there.
    el.querySelector('button')!.click()
    await settle()
    expect(scripts.length).toBe(2)
    expect(status()).toContain('Loading')
    scripts[1].onerror!('blocked')
    await settle()
    expect(status()).toContain('could not load')

    el.querySelector('button')!.click()
    await settle()
    window.turnstile = standIn
    scripts[2].onload!(new Event('load'))
    await settle()
    expect(api.render).toHaveBeenCalledTimes(1)
    expect(status()).toBe('')
    expect(el.querySelector('button')).toBeNull()
    expect(document.activeElement).toBe(el.querySelector('.turnstile'))
  })

  it('resets the widget for the next submit and removes it when destroyed', async () => {
    const { fixture, tokens } = await create()
    fixture.componentInstance.reset()
    expect(api.reset).toHaveBeenCalledWith('widget-1')
    expect(tokens).toEqual([''])
    fixture.destroy()
    expect(api.remove).toHaveBeenCalledWith('widget-1')
  })
})
