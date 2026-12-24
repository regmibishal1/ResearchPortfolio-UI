import { Component, ChangeDetectionStrategy, inject } from '@angular/core'
import { RouterModule } from '@angular/router'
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
  readonly contact = CONTACT
  readonly experience = EXPERIENCE
  readonly education = EDUCATION
  readonly certifications = CERTIFICATIONS
  readonly skillCategories = SKILL_CATEGORIES
  readonly pdf = `/${RESUME_PDF}`
  readonly projects: Project[] = PROJECTS.filter((p) => p.resume)

  /** The other projects on the site, minus proposals, linked when they used the picked skill. */
  private readonly otherProjects = PROJECTS.filter((p) => !p.resume && p.status !== 'proposal')

  /** Skills used somewhere in the work, so each one finds something. */
  readonly filterSkills: string[] = SKILL_CATEGORIES.flatMap((c) => c.skills).filter(
    (skill) =>
      EXPERIENCE.some((job) => job.points.some((p) => p.skills.includes(skill))) ||
      [...this.projects, ...this.otherProjects].some((p) => projectUses(p, skill))
  )

  selected: string | null = null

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

  toggle(skill: string): void {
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

  /** Read out when the filter changes. */
  get status(): string {
    if (!this.selected) return ''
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
