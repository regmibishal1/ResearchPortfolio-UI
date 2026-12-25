import { ChangeDetectorRef, Component, ChangeDetectionStrategy, inject } from '@angular/core'
import { DatePipe } from '@angular/common'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { ActivatedRoute, RouterModule } from '@angular/router'
import { PageNotFoundComponent } from '../page-not-found/page-not-found.component'
import { SeoService, PERSON_ID, SITE_URL, paperSchema } from '../../services/seo.service'
import { PROJECTS, Project, TYPE_LABEL, fileSize, statusText } from '../../data/projects'
import { IMAGE_SIZES } from '../../data/image-sizes'
import { BlogPost, POSTS } from '../../data/blog'
import { WorldCupSummaryComponent } from '../../shared/world-cup-summary/world-cup-summary.component'
import { MriExplorerComponent } from '../../shared/mri-explorer/mri-explorer.component'
import { EmpathyExplorerComponent } from '../../shared/empathy-explorer/empathy-explorer.component'
import { ZoomableImageComponent } from '../../shared/zoomable-image/zoomable-image.component'
import { ContactCardComponent } from '../../shared/contact-card/contact-card.component'
import { StatusBadgeComponent } from '../../shared/status-badge/status-badge.component'

/** The largest a notebook or report figure is shown on the page, in pixels. */
const FIGURE_MAX_WIDTH = 720
const FIGURE_MAX_HEIGHT = 480

@Component({
  selector: 'app-project-detail',
  imports: [
    PageNotFoundComponent,
    RouterModule,
    DatePipe,
    WorldCupSummaryComponent,
    MriExplorerComponent,
    EmpathyExplorerComponent,
    ZoomableImageComponent,
    StatusBadgeComponent,
    ContactCardComponent,
  ],
  templateUrl: './project-detail.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './project-detail.component.scss',
})
export class ProjectDetailComponent {
  private seo = inject(SeoService)
  private cdr = inject(ChangeDetectorRef)

  readonly typeLabel = TYPE_LABEL
  readonly statusLabel = statusText
  readonly fileSize = fileSize

  project: Project | null = null
  /** What the work achieved, or what it is, before anything else. */
  lede = ''
  /** The full description by paragraph; empty when it only repeats the lede. */
  overview: string[] = []
  /** Widest the image is shown; null leaves a product screenshot the page width. */
  figureWidth: number | null = null
  /** Blog posts about the project, newest first. */
  posts: BlogPost[] = []
  /** Neighbors in the Projects list order, for the links at the foot of the page. */
  previous: Project | null = null
  next: Project | null = null

  constructor() {
    // The component stays in place when the previous/next links change the
    // id, so it follows the parameter rather than reading it once.
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed())
      .subscribe((params) => {
        this.show(params.get('id'))
        this.cdr.markForCheck()
      })
  }

  isExternal(url: string): boolean {
    return /^https?:\/\//.test(url)
  }

  private show(id: string | null) {
    const index = PROJECTS.findIndex((p) => p.id === id)
    this.project = PROJECTS[index] ?? null
    this.previous = index > 0 ? PROJECTS[index - 1] : null
    this.next = index >= 0 && index < PROJECTS.length - 1 ? PROJECTS[index + 1] : null
    // An unknown slug shows the 404 page in place rather than redirecting,
    // so a broken link is visible instead of silently landing on the list.
    if (!this.project) return
    const { id: projectId, outcome, shortDescription, description } = this.project
    this.lede = outcome ?? shortDescription
    this.overview = description === this.lede ? [] : description.split('\n\n')
    this.figureWidth = figureWidth(this.project)
    this.posts = POSTS.filter((post) => post.relatedProject === projectId)
    const path = `/project/${this.project.id}`
    this.seo.setPage({
      title: `${this.project.title} | Bishal Regmi`,
      description: this.project.seoDescription ?? this.project.shortDescription,
      socialDescription: this.project.shortDescription,
      path,
      image: `/assets/og/project-${this.project.id}.jpg`,
      breadcrumbs: [
        { name: 'Projects', path: '/project' },
        { name: this.project.title, path },
      ],
      schema: [
        projectSchema(this.project, path),
        ...(this.project.paper
          ? [paperSchema({ ...this.project, paper: this.project.paper })]
          : []),
      ],
    })
  }
}

/**
 * Keeps a figure from a notebook or a report inside the reading column and
 * under a screen tall. The width is limited rather than the image, so
 * the enlarge button still knows the image is shown smaller than it is.
 */
function figureWidth(project: Project): number | null {
  const size = project.image ? IMAGE_SIZES[project.image] : undefined
  if (!size || project.type === 'product') return null
  const [width, height] = size
  return Math.min(width, FIGURE_MAX_WIDTH, Math.round((FIGURE_MAX_HEIGHT * width) / height))
}

// Projects with source code are described as SoftwareSourceCode so search
// engines can link the repository; reports and notebooks stay CreativeWork.
function projectSchema(project: Project, path: string): Record<string, unknown> {
  const repo = project.github ?? project.repoLinks?.[0]?.url
  return {
    '@type': repo ? 'SoftwareSourceCode' : 'CreativeWork',
    name: project.title,
    description: project.shortDescription,
    url: SITE_URL + path,
    keywords: project.tags.join(', '),
    author: { '@id': PERSON_ID },
    ...(project.image && { image: `${SITE_URL}/${project.image}` }),
    ...(repo && { codeRepository: repo }),
  }
}
