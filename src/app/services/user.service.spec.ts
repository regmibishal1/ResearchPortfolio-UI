import { TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { UserService } from './user.service'
import { environment } from '../../environments/environment'

describe('UserService', () => {
  const url = `${environment.apiBaseUrl}/user`
  let service: UserService
  let http: HttpTestingController

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    service = TestBed.inject(UserService)
    http = TestBed.inject(HttpTestingController)
  })

  afterEach(() => http.verify())

  it('reads the signed-in user from GET /user, with no id in the address', () => {
    service.getProfile().subscribe()
    const req = http.expectOne(url)
    expect(req.request.method).toBe('GET')
    expect(req.request.params.keys()).toEqual([])
    req.flush({})
  })

  it('changes the password with PATCH /user and hands back the new session', () => {
    const body = {
      currentPassword: 'old-password',
      newPassword: 'new-password',
      confirmationPassword: 'new-password',
    }
    let token = ''
    service.changePassword(body).subscribe((session) => (token = session.access_token))
    const req = http.expectOne(url)
    expect(req.request.method).toBe('PATCH')
    expect(req.request.body).toEqual(body)
    req.flush({ access_token: 'fresh' })
    expect(token).toBe('fresh')
  })
})
