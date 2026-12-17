import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { signal } from '@angular/core'
import { HttpErrorResponse } from '@angular/common/http'
import { of, throwError } from 'rxjs'

import { ProfileComponent } from './profile.component'
import { UserService } from '../../services/user.service'
import { AuthService } from '../auth/auth.service'
import { ToastService } from '../../shared/toast/toast.service'

describe('ProfileComponent', () => {
  const profile = {
    id: 1,
    firstname: 'Ada',
    lastname: 'Lovelace',
    email: 'ada@example.test',
    username: 'ada',
    role: 'USER',
  }

  function setup(user: Partial<Record<keyof UserService, jasmine.Spy>>) {
    const setSession = jasmine.createSpy('setSession')
    const show = jasmine.createSpy('show')
    TestBed.configureTestingModule({
      imports: [ProfileComponent],
      providers: [
        provideRouter([]),
        { provide: UserService, useValue: { getProfile: () => of(profile), ...user } },
        { provide: AuthService, useValue: { role: signal(null), setSession } },
        { provide: ToastService, useValue: { show } },
      ],
    })
    const fixture = TestBed.createComponent(ProfileComponent)
    fixture.detectChanges()
    return { fixture, component: fixture.componentInstance, setSession, show }
  }

  it('says when the profile could not be loaded and loads it again on request', () => {
    const getProfile = jasmine.createSpy('getProfile').and.returnValues(
      throwError(() => new Error('offline')),
      of(profile)
    )
    const { fixture } = setup({ getProfile })
    const el: HTMLElement = fixture.nativeElement

    const alert = el.querySelector('[role="alert"]')!
    expect(alert.textContent).toContain('Could not load your profile')

    alert.querySelector('button')!.click()
    fixture.detectChanges()
    expect(getProfile).toHaveBeenCalledTimes(2)
    expect(el.querySelector('[role="alert"]')).toBeNull()
    expect(el.textContent).toContain('Ada Lovelace')
  })

  describe('change password', () => {
    const fill = (component: ProfileComponent, next: string, confirm = next) =>
      (component.passwordForm = {
        currentPassword: 'old-password',
        newPassword: next,
        confirmationPassword: confirm,
      })

    it('sends nothing when the new passwords differ', () => {
      const changePassword = jasmine.createSpy('changePassword')
      const { component, show } = setup({ changePassword })
      fill(component, 'new-password-1', 'new-password-2')
      component.onChangePassword()
      expect(changePassword).not.toHaveBeenCalled()
      expect(show).toHaveBeenCalledWith('New passwords do not match.', 4000)
    })

    it('sends nothing when the new password is under 8 characters', () => {
      const changePassword = jasmine.createSpy('changePassword')
      const { component, show } = setup({ changePassword })
      fill(component, 'short')
      component.onChangePassword()
      expect(changePassword).not.toHaveBeenCalled()
      expect(show).toHaveBeenCalledWith('Password must be at least 8 characters.', 4000)
    })

    it('takes the new session from the answer and clears the form', () => {
      const changePassword = jasmine
        .createSpy('changePassword')
        .and.returnValue(of({ access_token: 'fresh' }))
      const { component, setSession, show } = setup({ changePassword })
      fill(component, 'new-password')
      component.onChangePassword()
      expect(changePassword).toHaveBeenCalledWith({
        currentPassword: 'old-password',
        newPassword: 'new-password',
        confirmationPassword: 'new-password',
      })
      expect(setSession).toHaveBeenCalledWith({ access_token: 'fresh' })
      expect(show).toHaveBeenCalledWith('Password changed. Other devices are signed out.', 6000)
      expect(component.passwordForm.newPassword).toBe('')
      expect(component.changingPassword).toBeFalse()
    })

    it('keeps the session when the answer has no token', () => {
      const changePassword = jasmine.createSpy('changePassword').and.returnValue(of(null))
      const { component, setSession } = setup({ changePassword })
      fill(component, 'new-password')
      component.onChangePassword()
      expect(setSession).not.toHaveBeenCalled()
    })

    it("shows the server's message on failure and keeps what was typed", () => {
      const changePassword = jasmine.createSpy('changePassword').and.returnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: { message: 'Current password is wrong.' },
            })
        )
      )
      const { component, setSession, show } = setup({ changePassword })
      fill(component, 'new-password')
      component.onChangePassword()
      expect(setSession).not.toHaveBeenCalled()
      expect(show).toHaveBeenCalledWith('Current password is wrong.', 5000)
      expect(component.passwordForm.newPassword).toBe('new-password')
      expect(component.changingPassword).toBeFalse()
    })
  })
})
