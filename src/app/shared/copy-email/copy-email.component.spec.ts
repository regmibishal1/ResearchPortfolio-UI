import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks, tick } from '@angular/core/testing'

import { CopyEmailComponent } from './copy-email.component'

describe('CopyEmailComponent', () => {
  let fixture: ComponentFixture<CopyEmailComponent>
  let el: HTMLElement

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CopyEmailComponent] }).compileComponents()
    fixture = TestBed.createComponent(CopyEmailComponent)
    fixture.detectChanges()
    el = fixture.nativeElement
  })

  it('copies the contact address and announces it, then resets', fakeAsync(() => {
    const write = spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve())
    el.querySelector('button')!.click()
    flushMicrotasks()
    fixture.detectChanges()

    expect(write).toHaveBeenCalledWith('contact@bishalregmi.com')
    expect(el.querySelector('button')!.textContent!.trim()).toBe('Copied')
    expect(el.querySelector('[aria-live]')!.textContent).toContain('copied')

    tick(4000)
    fixture.detectChanges()
    expect(el.querySelector('button')!.textContent!.trim()).toBe('Copy email')
    expect(el.querySelector('[aria-live]')!.textContent!.trim()).toBe('')
  }))

  it('shows the address, and keeps it, when the clipboard is blocked', fakeAsync(() => {
    const write = spyOn(navigator.clipboard, 'writeText').and.rejectWith(new Error('denied'))
    el.querySelector('button')!.click()
    flushMicrotasks()
    fixture.detectChanges()

    expect(el.querySelector('button')!.textContent!.trim()).toBe('Copy email')
    tick(4000)
    fixture.detectChanges()
    const message = el.querySelector('[aria-live]')!
    expect(message.textContent).toContain('contact@bishalregmi.com')
    expect(message.classList).not.toContain('visually-hidden')

    write.and.resolveTo()
    el.querySelector('button')!.click()
    flushMicrotasks()
    fixture.detectChanges()
    expect(message.classList).toContain('visually-hidden')
    expect(el.querySelector('button')!.textContent!.trim()).toBe('Copied')
    tick(4000)
  }))
})
