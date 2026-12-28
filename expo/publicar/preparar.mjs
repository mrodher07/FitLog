/**
 * Deja `app.json` listo para compilar o para publicar. Lo llama GitHub antes de cada cosa.
 *
 *   node publicar/preparar.mjs --numero 10042
 *   node publicar/preparar.mjs --servidor http://10.0.2.2:8099/manifiesto   ← para la prueba
 *
 * Son cuatro cambios, y ninguno se guarda en el repositorio porque los cuatro dependen de quién y
 * cuándo compila:
 *
 *  · El número de versión de Android, que tiene que crecer con cada instalador.
 *  · A qué proyecto de Expo pertenece. Sale de la cuenta dueña de `EXPO_TOKEN`: así no hay que
 *    escribir en el código el nombre de nadie, y quien copie el repositorio usa su propia cuenta.
 *  · De dónde se bajan las versiones nuevas. Sin `EXPO_TOKEN` no hay sitio del que bajarlas, y la
 *    aplicación se queda como una normal: para actualizarla hay que instalarla otra vez.
 *  · De qué cambio del repositorio sale. Con eso la aplicación sabe si lo que le llega es otra
 *    versión o la misma que ya traía el instalador.
 */

import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

/** Fijada a propósito: lo que publica no puede cambiar solo de un día para otro. */
const EAS = 'eas-cli@28.5.0';
const CONFIGURACION = new URL('../app.json', import.meta.url);
const CARPETA = new URL('..', import.meta.url);

const { values: opciones } = parseArgs({ options: { numero: { type: 'string' }, servidor: { type: 'string' } } });

const leer = () => JSON.parse(readFileSync(CONFIGURACION, 'utf8'));
const guardar = (configuracion) => writeFileSync(CONFIGURACION, `${JSON.stringify(configuracion, null, 2)}\n`);
/** Al pegarlo desde el móvil es fácil que se cuele detrás un salto de línea, y con él no vale. */
const TOKEN = process.env.EXPO_TOKEN?.trim();
const eas = (...orden) =>
  execFileSync('npx', ['--yes', EAS, ...orden], { cwd: CARPETA, encoding: 'utf8', env: { ...process.env, EXPO_TOKEN: TOKEN }, stdio: ['ignore', 'pipe', 'inherit'] });

/** Crea el proyecto en Expo la primera vez, y las demás lo encuentra por su nombre. */
function enlazar() {
  let quien;
  try {
    quien = JSON.parse(eas('whoami', '--json'));
  } catch {
    console.log('::error::Expo no reconoce el EXPO_TOKEN. Crea otro en https://expo.dev/settings/access-tokens y cámbialo en Settings → Secrets and variables → Actions.');
    process.exit(1);
  }
  const { actor, accounts } = quien;
  const cuenta = accounts.find((c) => c.name === actor.displayName) ?? accounts[0];
  eas('init', '--account', cuenta.name, '--non-interactive');
  return `https://u.expo.dev/${leer().expo.extra.eas.projectId}`;
}

const servidor = opciones.servidor ?? (TOKEN ? enlazar() : null);

const configuracion = leer();
if (servidor) configuracion.expo.updates.url = servidor;
if (opciones.numero) configuracion.expo.android.versionCode = Number(opciones.numero);
if (process.env.GITHUB_SHA) configuracion.expo.extra = { ...configuracion.expo.extra, version: process.env.GITHUB_SHA };
guardar(configuracion);

const salida = execFileSync('npx', ['expo-updates', 'runtimeversion:resolve', '--platform', 'android'], { cwd: CARPETA, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 64 << 20 });
const { runtimeVersion: base } = JSON.parse(salida);

console.log(servidor ? 'Las versiones nuevas llegarán solas.' : 'Sin EXPO_TOKEN: esta versión no se actualizará sola.');
console.log(`Base de Android: ${base}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `base=${base}\nsola=${servidor ? 'si' : 'no'}\n`);
