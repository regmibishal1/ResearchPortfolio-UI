import { Component, ChangeDetectionStrategy, ElementRef, inject } from '@angular/core'
import { ActivatedRoute, RouterModule } from '@angular/router'
import { SeoService } from '../../services/seo.service'
import {
  CERTIFICATIONS,
  CONTACT,
  EDUCATION,
  EXPERIENCE,
  RESUME_PDF,
  WorkPoint,
} from '../../data/resume'
import { SKILL_CATEGORIES } from '../../data/skills'
import { PROJECTS, Project } from '../../data/projects'
import { IconComponent } from '../../shared/icon/icon.component'
import { CopyEmailComponent } from '../../shared/copy-email/copy-email.component'

/** Whether a project tag names the skill, e.g. "Java Spring Boot" names both Java and Spring Boot. */
function tagNames(tag: string, skill: string): boolean {
  const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // Whole words, so "Java" does not match "JavaScript".
  return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`).test(tag.toLowerCase())
}

function projectUses(project: Project, skill: string): boolean {
  return !!project.skills?.includes(skill) || project.tags.some((tag) => tagNames(tag, skill))
}

@Component({
  selector: 'app-resume',
  imports: [RouterModule, IconComponent, CopyEmailComponent],
  templateUrl: './resume.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './resume.component.scss',
})
export class ResumeComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef)

  readonly contact = CONTACT
  readonly experience = EXPERIENCE
  readonly education = EDUCATION
  readonly certifications = CERTIFICATIONS
  readonly skillCategories = SKILL_CATEGORIES
  readonly pdf = `/${RESUME_PDF}`
  readonly projects: Project[] = PROJECTS.filter((p) => p.resume)

  /** The other projects on the site, minus proposals, linked when they used the picked skill. */
  private readonly otherProjects = PROJECTS.filter((p) => !p.resume && p.status !== 'proposal')

  /** The skill picker's tabs, with only the skills used somewhere in the work. */
  readonly skillTabs = SKILL_CATEGORIES.map((category) => ({
    label: category.shortName,
    skills: category.skills.filter((skill) => this.isUsed(skill)),
  })).filter((tab) => tab.skills.length)

  activeTab = this.skillTabs[0]
  selected: string | null = null

  /**
   * Starts folded on phones, except from a link that points at the picker.
   * Wider screens always show it (see the styles).
   */
  pickerOpen = inject(ActivatedRoute).snapshot.fragment === 'filter-title'

  togglePicker(): void {
    this.pickerOpen = !this.pickerOpen
  }

  constructor() {
    inject(SeoService).setPage({
      title: 'R\u00e9sum\u00e9 | Bishal Regmi',
      path: '/resume',
      image: '/assets/og/resume.jpg',
      description:
        'Resume of Bishal Regmi, Senior Software Engineer and Data Scientist at T. Rowe Price: experience, projects, education and skills, with a PDF to download.',
      breadcrumbs: [{ name: 'R\u00e9sum\u00e9', path: '/resume' }],
    })
  }

  private isUsed(skill: string): boolean {
    return (
      EXPERIENCE.some((job) => job.points.some((p) => p.skills.includes(skill))) ||
      [...this.projects, ...this.otherProjects].some((p) => projectUses(p, skill))
    )
  }

  /** Arrow keys, Home and End move between tabs, as in a native tab list. */
  onTabKeydown(event: KeyboardEvent, index: number): void {
    const last = this.skillTabs.length - 1
    const next: Record<string, number> = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }
    if (!(event.key in next)) return
    event.preventDefault()
    this.activeTab = this.skillTabs[next[event.key]]
    document.getElementById(`skill-tab-${next[event.key]}`)?.focus()
  }

  /** Clearing removes the button that was pressed, so focus moves to the open tab. */
  clear(): void {
    this.pickerOpen = true
    this.selected = null
    document.getElementById(`skill-tab-${this.skillTabs.indexOf(this.activeTab)}`)?.focus()
  }

  /** Whether anything on the page itself is highlighted for the picked skill. */
  get hasMatch(): boolean {
    return (
      this.experience.some((job) => job.points.some((p) => this.pointMatches(p))) ||
      this.projects.some((p) => this.projectMatches(p))
    )
  }

  /**
   * Brings the first highlighted line into view and moves focus to it. Picking
   * a skill does not scroll by itself, so people can keep trying others.
   */
  showFirstMatch(): void {
    const match = this.host.nativeElement.querySelector<HTMLElement>('.match')
    if (!match) return
    match.setAttribute('tabindex', '-1')
    match.focus({ preventScroll: true })
    match.scrollIntoView({ block: 'center' })
  }

  /** Unpicking a skill leaves the picker open, so another can be tried. */
  toggle(skill: string): void {
    this.pickerOpen = true
    this.selected = this.selected === skill ? null : skill
  }

  pointMatches(point: WorkPoint): boolean {
    return !!this.selected && point.skills.includes(this.selected)
  }

  projectMatches(project: Project): boolean {
    return !!this.selected && projectUses(project, this.selected)
  }

  /** Projects that used the picked skill but are not on the resume itself. */
  get alsoUsedIn(): Project[] {
    return this.otherProjects.filter((p) => this.projectMatches(p))
  }

  /** What the picked skill found, or how to use the picker. Read out when it changes. */
  get status(): string {
    if (!this.selected) {
      return 'Pick a skill to see the work that used it, even where the text does not name it.'
    }
    const points = this.experience.flatMap((j) => j.points).filter((p) => this.pointMatches(p))
    const projects = this.projects.filter((p) => this.projectMatches(p))
    const parts = [
      points.length && `${points.length} experience point${points.length === 1 ? '' : 's'}`,
      projects.length && `${projects.length} selected project${projects.length === 1 ? '' : 's'}`,
    ].filter(Boolean)
    return parts.length
      ? `${this.selected}: highlighted in ${parts.join(' and ')}.`
      : `${this.selected}: used in other projects on this site.`
  }
}
