import { provideZonelessChangeDetection } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { By } from '@angular/platform-browser'
import { HttpErrorResponse } from '@angular/common/http'
import { Subject, of, throwError } from 'rxjs'

import { AdminComponent } from './admin.component'
import { AdminAccountsComponent } from './admin-accounts/admin-accounts.component'
import { ApiHealth, ManageService, ResetLink } from '../../services/manage.service'
import { describeError } from './section'
import { ToastService } from '../../shared/toast/toast.service'

const inHalfAnHour = () => new Date(Date.now() + 30 * 60_000).toISOString()

const health: ApiHealth = {
  counting_since: 1_791_600_000,
  last_hour: { ok: 40, redirects: 0, client_errors: 3, server_errors: 1 },
  last_day: { ok: 900, redirects: 2, client_errors: 30, server_errors: 1 },
  hourly: Array.from({ length: 24 }, (_, i) => ({
    hour_start: 1_791_600_000 + i * 3600,
    ok: i,
    client_errors: 0,
    server_errors: i === 23 ? 1 : 0,
  })),
  busiest_routes: [{ route: '/worldcup/latest', requests: 500, server_errors: 0 }],
  recent_errors: [
    {
      at: 1_791_680_000,
      method: 'GET',
      route: '/stocks/latest',
      status: 503,
      ms: 4.2,
      request_id: 'abc123',
    },
  ],
}

