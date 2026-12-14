import {
  Component
} from '@angular/core';

import {
  CommonModule
} from '@angular/common';

import {
  RouterModule
} from '@angular/router';

import {
  SidebarComponent
} from '../../sidebar-component/sidebar-component.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    SidebarComponent
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
// La barra lateral ya contiene la campanita. Inicio consulta la
// suscripción para los avisos una vez conocido el rol efectivo.
export class DashboardComponent {
  menuOpen = false;

  toggleMenu(): void {

    this.menuOpen = !this.menuOpen;
  }
}