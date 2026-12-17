import { TestBed } from '@angular/core/testing'
import { TurnstileComponent } from './turnstile.component'

type RenderOptions = Parameters<NonNullable<Window['turnstile']>['render']>[1]

describe('TurnstileComponent', () => {
  // The component loads the script once per page and keeps the API it
  // found, so every test goes through one stand-in that forwards to fresh spies.
  let api: { render: jasmine.Spy; reset: jasmine.Spy; remove: jasmine.Spy }
  window.turnstile = {
    render: (element, options) => api.render(element, options),
    reset: (id) => api.reset(id),
    remove: (id) => api.remove(id),
  }

  beforeEach(() => {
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

  it('resets the widget for the next submit and removes it when destroyed', async () => {
    const { fixture, tokens } = await create()
    fixture.componentInstance.reset()
    expect(api.reset).toHaveBeenCalledWith('widget-1')
    expect(tokens).toEqual([''])
    fixture.destroy()
    expect(api.remove).toHaveBeenCalledWith('widget-1')
  })
})