describe('AdminComponent', () => {
  let fixture: ComponentFixture<AdminComponent>
  let el: HTMLElement
  let manage: jasmine.SpyObj<ManageService>

  beforeEach(() => {
    manage = jasmine.createSpyObj<ManageService>('ManageService', [
      'users',
      'allowedEmails',
      'registrationAttempts',
      'resetLink',
      'health',
      'worldCupRuns',
      'stocksRuns',
      'worldCupDiff',
      'allowEmail',
      'removeAllowedEmail',
      'unblock',
      'deleteRun',
      'deleteUser',
    ])
    manage.users.and.returnValue(
      of([
        {
          username: 'bishal',
          firstname: 'Bishal',
          lastname: 'Regmi',
          email: 'me@example.test',
          role: 'ADMIN',
          openSessions: 2,
        },
        {
          username: 'guest',
          firstname: 'Guest',
          lastname: 'User',
          email: 'guest@example.test',
          role: 'USER',
          openSessions: 0,
        },
      ])
    )
    manage.allowedEmails.and.returnValue(of([]))
    manage.registrationAttempts.and.returnValue(of([]))
    manage.health.and.returnValue(of(health))
    manage.resetLink.and.returnValue(
      of({ url: 'https://example.test/reset#token=x', expiresAt: inHalfAnHour() })
    )

    TestBed.configureTestingModule({
      imports: [AdminComponent],
      providers: [provideZonelessChangeDetection(), { provide: ManageService, useValue: manage }],
    })
    fixture = TestBed.createComponent(AdminComponent)
    fixture.detectChanges()
    el = fixture.nativeElement
  })

  const tab = (name: string) =>
    [...el.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
      (t) => t.textContent!.trim() === name
    )!

  const refreshPanel = (panel: string) => {
    el.querySelector<HTMLButtonElement>(panel + ' .panel-head button')!.click()
    fixture.detectChanges()
  }

  const accounts = (): AdminAccountsComponent =>
    fixture.debugElement.query(By.directive(AdminAccountsComponent)).componentInstance

  it('opens on accounts and lists every user with their open sessions', () => {
    expect(tab('Accounts').getAttribute('aria-selected')).toBe('true')
    const row = el.querySelector('tbody tr')!
    expect(row.textContent).toContain('bishal')
    expect(row.textContent).toContain('ADMIN')
    expect(manage.health).not.toHaveBeenCalled()
  })

  it('says the link was emailed instead of showing it', async () => {
    manage.resetLink.and.returnValue(of({ url: null, expiresAt: inHalfAnHour(), emailed: true }))
    ;[...el.querySelectorAll<HTMLButtonElement>('tbody button')]
      .find((b) => b.textContent!.includes('Create link'))!
      .click()
    await fixture.whenStable()
    fixture.detectChanges()
    expect(el.querySelector('.link-field')).toBeNull()
    expect(el.querySelector('tbody [role="status"]')!.textContent).toContain('Emailed to the user')
  })

  it('shows a reset link once one is created', async () => {
    const button = [...el.querySelectorAll<HTMLButtonElement>('tbody button')].find((b) =>
      b.textContent!.includes('Create link')
    )!
    button.click()
    await fixture.whenStable()
    fixture.detectChanges()
    const field = el.querySelector<HTMLInputElement>('.link-field')!
    expect(field.value).toBe('https://example.test/reset#token=x')
    expect(manage.resetLink).toHaveBeenCalledWith('guest')
  })

  describe('a reset link', () => {
    const linkButton = () =>
      [...el.querySelectorAll<HTMLButtonElement>('.reset-link button')].find((b) =>
        /for guest$/.test(b.textContent!.trim())
      )!
    const label = () => linkButton().textContent!.replace(/\s+/g, ' ').trim()

    it('is asked for once, however often the button is pressed', () => {
      const answer = new Subject<ResetLink>()
      manage.resetLink.and.returnValue(answer)
      linkButton().focus()
      linkButton().click()
      fixture.detectChanges()
      expect(label()).toBe('Creating... for guest')
      expect(linkButton().getAttribute('aria-disabled')).toBe('true')
      linkButton().click()
      expect(manage.resetLink).toHaveBeenCalledTimes(1)

      answer.next({ url: null, expiresAt: inHalfAnHour(), emailed: true })
      answer.complete()
      fixture.detectChanges()
      expect(label()).toBe('New link for guest')
      expect(document.activeElement).toBe(linkButton())
      linkButton().click()
      expect(manage.resetLink).toHaveBeenCalledTimes(2)
    })

    it('goes away when it expires', () => {
      jasmine.clock().install().mockDate(new Date())
      try {
        manage.resetLink.and.returnValue(
          of({ url: 'https://example.test/reset#token=x', expiresAt: inHalfAnHour() })
        )
        linkButton().click()
        jasmine.clock().tick(29 * 60_000)
        fixture.detectChanges()
        expect(el.querySelector('.link-field')).not.toBeNull()
        jasmine.clock().tick(60_000)
        fixture.detectChanges()
        expect(el.querySelector('.link-field')).toBeNull()
        expect(label()).toBe('Create link for guest')
      } finally {
        jasmine.clock().uninstall()
      }
    })

    it('goes away on Refresh, as it may have been used', () => {
      linkButton().click()
      fixture.detectChanges()
      expect(el.querySelector('.link-field')).not.toBeNull()
      el.querySelector<HTMLButtonElement>('.panel-head button')!.click()
      fixture.detectChanges()
      expect(el.querySelector('.link-field')).toBeNull()
    })

    it('can be asked for again after a failure', () => {
      manage.resetLink.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })))
      linkButton().click()
      fixture.detectChanges()
      expect(label()).toBe('Create link for guest')
      linkButton().click()
      expect(manage.resetLink).toHaveBeenCalledTimes(2)
    })

    it('shows for no user whose name is also a built-in property', () => {
      const guest = { firstname: 'A', lastname: 'B', email: 'a@example.test', role: 'USER' }
      manage.users.and.returnValue(of([{ ...guest, username: 'constructor', openSessions: 0 }]))
      accounts().refresh()
      fixture.detectChanges()
      expect(el.querySelector('.reset-link')!.textContent).toContain('Create link')
      expect(el.querySelector('.link-field')).toBeNull()
    })
  })

  it('offers no reset link for admin accounts', () => {
    const adminRow = [...el.querySelectorAll('tbody tr')].find((r) =>
      r.textContent!.includes('bishal')
    )!
    expect(adminRow.textContent).not.toContain('Create link')
    expect(adminRow.textContent).toContain('Admin token only')
  })

  it("shows the server's reason when a reset link is refused", () => {
    const toasts = TestBed.inject(ToastService)
    spyOn(toasts, 'show')
    manage.resetLink.and.returnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 403,
            error: {
              message: 'Reset links for admin accounts can only be created with the admin token.',
            },
          })
      )
    )
    accounts().createResetLink('bishal')
    expect(toasts.show).toHaveBeenCalledWith(
      'Reset links for admin accounts can only be created with the admin token.',
      6000
    )
  })

  it('deletes a user only after it is confirmed, then reloads the list', () => {
    const toasts = TestBed.inject(ToastService)
    spyOn(toasts, 'show')
    manage.deleteUser.and.returnValue(of(undefined))
    const guestRow = () =>
      [...el.querySelectorAll('tbody tr')].find((r) => r.textContent!.includes('guest@'))!
    const deleteButton = () =>
      [...guestRow().querySelectorAll<HTMLButtonElement>('button')].find((b) =>
        b.textContent!.trim().startsWith('Delete')
      )!

    deleteButton().click()
    fixture.detectChanges()
    expect(manage.deleteUser).not.toHaveBeenCalled()
    expect(guestRow().querySelector('.confirm-text')!.textContent).toContain('Delete permanently?')
    expect(guestRow().querySelector('.confirm')!.getAttribute('aria-label')).toBe('Delete guest?')
    expect(el.querySelectorAll('.confirm').length).toBe(1)

    guestRow().querySelector<HTMLButtonElement>('.confirm .btn-secondary')!.click()
    fixture.detectChanges()
    expect(el.querySelector('.confirm')).toBeNull()
    expect(manage.deleteUser).not.toHaveBeenCalled()

    deleteButton().click()
    fixture.detectChanges()
    guestRow().querySelector<HTMLButtonElement>('.confirm .btn-danger')!.click()
    fixture.detectChanges()
    expect(manage.deleteUser).toHaveBeenCalledOnceWith('guest')
    expect(manage.users).toHaveBeenCalledTimes(2)
    expect(toasts.show).toHaveBeenCalledWith('Deleted guest.')
    expect(el.querySelector('.confirm')).toBeNull()
  })

  it('offers no delete for an admin account', () => {
    const adminRow = [...el.querySelectorAll('tbody tr')].find((r) =>
      r.textContent!.includes('bishal')
    )!
    const buttons = [...adminRow.querySelectorAll('button')].map((b) => b.textContent!.trim())
    expect(buttons.some((t) => t.startsWith('Delete'))).toBeFalse()
    expect(adminRow.textContent).toContain('Change the role first')
  })

  it("keeps the user and shows the server's reason when a delete is refused", () => {
    const toasts = TestBed.inject(ToastService)
    spyOn(toasts, 'show')
    manage.deleteUser.and.returnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { message: 'You cannot delete your own account.' },
          })
      )
    )
    accounts().askDeleteUser('guest')
    accounts().deleteUser('guest')
    fixture.detectChanges()
    expect(toasts.show).toHaveBeenCalledWith('You cannot delete your own account.', 6000)
    expect(manage.users).toHaveBeenCalledTimes(1)
    expect(accounts().deletingUser()).toBeFalse()
    expect(el.querySelector('.confirm .btn-danger')).not.toBeNull()
  })

  it('loads API health only when its tab opens, with server errors listed', async () => {
    tab('API health').click()
    await fixture.whenStable()
    fixture.detectChanges()
    expect(manage.health).toHaveBeenCalledTimes(1)
    expect(el.querySelector('.bars')!.getAttribute('aria-label')).toContain('1 server errors')
    expect(el.textContent).toContain('/stocks/latest')
    expect(el.textContent).toContain('abc123')
  })

  it('compares the latest snapshot with the one before, even after the runs tab loaded them', async () => {
    const run = (id: number, date: string) => ({
      id,
      as_of_date: date,
      label: null,
      n_simulations: 2000000,
      n_played_matches_locked: 0,
      run_timestamp_utc: date + 'T12:00:00Z',
      teams: 48,
    })
    manage.worldCupRuns.and.returnValue(of({ runs: [run(2, '2026-07-19'), run(1, '2026-07-18')] }))
    manage.stocksRuns.and.returnValue(of({ runs: [] }))
    manage.worldCupDiff.and.returnValue(
      of({ before: run(1, '2026-07-18'), after: run(2, '2026-07-19'), teams: [] })
    )
    tab('Data runs').click()
    await fixture.whenStable()
    fixture.detectChanges()
    tab('Snapshot diff').click()
    await fixture.whenStable()
    fixture.detectChanges()
    expect(manage.worldCupDiff).toHaveBeenCalledWith(1, 2)
  })

  it('keeps a tab and its data while another tab is open', async () => {
    tab('API health').click()
    await fixture.whenStable()
    fixture.detectChanges()
    const panel = (id: string) => el.querySelector<HTMLElement>('#admin-panel-' + id)
    expect(panel('accounts')!.hidden).toBeTrue()
    expect(panel('health')!.hidden).toBeFalse()
    expect(panel('runs')).toBeNull()

    tab('Accounts').click()
    fixture.detectChanges()
    expect(panel('accounts')!.hidden).toBeFalse()
    expect(panel('health')!.hidden).toBeTrue()
    expect(manage.users).toHaveBeenCalledTimes(1)
  })

  it('moves the diff to the newest two left when one of its snapshots is deleted', async () => {
    const run = (id: number, date: string) => ({
      id,
      as_of_date: date,
      label: null,
      n_simulations: 2000000,
      n_played_matches_locked: 0,
      run_timestamp_utc: date + 'T12:00:00Z',
      teams: 48,
    })
    const runs = [run(3, '2026-07-19'), run(2, '2026-07-18'), run(1, '2026-07-17')]
    manage.worldCupRuns.and.returnValue(of({ runs }))
    manage.stocksRuns.and.returnValue(of({ runs: [] }))
    manage.worldCupDiff.and.returnValue(of({ before: runs[1], after: runs[0], teams: [] }))
    manage.deleteRun.and.returnValue(of(undefined))
    tab('Snapshot diff').click()
    await fixture.whenStable()
    fixture.detectChanges()
    const diffTable = () => el.querySelector('[aria-label="Changes by team"]')
    expect(diffTable()).not.toBeNull()
    expect(manage.worldCupDiff).toHaveBeenCalledOnceWith(2, 3)

    const deleteRow = (index: number) => {
      const row = () => el.querySelectorAll('[aria-label="World Cup snapshots"] tbody tr')[index]
      row().querySelector('button')!.click()
      fixture.detectChanges()
      row().querySelector<HTMLButtonElement>('.btn-danger')!.click()
      fixture.detectChanges()
    }
    tab('Data runs').click()
    await fixture.whenStable()
    fixture.detectChanges()
    deleteRow(2)
    expect(diffTable()).not.toBeNull()
    deleteRow(0)
    expect(manage.deleteRun).toHaveBeenCalledWith('worldcup', 3)
    // The diff moves on to the newest two that are left.
    expect(manage.worldCupDiff.calls.mostRecent().args).toEqual([1, 2])
    expect(diffTable()).not.toBeNull()
  })

  it('leaves the diff empty, with Compare off, when too few snapshots are left', async () => {
    spyOn(TestBed.inject(ToastService), 'show')
    const run = (id: number, date: string) => ({
      id,
      as_of_date: date,
      label: null,
      n_simulations: 2000000,
      n_played_matches_locked: 0,
      run_timestamp_utc: date + 'T12:00:00Z',
      teams: 48,
    })
    const runs = [run(2, '2026-07-19'), run(1, '2026-07-18')]
    manage.worldCupRuns.and.returnValue(of({ runs }))
    manage.stocksRuns.and.returnValue(of({ runs: [] }))
    manage.worldCupDiff.and.returnValue(of({ before: runs[1], after: runs[0], teams: [] }))
    manage.deleteRun.and.callFake(() => {
      manage.worldCupRuns.and.returnValue(of({ runs: [runs[1]] }))
      return of(undefined)
    })
    tab('Snapshot diff').click()
    await fixture.whenStable()
    fixture.detectChanges()
    const compare = () =>
      el.querySelector<HTMLButtonElement>('#admin-panel-diff button[type="submit"]')!
    expect(compare().disabled).toBeFalse()

    tab('Data runs').click()
    await fixture.whenStable()
    fixture.detectChanges()
    const row = el.querySelector('[aria-label="World Cup snapshots"] tbody tr')!
    row.querySelector('button')!.click()
    fixture.detectChanges()
    el.querySelector<HTMLButtonElement>('.confirm .btn-danger')!.click()
    fixture.detectChanges()

    expect(manage.worldCupDiff).toHaveBeenCalledTimes(1)
    expect(el.querySelector('[aria-label="Changes by team"]')).toBeNull()
    expect(compare().disabled).toBeTrue()
    expect(el.querySelector('#admin-panel-diff')!.textContent).toContain('needs two snapshots')
  })

  it('loads the snapshots again from the diff tab after a failure', async () => {
    const run = (id: number, date: string) => ({
      id,
      as_of_date: date,
      label: null,
      n_simulations: 2000000,
      n_played_matches_locked: 0,
      run_timestamp_utc: date + 'T12:00:00Z',
      teams: 48,
    })
    const runs = [run(3, '2026-07-19'), run(2, '2026-07-18'), run(1, '2026-07-17')]
    manage.worldCupRuns.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })))
    manage.stocksRuns.and.returnValue(of({ runs: [] }))
    manage.worldCupDiff.and.returnValue(of({ before: runs[1], after: runs[0], teams: [] }))
    tab('Snapshot diff').click()
    fixture.detectChanges()
    const panel = () => el.querySelector('#admin-panel-diff')!
    expect(panel().querySelector('[role="alert"]')!.textContent).toContain('Could not reach')

    manage.worldCupRuns.and.returnValue(of({ runs }))
    refreshPanel('#admin-panel-diff')
    expect(panel().querySelector('[role="alert"]')).toBeNull()
    expect(manage.worldCupDiff.calls.allArgs()).toEqual([[2, 3]])

    // The newest one was deleted from another tab: compare what is left.
    manage.worldCupRuns.and.returnValue(of({ runs: runs.slice(1) }))
    manage.worldCupDiff.calls.reset()
    refreshPanel('#admin-panel-diff')
    expect(manage.worldCupDiff.calls.mostRecent().args).toEqual([1, 2])
  })

  it('still picks two snapshots when the runs tab asks for the list again meanwhile', () => {
    const answers = [new Subject<{ runs: never[] }>(), new Subject<{ runs: never[] }>()]
    manage.worldCupRuns.and.returnValues(...answers)
    manage.stocksRuns.and.returnValue(of({ runs: [] }))
    manage.worldCupDiff.and.returnValue(new Subject())
    tab('Snapshot diff').click()
    fixture.detectChanges()
    tab('Data runs').click()
    fixture.detectChanges()
    const runs = [{ id: 2 }, { id: 1 }] as never[]
    answers[0].next({ runs })
    expect(manage.worldCupDiff).not.toHaveBeenCalled()
    answers[1].next({ runs })
    expect(manage.worldCupDiff).toHaveBeenCalledOnceWith(1, 2)
  })

  it('drops the error line once the snapshot list loads on a second try', async () => {
    const run = {
      id: 5,
      as_of_date: '2026-07-04',
      label: null,
      n_simulations: 2000000,
      n_played_matches_locked: 80,
      run_timestamp_utc: '2026-07-04T12:00:00Z',
      teams: 48,
    }
    manage.worldCupRuns.and.returnValues(
      throwError(() => new HttpErrorResponse({ status: 0 })),
      of({ runs: [run] })
    )
    manage.stocksRuns.and.returnValue(of({ runs: [] }))
    tab('Data runs').click()
    await fixture.whenStable()
    fixture.detectChanges()
    const alert = () => el.querySelector('#admin-panel-runs [role="alert"]')
    expect(alert()!.textContent).toContain('Could not reach the server.')

    tab('Snapshot diff').click()
    await fixture.whenStable()
    fixture.detectChanges()
    tab('Data runs').click()
    fixture.detectChanges()
    expect(alert()).toBeNull()
    expect(el.querySelector('[aria-label="World Cup snapshots"] tbody tr')).not.toBeNull()
  })

  it('reloads only the open tab on Refresh', async () => {
    const refresh = (panel: string) =>
      [...el.querySelectorAll<HTMLButtonElement>('#admin-panel-' + panel + ' button')]
        .find((b) => b.textContent!.trim() === 'Refresh')!
        .click()
    manage.worldCupRuns.and.returnValue(of({ runs: [] }))
    manage.stocksRuns.and.returnValue(of({ runs: [] }))

    refresh('accounts')
    expect(manage.users).toHaveBeenCalledTimes(2)
    expect(manage.allowedEmails).toHaveBeenCalledTimes(2)
    expect(manage.registrationAttempts).toHaveBeenCalledTimes(2)

    tab('API health').click()
    await fixture.whenStable()
    fixture.detectChanges()
    refresh('health')
    expect(manage.health).toHaveBeenCalledTimes(2)

    tab('Data runs').click()
    await fixture.whenStable()
    fixture.detectChanges()
    refresh('runs')
    expect(manage.worldCupRuns).toHaveBeenCalledTimes(2)
    expect(manage.stocksRuns).toHaveBeenCalledTimes(2)
    expect(manage.users).toHaveBeenCalledTimes(2)
  })

  it('moves between tabs with the arrow keys', async () => {
    tab('Accounts').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
    )
    await fixture.whenStable()
    fixture.detectChanges()
    expect(tab('API health').getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(tab('API health'))
    expect(manage.health).toHaveBeenCalledTimes(1)

    tab('API health').dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
    fixture.detectChanges()
    expect(tab('Accounts').getAttribute('aria-selected')).toBe('true')
    expect(manage.health).toHaveBeenCalledTimes(1)
  })

  it('scrolls a tab back to the start of its tables when it is left', async () => {
    const table = el.querySelector<HTMLElement>('#admin-panel-accounts .table-scroll')!
    const scrollTo = spyOn(table, 'scrollTo') as jasmine.Spy
    tab('API health').click()
    await fixture.whenStable()
    fixture.detectChanges()
    expect(scrollTo).toHaveBeenCalledOnceWith({ left: 0, top: 0, behavior: 'instant' })
  })

  it('keeps keyboard focus on the delete buttons as they swap', async () => {
    manage.deleteUser.and.returnValue(of(undefined))
    spyOn(TestBed.inject(ToastService), 'show')
    const deleteGuest = () => el.querySelector<HTMLButtonElement>('[data-delete="guest"]')!
    deleteGuest().click()
    await fixture.whenStable()
    fixture.detectChanges()
    const cancel = el.querySelector<HTMLButtonElement>('.confirm .btn-secondary')!
    expect(document.activeElement).toBe(cancel)

    cancel.click()
    await fixture.whenStable()
    fixture.detectChanges()
    expect(document.activeElement).toBe(deleteGuest())

    deleteGuest().click()
    await fixture.whenStable()
    fixture.detectChanges()
    el.querySelector<HTMLButtonElement>('.confirm .btn-danger')!.click()
    await fixture.whenStable()
    fixture.detectChanges()
    expect(manage.deleteUser).toHaveBeenCalledOnceWith('guest')
    expect(document.activeElement).toBe(el.querySelector('[data-users]'))
  })

  it('deletes a run only after it is confirmed, then reloads the list', async () => {
    const run = {
      id: 5,
      as_of_date: '2026-07-04',
      label: null,
      n_simulations: 2000000,
      n_played_matches_locked: 80,
      run_timestamp_utc: '2026-07-04T12:00:00Z',
      teams: 48,
    }
    manage.worldCupRuns.and.returnValue(of({ runs: [run] }))
    manage.stocksRuns.and.returnValue(of({ runs: [] }))
    manage.deleteRun.and.returnValue(of(undefined))
    tab('Data runs').click()
    await fixture.whenStable()
    fixture.detectChanges()

    const deleteButton = () =>
      [...el.querySelectorAll<HTMLButtonElement>('[aria-label="World Cup snapshots"] button')].find(
        (b) => b.textContent!.trim().startsWith('Delete')
      )!
    deleteButton().click()
    fixture.detectChanges()
    expect(manage.deleteRun).not.toHaveBeenCalled()
    expect(el.querySelector('.confirm-text')!.textContent).toContain('Delete permanently?')

    el.querySelector<HTMLButtonElement>('.confirm .btn-secondary')!.click()
    fixture.detectChanges()
    expect(el.querySelector('.confirm')).toBeNull()

    deleteButton().click()
    fixture.detectChanges()
    el.querySelector<HTMLButtonElement>('.confirm .btn-danger')!.click()
    fixture.detectChanges()
    expect(manage.deleteRun).toHaveBeenCalledOnceWith('worldcup', 5)
    expect(manage.worldCupRuns).toHaveBeenCalledTimes(2)
  })

  it('says plainly when the server refuses', async () => {
    manage.health.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 403, statusText: 'Forbidden' }))
    )
    tab('API health').click()
    await fixture.whenStable()
    fixture.detectChanges()
    expect(el.querySelector('[role="alert"]')!.textContent).toContain(
      'This needs an admin account.'
    )
  })

  it('names an outdated API key as the reason, not the account', () => {
    const refused = (error: unknown) => describeError(new HttpErrorResponse({ status: 403, error }))
    expect(refused({ detail: 'Invalid API key' })).toBe('Invalid API key')
    expect(refused(null)).toBe('This needs an admin account.')
    expect(refused({ detail: [{ msg: 'x' }] })).toBe('This needs an admin account.')
  })

  it('shows the server reason when a run delete is switched off', async () => {
    const run = {
      id: 5,
      as_of_date: '2026-07-04',
      label: null,
      n_simulations: 2000000,
      n_played_matches_locked: 80,
      run_timestamp_utc: '2026-07-04T12:00:00Z',
      teams: 48,
    }
    manage.worldCupRuns.and.returnValue(of({ runs: [run] }))
    manage.stocksRuns.and.returnValue(of({ runs: [] }))
    const reason = 'Changing this data is switched off on this server; nothing was changed.'
    manage.deleteRun.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 503, error: { detail: reason } }))
    )
    const toasts = TestBed.inject(ToastService)
    spyOn(toasts, 'show')
    tab('Data runs').click()
    await fixture.whenStable()
    fixture.detectChanges()
    ;[...el.querySelectorAll<HTMLButtonElement>('[aria-label="World Cup snapshots"] button')]
      .find((b) => b.textContent!.trim().startsWith('Delete'))!
      .click()
    fixture.detectChanges()
    el.querySelector<HTMLButtonElement>('.confirm .btn-danger')!.click()
    fixture.detectChanges()
    expect(toasts.show).toHaveBeenCalledWith(reason, 6000)
  })

  it('falls back to a plain message for a 503 without a reason', async () => {
    manage.health.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 503, statusText: 'Service Unavailable' }))
    )
    tab('API health').click()
    await fixture.whenStable()
    fixture.detectChanges()
    expect(el.querySelector('[role="alert"]')!.textContent).toContain(
      'The database is not available right now.'
    )
  })
})
