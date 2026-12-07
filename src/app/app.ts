import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {RouterOutlet} from "@angular/router";
import {notifyRouteAttachment} from './core/models/route-attachment';
import {RoutePresentation} from './core/services/route-presentation';
import {DetailNavigation} from './core/services/detail-navigation';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.scss'
})
export class App {
  protected readonly title = signal('PortfolioFrontend');

  constructor() {
    inject(RoutePresentation);
    inject(DetailNavigation);
  }

  protected onRouteAttach(component: unknown): void {
    notifyRouteAttachment(component, 'onRouteAttach');
  }

  protected onRouteDetach(component: unknown): void {
    notifyRouteAttachment(component, 'onRouteDetach');
  }
}
