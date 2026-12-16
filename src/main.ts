import { bootstrapApplication } from '@angular/platform-browser'
import { appConfig } from './app/app.config'
import { AppComponent } from './app/app.component'
import { captureResetToken } from './app/pages/auth/reset-token'

// Before the app starts and before it makes any request.
captureResetToken()

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err))
