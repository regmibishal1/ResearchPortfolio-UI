import { TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { environment } from '../../environments/environment'
import { ManageService } from './manage.service'

describe('ManageService', () => {
  let service: ManageService
  let http: HttpTestingController
  const base = `${environment.apiBaseUrl}/manage`

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    service = TestBed.inject(ManageService)
    http = TestBed.inject(HttpTestingController)
  })

  afterEach(() => http.verify())

  it('adds an allowed email with the address in the body', () => {
    service.allowEmail('new.person@example.test').subscribe()

    const req = http.expectOne(`${base}/allowed-emails`)
    expect(req.request.method).toBe('POST')
    expect(req.request.body).toEqual({ email: 'new.person@example.test' })
    req.flush({ email: 'new.person@example.test', addedAt: '2026-12-15T00:00:00Z' })
  })

  it('removes an allowed email with the address in the body, never in the URL', () => {
    let done = false
    service.removeAllowedEmail('old.person@example.test').subscribe(() => (done = true))

    const req = http.expectOne(`${base}/allowed-emails/remove`)
    expect(req.request.method).toBe('POST')
    expect(req.request.urlWithParams).not.toContain('old.person')
    expect(req.request.urlWithParams).not.toContain('@')
    expect(req.request.body).toEqual({ email: 'old.person@example.test' })
    req.flush(null, { status: 204, statusText: 'No Content' })
    expect(done).toBeTrue()
  })

  it('unblocks an address with the IP in the body, never in the URL', () => {
    let done = false
    service.unblock('203.0.113.7').subscribe(() => (done = true))

    const req = http.expectOne(`${base}/registration-attempts/unblock`)
    expect(req.request.method).toBe('POST')
    expect(req.request.urlWithParams).not.toContain('203.0.113.7')
    expect(req.request.body).toEqual({ ip: '203.0.113.7' })
    req.flush(null, { status: 204, statusText: 'No Content' })
    expect(done).toBeTrue()
  })

  it('asks for a reset link with the username in the body, never in the URL', () => {
    service.resetLink('guest@example.test').subscribe()
    const call = http.expectOne(`${base}/users/reset-link`)
    expect(call.request.method).toBe('POST')
    expect(call.request.body).toEqual({ username: 'guest@example.test' })
    expect(call.request.urlWithParams).not.toContain('guest')
    call.flush({ url: null, expiresAt: '2026-12-17T19:00:00Z', emailed: true })
  })

  it('deletes a user by body, so the username never appears in the URL', () => {
    let done = false
    service.deleteUser('guest@example.test').subscribe(() => (done = true))

    const call = http.expectOne(`${base}/users`)
    expect(call.request.method).toBe('DELETE')
    expect(call.request.body).toEqual({ username: 'guest@example.test' })
    expect(call.request.urlWithParams).not.toContain('guest')
    call.flush(null, { status: 204, statusText: 'No Content' })
    expect(done).toBeTrue()
  })
})
