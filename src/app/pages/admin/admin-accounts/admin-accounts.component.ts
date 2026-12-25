import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  inject,
  signal,
} from '@angular/core'
import { DatePipe } from '@angular/common'
import { FormsModule } from '@angular/forms'
import { HttpErrorResponse } from '@angular/common/http'
import {
  AllowedEmail,
  ManageService,
  RegistrationAttempt,
  ResetLink,
  UserSummary,
} from '../../../services/manage.service'
import { ToastService } from '../../../shared/toast/toast.service'
import { focusAfterRender } from '../focus'
import { Section, describeError } from '../section'
import { SectionStatusComponent } from '../section-status/section-status.component'

/** Users, the addresses allowed to register, and recent registration attempts. */
@Component({
  selector: 'app-admin-accounts',
  imports: [DatePipe, FormsModule, SectionStatusComponent],
  templateUrl: './admin-accounts.component.html',
  styleUrl: './admin-accounts.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAccountsComponent {
  private manage = inject(ManageService)
  private toasts = inject(ToastService)
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private injector = inject(Injector)

  readonly users = new Section<UserSummary[]>()
  readonly allowed = new Section<AllowedEmail[]>()
  readonly attempts = new Section<RegistrationAttempt[]>()

  readonly resetLinks = signal<Record<string, ResetLink>>({})
  readonly newEmail = signal('')

  constructor() {
    this.refresh()
  }

  refresh(): void {
    this.users.load(this.manage.users())
    this.allowed.load(this.manage.allowedEmails())
    this.attempts.load(this.manage.registrationAttempts())
  }

  // Admin accounts are refused here (403 with the reason); their links come
  // from the admin-token API only, so the table offers no button for them.
  createResetLink(username: string): void {
    this.manage.resetLink(username).subscribe({
      next: (link) => this.resetLinks.update((all) => ({ ...all, [username]: link })),
      error: (err: unknown) => {
        const reason = err instanceof HttpErrorResponse ? err.error?.message : undefined
        this.toasts.show(
          err instanceof HttpErrorResponse && err.status === 403 && typeof reason === 'string'
            ? reason
            : describeError(err),
          6000
        )
      },
    })
  }

  // Deleting a user asks first, in the row. The server refuses your own
  // account and the last admin (409 with the reason).
  readonly confirmingUser = signal<string | null>(null)
  readonly deletingUser = signal(false)

  // Focus follows the buttons: to Cancel when the question appears, back to
  // Delete when it is withdrawn, and to the table once the row is gone.
  askDeleteUser(username: string): void {
    this.confirmingUser.set(username)
    this.focus('.confirm .btn-secondary')
  }

  cancelDeleteUser(): void {
    const username = this.confirmingUser()
    this.confirmingUser.set(null)
    if (username) this.focus(`[data-delete="${CSS.escape(username)}"]`)
  }

  private focus(selector: string): void {
    focusAfterRender(this.host, selector, this.injector)
  }

  deleteUser(username: string): void {
    this.deletingUser.set(true)
    this.manage.deleteUser(username).subscribe({
      next: () => {
        this.deletingUser.set(false)
        this.confirmingUser.set(null)
        this.resetLinks.update((all) => {
          const rest = { ...all }
          delete rest[username]
          return rest
        })
        this.toasts.show(`Deleted ${username}.`)
        this.focus('[data-users]')
        this.users.load(this.manage.users())
      },
      error: (err: unknown) => {
        this.deletingUser.set(false)
        this.toasts.show(describeError(err), 6000)
      },
    })
  }

  async copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text)
      this.toasts.show('Copied.')
    } catch {
      this.toasts.show('Copy failed; select the link instead.', 6000)
    }
  }

  addEmail(): void {
    const email = this.newEmail().trim()
    if (!email) return
    this.manage.allowEmail(email).subscribe({
      next: () => {
        this.newEmail.set('')
        this.toasts.show(`${email} can now register.`)
        this.allowed.load(this.manage.allowedEmails())
      },
      error: (err: unknown) => this.toasts.show(describeError(err), 6000),
    })
  }

  removeEmail(email: string): void {
    this.manage.removeAllowedEmail(email).subscribe({
      next: () => this.allowed.load(this.manage.allowedEmails()),
      error: (err: unknown) => this.toasts.show(describeError(err), 6000),
    })
  }

  unblock(ip: string): void {
    this.manage.unblock(ip).subscribe({
      next: () => this.attempts.load(this.manage.registrationAttempts()),
      error: (err: unknown) => this.toasts.show(describeError(err), 6000),
    })
  }
}
