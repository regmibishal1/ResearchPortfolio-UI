import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core'
import { SeoService } from '../../services/seo.service'
import { AdminAccountsComponent } from './admin-accounts/admin-accounts.component'
import { AdminDiffComponent } from './admin-diff/admin-diff.component'
import { AdminHealthComponent } from './admin-health/admin-health.component'
import { AdminRunsComponent } from './admin-runs/admin-runs.component'
import { Snapshots } from './snapshots'

type TabId = 'accounts' | 'health' | 'runs' | 'diff'

/**
 * Admin dashboard: accounts, API health, data runs and snapshot diffs.
 * Signed-in admins only (adminGuard); both APIs check the role again.
 */
@Component({
  selector: 'app-admin',
  imports: [AdminAccountsComponent, AdminDiffComponent, AdminHealthComponent, AdminRunsComponent],
  providers: [Snapshots],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminComponent {
  readonly tabs: { id: TabId; label: string }[] = [
    { id: 'accounts', label: 'Accounts' },
    { id: 'health', label: 'API health' },
    { id: 'runs', label: 'Data runs' },
    { id: 'diff', label: 'Snapshot diff' },
  ]
  readonly activeTab = signal<TabId>('accounts')
  /** A tab loads its data when it first opens, then keeps it while hidden. */
  readonly opened = signal<ReadonlySet<TabId>>(new Set<TabId>(['accounts']))

  constructor() {
    inject(SeoService).setNoIndex('Admin | Bishal Regmi')
  }

  open(tab: TabId): void {
    if (tab !== this.activeTab()) this.rewind(this.activeTab())
    this.activeTab.set(tab)
    this.opened.update((tabs) => new Set(tabs).add(tab))
  }

  /** A tab comes back as it first opened, with its tables scrolled to the start. */
  private rewind(tab: TabId): void {
    document
      .querySelectorAll('#admin-panel-' + tab + ' .table-scroll')
      .forEach((table) => table.scrollTo({ left: 0, top: 0, behavior: 'instant' }))
  }

  // Arrow keys, Home and End move between tabs, as in a native tab list.
  onTabKeydown(event: KeyboardEvent, index: number): void {
    const last = this.tabs.length - 1
    const next: Record<string, number> = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }
    if (!(event.key in next)) return
    event.preventDefault()
    const tab = this.tabs[next[event.key]]
    this.open(tab.id)
    document.getElementById('admin-tab-' + tab.id)?.focus()
  }
}
