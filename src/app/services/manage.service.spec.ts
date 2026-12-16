import { TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { environment } from '../../environments/environment'
import { ManageService } from './manage.service'

describe('ManageService', () => {
  let manage: ManageService
  let http: HttpTestingController

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    manage = TestBed.inject(ManageService)
    http = TestBed.inject(HttpTestingController)
  })

  afterEach(() => http.verify())

  it('deletes a user by body, so the username never appears in the URL', () => {
    let done = false
    manage.deleteUser('guest@example.test').subscribe(() => (done = true))

    const call = http.expectOne(`${environment.apiBaseUrl}/manage/users`)
    expect(call.request.method).toBe('DELETE')
    expect(call.request.body).toEqual({ username: 'guest@example.test' })
    expect(call.request.urlWithParams).not.toContain('guest')
    call.flush(null, { status: 204, statusText: 'No Content' })
    expect(done).toBeTrue()
  })
})
