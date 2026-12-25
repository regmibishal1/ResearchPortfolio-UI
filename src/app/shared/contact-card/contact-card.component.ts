import { ChangeDetectionStrategy, Component } from '@angular/core'
import { CONTACT, RESUME_PDF } from '../../data/resume'
import { CopyEmailComponent } from '../copy-email/copy-email.component'
import { IconComponent } from '../icon/icon.component'

/** How to get in touch, shown at the end of Home, About and each case study. */
@Component({
  selector: 'app-contact-card',
  imports: [CopyEmailComponent, IconComponent],
  templateUrl: './contact-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './contact-card.component.scss',
})
export class ContactCardComponent {
  readonly contact = CONTACT
  readonly pdf = `/${RESUME_PDF}`

  readonly profiles = [
    { label: 'LinkedIn', icon: 'linkedin' as const, url: CONTACT.linkedin },
    { label: 'GitHub', icon: 'github' as const, url: CONTACT.github },
  ]
}
