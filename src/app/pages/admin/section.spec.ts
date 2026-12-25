import { Subject } from 'rxjs'

import { Section } from './section'

describe('Section', () => {
  it('keeps the newest answer when an older one arrives late', () => {
    const section = new Section<string>()
    const first = new Subject<string>()
    const second = new Subject<string>()
    section.load(first)
    section.load(second)

    second.next('new')
    first.next('old')
    expect(section.data()).toBe('new')
    expect(section.loading()).toBeFalse()

    first.error(new Error('late failure'))
    expect(section.data()).toBe('new')
    expect(section.error()).toBe('')
  })

  it('drops old data when a reload fails', () => {
    const section = new Section<string>()
    const first = new Subject<string>()
    section.load(first)
    first.next('value')

    const second = new Subject<string>()
    section.load(second)
    second.error(new Error('down'))
    expect(section.data()).toBeNull()
    expect(section.error()).toBe('Something went wrong.')
  })
})
