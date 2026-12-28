/**
 * Pregunta a Expo lo mismo que el móvil al abrir la aplicación, y mira si le llegaría la versión que
 * se acaba de mandar.
 *
 *   node publicar/comprobar-envio.mjs --version <cambio del repositorio> --base <base de Android>
 *
 * Que Expo acepte una versión no quiere decir que la reparta. Si el canal no lleva a ella, o si la
 * base no es la del instalador, no falla nada en ningún sitio: simplemente no le llega a nadie, y
 * eso no se nota hasta semanas después. Aquí se nota en el momento.
 *
 * Va después de `preparar.mjs`, que es quien deja en `app.json` la dirección a la que se pregunta.
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout as dormir } from 'node:timers/promises';
import { parseArgs } from 'node:util';

const { values: opciones } = parseArgs({ options: { version: { type: 'string' }, base: { type: 'string' } } });
const { updates } = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;

/** Las que manda `expo-updates` en Android. El canal sale de `app.json`, como en el instalador. */
const CABECERAS = {
  'expo-platform': 'android',
  'expo-protocol-version': '1',
  'expo-api-version': '1',
  'expo-updates-environment': 'BARE',
  'expo-runtime-version': opciones.base,
  ...updates.requestHeaders,
};
const INTENTOS = 12;
const ESPERA = 5_000;

/** Expo contesta con varias partes en una: la versión, y aparte lo que hace falta para bajarla. */
async function leer(respuesta) {
  const texto = await respuesta.text();
  const separador = /boundary="?([^";]+)"?/i.exec(respuesta.headers.get('content-type') ?? '')?.[1];
  if (!separador) return { manifest: JSON.parse(texto) };
  const partes = {};
  for (const trozo of texto.split(`--${separador}`)) {
    const nombre = /^content-disposition:.*\bname="([^"]+)"/im.exec(trozo)?.[1];
    if (['manifest', 'extensions', 'directive'].includes(nombre)) partes[nombre] = JSON.parse(trozo.slice(trozo.indexOf('\r\n\r\n')));
  }
  return partes;
}

/** Devuelve lo que recibiría el móvil, o por qué todavía no es lo que se ha mandado. */
async function preguntar() {
  const respuesta = await fetch(updates.url, { headers: { ...CABECERAS, accept: 'multipart/mixed,application/expo+json,application/json', 'expo-json-error': 'true' } });
  if (!respuesta.ok) return { pero: `contesta ${respuesta.status}: ${(await respuesta.text()).slice(0, 300)}` };
  if (respuesta.status === 204) return { pero: 'dice que no hay ninguna versión' };
  const { manifest, extensions, directive } = await leer(respuesta);
  if (!manifest) return { pero: `en vez de una versión manda «${directive?.type ?? 'nada'}»` };
  const suya = manifest.extra?.expoClient?.extra?.version;
  if (suya !== opciones.version) return { pero: `la versión que reparte es la de ${suya ?? 'no se sabe qué cambio'}` };
  return { manifest, permisos: extensions?.assetRequestHeaders ?? {} };
}

/** Baja una pieza y comprueba que ha llegado entera. Es lo que hace el móvil antes de darla por buena. */
async function bajar({ url, key, hash }, permisos) {
  const respuesta = await fetch(url, { headers: { ...CABECERAS, ...permisos[key] } });
  if (!respuesta.ok) throw new Error(`una pieza contesta ${respuesta.status} (${url})`);
  const datos = Buffer.from(await respuesta.arrayBuffer());
  if (createHash('sha256').update(datos).digest('base64url') !== hash) throw new Error(`una pieza no llega como se mandó (${url})`);
  return datos.length;
}

function fallar(motivo) {
  console.log(`::error::La versión está mandada, pero a un móvil no le llegaría: ${motivo}.`);
  process.exit(1);
}

let recibido;
/* Recién mandada, Expo puede tardar unos segundos en empezar a repartirla. */
for (let intento = 1; intento <= INTENTOS; intento++) {
  recibido = await preguntar().catch((error) => ({ pero: `no se puede preguntar (${error.cause?.code ?? error.message})` }));
  if (recibido.manifest) break;
  console.log(`Todavía no: ${recibido.pero}.`);
  if (intento < INTENTOS) await dormir(ESPERA);
}
if (!recibido.manifest) fallar(recibido.pero);

const { manifest, permisos } = recibido;
const [programa, ...resto] = await Promise.all([manifest.launchAsset, ...manifest.assets].map((pieza) => bajar(pieza, permisos))).catch((error) => fallar(error.message));
const kb = (n) => `${Math.round(n / 1024)} KB`;
console.log(`A un móvil le llega esta versión: ${kb(programa)} de programa y ${resto.length} piezas más (${kb(resto.reduce((a, b) => a + b, 0))}), que casi todas las trae ya el instalador.`);
