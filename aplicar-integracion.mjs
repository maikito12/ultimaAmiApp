// Ejecutar desde la raíz del frontend (donde está angular.json):
// node aplicar-integracion.mjs --check
// node aplicar-integracion.mjs
// Sólo modifica dos archivos conocidos, conservando el resto.
import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const dryRun = process.argv.includes('--check');
const app = path.join(root, 'src', 'app');
if (!fs.existsSync(path.join(root, 'angular.json'))) throw new Error('Ejecutá el script desde la raíz de Angular.');
const ruta = path.join(app, 'app.routes.ts');
const sidebar = path.join(app, 'sidebar-component', 'sidebar-component.component.ts');
const leer = p => {
  const raw = fs.readFileSync(p, 'utf8');
  return {raw, lf: raw.replaceAll('\r\n','\n'), crlf: raw.includes('\r\n')};
};
function una(s, regex, replacement, nombre) {
  const hits = [...s.matchAll(new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : regex.flags+'g'))];
  if (hits.length !== 1) throw new Error('No se encontró un cambio único: ' + nombre + '. No se escribió ningún archivo.');
  return s.replace(regex,replacement);
}
const r = leer(ruta), n = leer(sidebar);
let rutas = r.lf, menu = n.lf;
if (!rutas.includes('red-profesional-acceso.component')) {
  rutas = una(rutas, /\.\/components\/red-profesional\/red-profesional\.component/g,
    './components/red-secretaria/red-profesional-acceso.component','ruta de la red');
  rutas = una(rutas, /m\s*=>\s*m\.RedProfesionalComponent\b/g,
    'm => m.RedProfesionalAccesoComponent','componente de la red');
}
if (!menu.includes("from '../services/red-secretaria.service'")) {
  menu = una(menu, /import\s*\{\s*firstValueFrom\s*\}\s*from\s*'rxjs';/,
    "import { firstValueFrom, combineLatest, map, Observable } from 'rxjs';\nimport { RedSecretariaService } from '../services/red-secretaria.service';",'imports del sidebar');
  menu = una(menu, /private readonly redProfesionalNotificaciones:\s*RedProfesionalNotificacionesService\s*\)\s*\{\}/,
    `private readonly redProfesionalNotificaciones: RedProfesionalNotificacionesService,
    private readonly redSecretaria: RedSecretariaService
  ) {
    this.totalRedCombinado$ = combineLatest([
      this.redProfesionalNotificaciones.total$,
      this.redSecretaria.total$
    ]).pipe(map(([profesionales, secretarias]) => profesionales + secretarias));
  }

  private readonly totalRedCombinado$: Observable<number>;`, 'inyección y contador');
  menu = una(menu, /get totalRedProfesional\$\(\)\s*\{\s*return this\.redProfesionalNotificaciones\.total\$;\s*\}/,
    'get totalRedProfesional$() {\n    return this.esSecretaria ? this.redSecretaria.total$ : this.totalRedCombinado$;\n  }', 'contador del menú');
  menu = una(menu, /get tieneAccesoRedProfesional\(\):\s*boolean\s*\{\s*return !!this\.usuarioActual && \(/,
    'get tieneAccesoRedProfesional(): boolean {\n    return !!this.usuarioActual && (\n      this.esSecretaria ||', 'visibilidad del menú');
  menu = una(menu, /if \(this\.tieneAccesoRedProfesional\)\s*\{\s*this\.redProfesionalNotificaciones\.iniciar\(\);\s*\}\s*else\s*\{\s*this\.redProfesionalNotificaciones\.detener\(\);\s*\}/,
    `if (this.tieneAccesoRedProfesional && !this.esSecretaria) {
              this.redProfesionalNotificaciones.iniciar();
            } else {
              this.redProfesionalNotificaciones.detener();
            }
            if (this.esSecretaria || this.tieneCapacidadProfesional) {
              this.redSecretaria.iniciarContador();
            } else {
              this.redSecretaria.detenerContador();
            }`, 'inicio de notificaciones');
  // Tanto al destruir el sidebar como al cerrar sesión.
  menu = menu.replace(/(\s*)this\.redProfesionalNotificaciones\.detener\(\);/g, (m, ws, offset, full) => {
    // El else de cargarOrganizaciones ya se encarga del contador por separado.
    const despues = full.slice(offset + m.length, offset + m.length + 110);
    return /\s*\}\s*if \(this\.esSecretaria \|\| this\.tieneCapacidadProfesional\)/.test(despues)
      ? m : m + ws + 'this.redSecretaria.detenerContador();';
  });
}
for (const [p,text,original] of [[ruta,rutas,r],[sidebar,menu,n]]) {
  const nuevo = original.crlf ? text.replaceAll('\n','\r\n') : text;
  if (nuevo === original.raw) { console.log('Ya integrado:',path.relative(root,p)); continue; }
  if (!dryRun) {
    const backup = p+'.coria-red-secretaria.bak';
    if (!fs.existsSync(backup)) fs.writeFileSync(backup, original.raw);
    fs.writeFileSync(p, nuevo);
  }
  console.log(dryRun ? 'Cambio compatible:' : 'Integrado:',path.relative(root,p));
}
console.log(dryRun ? 'Verificación OK. No se modificó ningún archivo.' : 'Integración lista. Compilá Angular.');
