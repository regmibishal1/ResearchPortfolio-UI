import { Component, ChangeDetectionStrategy, inject } from '@angular/core'
import { RouterModule } from '@angular/router'
import { SeoService, PERSON_ID, SITE_URL, paperSchema } from '../../services/seo.service'
import { SKILL_CATEGORIES } from '../../data/skills'
import { experienceLabel } from '../../data/experience'
import { CERTIFICATIONS, EDUCATION, EXPERIENCE } from '../../data/resume'
import { PAPERS, fileSize } from '../../data/projects'
import { IconComponent } from '../../shared/icon/icon.component'
import { ContactCardComponent } from '../../shared/contact-card/contact-card.component'

interface Stat {
  label: string
  value: string
}

@Component({
  selector: 'app-about',
  imports: [RouterModule, IconComponent, ContactCardComponent],
  templateUrl: './about.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './about.component.scss',
})
export class AboutComponent {
  constructor() {
    const seo = inject(SeoService)

    seo.setPage({
      title: 'About | Bishal Regmi',
      path: '/about',
      image: '/assets/og/about.jpg',
      description:
        'Learn about Bishal Regmi, an AWS-certified Senior Software Engineer and Data Scientist at T. Rowe Price, with degrees from UMBC and the University of Maryland.',
      breadcrumbs: [{ name: 'About', path: '/about' }],
      schema: [
        {
          '@type': 'ProfilePage',
          url: `${SITE_URL}/about`,
          name: 'About Bishal Regmi',
          mainEntity: { '@id': PERSON_ID },
        },
        ...PAPERS.map(paperSchema),
      ],
    })
  }

  /** Read as label and value pairs, e.g. "Experience: 5+ years". */
  stats: Stat[] = [
    { label: 'Experience', value: `${experienceLabel()} years` },
    { label: 'Certification', value: 'AWS Solutions Architect, Associate' },
    { label: 'Domain', value: 'Fintech' },
    { label: 'Education', value: "Master's & B.S." },
  ]

  bio = `I am a senior software engineer and data scientist with ${experienceLabel()} years at T. Rowe Price, where I build order and trading systems with C# and .NET, Python, React and AWS.

I led an order modeling refactor across 7 .NET microservices with no trading disruptions, drove the platform's move to a gRPC reference data service, and built a cash forecasting tool with Prophet for hundreds of accounts with billions in cash flows.

I have a B.S. in Computer Science from UMBC and an M.P.S. in Data Science & Analytics from the University of Maryland, College Park. The projects on this site are the same skills applied to problems I picked myself.`

  skillCategories = SKILL_CATEGORIES.map(({ name, skills }) => ({
    name,
    skills: skills.join(', '),
  }))

  certifications = CERTIFICATIONS
  education = EDUCATION
  experience = EXPERIENCE
  papers = PAPERS
  readonly fileSize = fileSize
}
