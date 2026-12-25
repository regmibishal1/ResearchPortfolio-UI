import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { Section } from '../section'

/** The loading, error or empty line above a block of data. */
@Component({
  selector: 'app-section-status',
  template: `
    @if (section().loading()) {
      <p class="panel-caption" role="status">Loading...</p>
    } @else if (section().error()) {
      <p class="panel-error" role="alert">{{ section().error() }}</p>
    } @else if (empty() && isEmpty()) {
      <p class="panel-caption">{{ empty() }}</p>
    }
  `,
  styleUrl: './section-status.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SectionStatusComponent {
  readonly section = input.required<Section<unknown>>()
  /** Shown when the list loads with nothing in it. */
  readonly empty = input('')

  isEmpty(): boolean {
    const data = this.section().data()
    return Array.isArray(data) && data.length === 0
  }
}
