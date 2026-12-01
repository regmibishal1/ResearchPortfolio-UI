import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { SeoService } from '../../services/seo.service'

@Component({
  selector: 'app-app-privacy',
  templateUrl: './app-privacy.component.html',
  styleUrl: './app-privacy.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppPrivacyComponent {
  constructor() {
    inject(SeoService).setPage({
      title: 'Privacy policy for the Lab and Brain Dump apps | Bishal Regmi',
      path: '/apps/privacy',
      description:
        'Privacy policy for Lab and Brain Dump, two personal Android apps by Bishal Regmi: what they send, where it goes and how to delete it.',
    })
  }
}
