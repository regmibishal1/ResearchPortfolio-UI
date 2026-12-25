import { Injectable, inject, signal } from '@angular/core'
import { ManageService, WorldCupDiff, WorldCupRunRow } from '../../services/manage.service'
import { Section, describeError } from './section'

/** A snapshot's name: its date, plus its label when it has one. */
export function runLabel(run: { as_of_date: string; label?: string | null }): string {
  return run.as_of_date + (run.label ? ` (${run.label})` : '')
}

/**
 * The World Cup snapshots, shared by the runs and diff tabs: the diff picks
 * from the same list, and a deleted run must not stay picked. Provided by the
 * admin page, so it lives as long as the page does.
 */
@Injectable()
export class Snapshots {
  private manage = inject(ManageService)

  readonly worldCup = new Section<{ runs: WorldCupRunRow[] }>()
  readonly diff = new Section<WorldCupDiff>()
  readonly before = signal<number | null>(null)
  readonly after = signal<number | null>(null)

  load(): void {
    this.worldCup.load(this.manage.worldCupRuns())
  }

  /** Compares the two newest snapshots, loading the list first if it is not there yet. */
  openDiff(): void {
    const loaded = this.worldCup.data()
    if (loaded) {
      this.pickDefault(loaded.runs)
      return
    }
    this.manage.worldCupRuns().subscribe({
      next: (value) => {
        this.worldCup.error.set('')
        this.worldCup.data.set(value)
        this.pickDefault(value.runs)
      },
      error: (err: unknown) => this.diff.error.set(describeError(err)),
    })
  }

  compare(): void {
    const before = this.before()
    const after = this.after()
    if (before === null || after === null) return
    this.diff.load(this.manage.worldCupDiff(before, after))
  }

  /**
   * Drops a diff that points at a run that was just deleted, and compares
   * the newest two that are left.
   */
  forget(id: number): void {
    if (this.before() !== id && this.after() !== id) return
    this.before.set(null)
    this.after.set(null)
    this.diff.data.set(null)
    this.pickDefault((this.worldCup.data()?.runs ?? []).filter((run) => run.id !== id))
  }

  /** Starts on the latest snapshot against the one before it. */
  private pickDefault(runs: WorldCupRunRow[]): void {
    const [latest, previous] = runs
    if (!latest || !previous || this.after() !== null) return
    this.after.set(latest.id)
    this.before.set(previous.id)
    this.compare()
  }
}
