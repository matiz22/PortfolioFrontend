import {ChangeDetectionStrategy, Component, computed, input} from '@angular/core';
import {RouterLink} from '@angular/router';
import {DETAIL_CATEGORIES, DetailCategory} from '../detail-navigation';

@Component({
  selector: 'app-detail-more',
  imports: [RouterLink],
  templateUrl: './detail-more.html',
  styleUrl: './detail-more.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DetailMore {
  readonly category = input.required<DetailCategory>();
  protected readonly config = computed(() => DETAIL_CATEGORIES[this.category()]);
  protected readonly accessibleLabel = computed(
    () => $localize`:@@detail.more.accessible:See more: ${this.config().label}:category:`,
  );
}
