import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { RedProfesionalComponent } from '../red-profesional/red-profesional.component';
import { ContextoService } from '../../services/contexto.service';
import { PerfilRedSecretaria, RedSecretariaService } from '../../services/red-secretaria.service';
import { RedSecretariaComponent } from './red-secretaria.component';

@Component({
  selector: 'app-red-profesional-acceso',
  standalone: true,
  imports: [CommonModule, RedProfesionalComponent, RedSecretariaComponent],
  template: `
    <div class="aviso" *ngIf="cargando">Cargando tu red...</div>
    <div class="aviso" *ngIf="!cargando && error" role="alert">{{error}} <button (click)="cargar()">Reintentar</button></div>
    <ng-container *ngIf="!cargando && !error">
      <app-red-secretaria *ngIf="perfil?.esSecretaria && perfil as p" [perfilInicial]="p"></app-red-secretaria>
      <ng-container *ngIf="!perfil?.esSecretaria && !contexto.esSecretaria()">
        <div class="aviso" *ngIf="errorAdministrativa" role="status">No pudimos cargar todos los contactos. <button (click)="cargar()">Reintentar</button></div>
        <app-red-profesional [secretariaHabilitada]="!!perfil"></app-red-profesional>
      </ng-container>
    </ng-container>
  `,
  styles: [`
    :host{display:block;width:100%}.aviso{margin:24px;padding:16px;border:1px solid #dce7e1;background:white;border-radius:12px;color:#17483d}
    button{font:inherit;cursor:pointer;border:1px solid #dce7e1;background:white;padding:9px 14px;border-radius:7px;color:#49665a;font-size:13px;font-weight:600}
  `]
})
export class RedProfesionalAccesoComponent implements OnInit, OnDestroy {
  perfil: PerfilRedSecretaria | null = null;
  cargando = true;
  error = '';
  errorAdministrativa = false;
  private readonly destruir$ = new Subject<void>();
  constructor(readonly contexto: ContextoService, readonly red: RedSecretariaService) {}
  ngOnInit(): void { this.cargar(); }
  cargar(): void {
    this.cargando = true; this.error = ''; this.errorAdministrativa = false; this.perfil = null;
    this.red.perfil().pipe(takeUntil(this.destruir$)).subscribe({
      next: p => {
        if (this.contexto.esSecretaria() !== p.esSecretaria) this.error = 'El contexto de tu cuenta no coincide. Volvé a iniciar sesión.';
        else this.perfil = p;
        this.cargando = false;
      },
      error: e => {
        this.cargando = false;
        if (this.contexto.getRol() && !this.contexto.esSecretaria() && e?.status !== 401) {
          this.errorAdministrativa = true; return;
        }
        this.error = 'No pudimos abrir la red profesional.';
      }
    });
  }
  ngOnDestroy(): void { this.destruir$.next(); this.destruir$.complete(); }
}
