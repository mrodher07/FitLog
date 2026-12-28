/**
 * La aplicación, probada en un Android de verdad: uno virtual, en las máquinas de GitHub.
 *
 *   node pruebas/emulador.mjs <flutter.apk> <nueva.apk> <versiones/> <capturas/>
 *
 * El navegador sirve para mirar las pantallas, pero hay cosas que sólo existen en un teléfono: que
 * se instale encima de la aplicación anterior sin perder nada, que el aviso del descanso suene con
 * la aplicación cerrada, que «atrás» haga lo que uno espera, que una copia salga del móvil y vuelva
 * a entrar, y que una versión nueva llegue sola. Eso es lo que se mira aquí, tocando la pantalla
 * como lo haría una persona: se busca lo que pone en ella y se pulsa donde esté.
 *
 * Deja una captura de cada paso. Si algo falla sigue con lo demás y al final sale con error: así
 * una sola pasada dice todo lo que está mal, y no sólo lo primero.
 */

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as dormir } from 'node:timers/promises';
import { datosDeEjemplo } from './datos.mjs';
import { abrirServidor } from './servidor.mjs';

const [flutter, nueva, versiones, capturas] = process.argv.slice(2);
const APP = 'es.fitlog.fitlog';
/** Donde guarda la aplicación sus archivos, y donde se deja aparte cómo estaban en el último paso bueno. */
const DATOS = `/data/data/${APP}/files/fitlog`;
const PUNTO = '/data/local/tmp/punto';
mkdirSync(capturas, { recursive: true });

// ─────────────────────────── El teléfono ───────────────────────────

/* Con un tope: si el teléfono se queda colgado, que falle ese paso y no la tarde entera. */
const adb = (...orden) => execFileSync('adb', orden, { maxBuffer: 256 << 20, stdio: ['ignore', 'pipe', 'pipe'], timeout: 180_000 });
const shell = (orden) => adb('shell', orden).toString().trim();
const ATRAS = 4;
const INICIO = 3;
const tecla = async (codigo) => {
  shell(`input keyevent ${codigo}`);
  await dormir(900);
};

let cuantas = 0;
function foto(nombre) {
  writeFileSync(join(capturas, `${String(++cuantas).padStart(2, '0')}-${nombre}.png`), adb('exec-out', 'screencap', '-p'));
}

const exigir = (condicion, siNo) => {
  if (!condicion) throw new Error(siNo);
};

/** Insiste hasta que algo salga, y lo devuelve. `siNo` puede ser una función, para contar cómo está. */
async function hasta(intentar, siNo, tope = 10_000) {
  const limite = Date.now() + tope;
  for (;;) {
    const valor = intentar();
    if (valor) return valor;
    if (Date.now() > limite) throw new Error(typeof siNo === 'function' ? siNo() : siNo);
    await dormir(300);
  }
}

/** Ancho y alto de la pantalla, en puntos de los suyos. */
const tamano = () => shell('wm size').match(/(\d+)x(\d+)\s*$/).slice(1).map(Number);
/** De la medida con la que se escribe una pantalla a la de este teléfono. */
const dp = (n) => (n * Number(/(\d+)\s*$/.exec(shell('wm density'))[1])) / 160;

const limpiar = (t) =>
  t.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/**
 * Lo que hay en la pantalla: cada cosa con lo que pone y dónde está. Con `--compressed` sale lo
 * mismo que oiría alguien con un lector de pantalla, así que lo tapado no cuenta.
 */
function mirar() {
  /* El volcado espera a que la pantalla se quede quieta, y con algo moviéndose a veces se rinde. */
  for (let intento = 0; intento < 3; intento++) {
    const xml = shell('rm -f /sdcard/pantalla.xml; uiautomator dump --compressed /sdcard/pantalla.xml >/dev/null 2>&1; cat /sdcard/pantalla.xml 2>/dev/null || true');
    if (!xml.includes('<hierarchy')) continue;
    return [...xml.matchAll(/<node ([^>]*?)\/?>/g)].flatMap(([, atributos]) => {
      const dato = (nombre) => limpiar(new RegExp(`(?:^| )${nombre}="([^"]*)"`).exec(atributos)?.[1] ?? '');
      const [x1, y1, x2, y2] = (dato('bounds').match(/-?\d+/g) ?? [0, 0, 0, 0]).map(Number);
      if (x2 <= x1 || y2 <= y1) return [];
      return [{ texto: dato('text'), dice: dato('content-desc'), clase: dato('class'), x: (x1 + x2) / 2, y: (y1 + y2) / 2, x1, y1, x2, y2 }];
    });
  }
  throw new Error('La pantalla no se queda quieta y no se puede leer');
}

const casa = (nodo, que) =>
  typeof que === 'string' ? nodo.texto === que || nodo.dice === que : (nodo.texto !== '' && que.test(nodo.texto)) || (nodo.dice !== '' && que.test(nodo.dice));
/** Si hay dos iguales vale la última: lo que está delante es lo que se pinta después. */
const buscar = (que) => mirar().findLast((n) => casa(n, que));
const aLaVista = () => mirar().flatMap((n) => [n.texto, n.dice]).filter(Boolean);

/** Espera a que algo aparezca y lo devuelve. */
const esperar = (que, tope = 15_000) =>
  hasta(() => buscar(que), () => `No aparece ${que}. Hay: ${aLaVista().join(' | ').slice(0, 600)}`, tope);

async function tocarEn({ x, y }) {
  shell(`input tap ${Math.round(x)} ${Math.round(y)}`);
  await dormir(900);
}
const tocar = async (que, tope) => tocarEn(await esperar(que, tope));

/** Toca una casilla de texto —la que se diga o la última— y escribe. Sin tildes: `input text` no sabe. */
async function escribir(texto, etiqueta) {
  const casilla = mirar().findLast((n) => n.clase === 'android.widget.EditText' && (!etiqueta || n.dice === etiqueta));
  exigir(casilla, `No hay dónde escribir «${texto}»`);
  await tocarEn(casilla);
  await dormir(300);
  shell(`input text ${texto}`);
  await dormir(1500);
}

/** Desliza el dedo hacia arriba, para ver lo que hay más abajo. */
async function bajar() {
  const [ancho, alto] = tamano();
  shell(`input swipe ${ancho / 2} ${Math.round(alto * 0.7)} ${ancho / 2} ${Math.round(alto * 0.35)} 400`);
  await dormir(700);
}

/** Baja por la pantalla hasta que algo quede a la vista, y lo toca. */
async function buscarYTocar(que) {
  const [, alto] = tamano();
  let antes;
  for (let i = 0; i < 8; i++) {
    const nodo = buscar(que);
    /* Pegado al borde de abajo puede estar tapado a medias, y se sube un poco más. Si ya no se
       mueve es que no hay más que subir: ése es su sitio. */
    if (nodo && (nodo.y < alto * 0.9 || nodo.y === antes)) return tocarEn(nodo);
    antes = nodo?.y;
    await bajar();
  }
  throw new Error(`No encuentro ${que} bajando por la pantalla`);
}

/** Los colores que hay en una línea de arriba abajo de la pantalla, sin repetir. */
function colores(x, y1, y2) {
  const crudo = adb('exec-out', 'screencap');
  const ancho = crudo.readUInt32LE(0);
  /* Delante va una cabecera que mide distinto según el Android. */
  const cabecera = crudo.length - ancho * crudo.readUInt32LE(4) * 4;
  const vistos = new Set();
  for (let y = Math.round(y1); y <= Math.round(y2); y++) {
    const i = cabecera + (y * ancho + x) * 4;
    vistos.add(`#${crudo.toString('hex', i, i + 3)}`);
  }
  return [...vistos];
}

async function abrir() {
  shell(`am force-stop ${APP}`);
  return Number(/TotalTime: (\d+)/.exec(shell(`am start -W -n ${APP}/.MainActivity`))?.[1]);
}
/** Si está el teclado abierto. No todas las versiones de Android lo cuentan. */
const hayTeclado = () => shell('dumpsys input_method').includes('mInputShown=true');
const delante = () => /(?:topResumedActivity|mResumedActivity).*? (\S+)\/\S+/.exec(shell('dumpsys activity activities'))?.[1] ?? '';

/** Lo que hay guardado ahora mismo en el teléfono, leído de los archivos de la aplicación. */
const guardado = (nombre, siNoHay) => JSON.parse(shell(`cat ${DATOS}/${nombre}.json 2>/dev/null || true`) || JSON.stringify(siNoHay));
const guardados = () => guardado('entrenos', []);
const descanso = () => guardado('sesion', {}).descanso ?? null;

/**
 * Mientras corre un descanso la pantalla cambia cada segundo, y Android sólo deja leerla cuando
 * lleva uno quieta. Sus botones se tocan a ciegas —están a la altura del de «Serie hecha», que se
 * lee antes—, y que hayan hecho lo suyo se mira en el archivo donde queda apuntado el descanso.
 * Cada uno, a qué parte del ancho cae.
 */
const MAS_15 = 0.39;
const EMPEZAR_YA = 0.73;
const HACER_PEQUENO = 0.91;
const SALTAR = 0.83;
async function aCiegas(parte, y) {
  shell(`input tap ${Math.round(tamano()[0] * parte)} ${Math.round(y)}`);
  await dormir(700);
}

const FRANJA = /en marcha\. Volver al entreno/;

/** La abre por la portada. Con un entreno a medias se abre por él, y hay que salir. */
async function abrirPorLaPortada() {
  await abrir();
  if (!guardados().some((e) => e.fin === null)) return;
  await esperar('Terminar', 20_000);
  await tecla(ATRAS);
}

/** Dónde está la barra de abajo de la primera pantalla. Se mira al principio. */
let barra = { y1: 0, y2: 0 };

/**
 * Que la página que hay abierta tape lo de debajo. En Android 10 la barra de abajo se colaba entre
 * el fondo de la página y sus botones, y eso no se nota leyendo la pantalla: hay que mirar los
 * colores. Pegado al borde izquierdo, a la altura de la barra, no puede haber más que fondo.
 */
function exigirTapado() {
  const vistos = colores(5, barra.y1 - dp(66), barra.y2);
  exigir(vistos.length === 1, `Lo de debajo asoma por la página: ${vistos.slice(0, 8).join(', ')}`);
}

/** Termina el entreno que haya abierto en pantalla. */
async function terminarEntreno(como = '') {
  await tocar('Terminar');
  /* Arriba hay otro botón que se llama igual: hasta que no sale la hoja, no es el que se busca. */
  await esperar('Terminar entreno');
  foto(`${como}terminar`);
  await tocar('Terminar');
  await esperar('Entreno hecho');
  await dormir(1200);
  foto(`${como}hecho`);
  await tocar('Listo');
  await esperar('Esta semana');
}

// ─────────────────────────── Los pasos ───────────────────────────

const fallos = [];
/**
 * Hace un paso y sigue pase lo que pase. Si sale bien se guarda cómo han quedado los datos, y si
 * sale mal se vuelve a lo último guardado: que los de detrás no fallen por culpa de éste.
 */
async function paso(nombre, hacer) {
  const empezado = Date.now();
  try {
    const nota = await hacer();
    shell(`rm -rf ${PUNTO}; cp -a ${DATOS} ${PUNTO} 2>/dev/null || true`);
    console.log(`✓ ${nombre} (${((Date.now() - empezado) / 1000).toFixed(0)} s)${nota ? `: ${nota}` : ''}`);
  } catch (e) {
    fallos.push(nombre);
    console.log(`✗ ${nombre}: ${e.message.slice(0, 1200)}`);
    foto(`FALLA-${nombre.toLowerCase().replace(/[^a-záéíóúñ0-9]+/g, '-').slice(0, 40)}`);
    shell(`am force-stop ${APP}; [ -d ${PUNTO} ] && rm -rf ${DATOS} && cp -a ${PUNTO} ${DATOS} && restorecon -R ${DATOS} || true`);
  }
}

const datos = datosDeEjemplo();
const N = datos.entrenos.length;
const servidor = abrirServidor(8099);

/**
 * Espera a que termine de encenderse y se hace administrador, que hace falta para poner y leer los
 * archivos de la aplicación. Recién arrancado, Android corta la conexión alguna vez: se insiste.
 */
async function encender() {
  const responde = (orden, esto) => () => {
    try {
      return shell(orden) === esto;
    } catch {
      return false;
    }
  };
  await hasta(responde('getprop sys.boot_completed', '1'), 'El teléfono no termina de encenderse', 240_000);
  for (let i = 1; !responde('id -u', '0')(); i++) {
    exigir(i < 20, 'El teléfono no deja ser administrador');
    try {
      adb('root');
    } catch {
      /* Otra vez. */
    }
    await dormir(2000);
  }
  shell('wm dismiss-keyguard');
}

/** Lo apaga y lo enciende, como haría cualquiera. */
async function reiniciar() {
  adb('reboot');
  await dormir(10_000);
  await encender();
  await dormir(5000);
}

await encender();
/* Que salga el teclado en pantalla aunque el ordenador tenga uno: es lo que tapa cosas. */
shell('settings put secure show_ime_with_hard_keyboard 1');
shell('settings put secure immersive_mode_confirmations confirmed');
/* Sin la ventana de «la aplicación no responde»: taparía lo que hay que ver después de un fallo. */
shell('settings put global hide_error_dialogs 1');
const API = Number(shell('getprop ro.build.version.sdk'));
console.log(`Android ${shell('getprop ro.build.version.release')}, ${shell('wm size')}, ${shell('wm density')}`);

await paso('La aplicación de Flutter, con datos', async () => {
  adb('install', '-r', flutter);
  await abrir();
  await dormir(8000);
  shell(`am force-stop ${APP}`);
  const carpeta = mkdtempSync(join(tmpdir(), 'datos-'));
  const destino = `/data/data/${APP}/app_flutter`;
  shell(`mkdir -p ${destino}`);
  for (const [nombre, contenido] of Object.entries(datos)) {
    writeFileSync(join(carpeta, `${nombre}.json`), JSON.stringify(contenido));
    adb('push', join(carpeta, `${nombre}.json`), `${destino}/${nombre}.json`);
  }
  const suya = shell(`stat -c %u:%g /data/data/${APP}`);
  shell(`chown -R ${suya} ${destino} && restorecon -R ${destino}`);
  await abrir();
  await dormir(7000);
  foto('flutter');
  return shell(`dumpsys package ${APP} | grep -m1 versionCode`);
});

await paso('Se instala encima y se trae los entrenos', async () => {
  exigir(adb('install', '-r', nueva).toString().includes('Success'), 'No se deja instalar encima');
  const tarda = await abrir();
  const { texto } = await esperar(/^He traído \d+ entrenos/, 40_000);
  foto('recien-instalada');
  exigir(texto.includes(`${N} entrenos`), `Había ${N} entrenos y dice: ${texto}`);
  await hasta(() => guardados().length === N, () => `En el archivo hay ${guardados().length} entrenos, y eran ${N}`);
  await tocar('Vale');
  foto('semana');
  return `${N} entrenos, abre en ${tarda} ms`;
});

await paso('Las cinco pestañas', async () => {
  const semana = mirar().filter((n) => casa(n, 'Semana'));
  exigir(semana.length > 0, 'No está la pestaña de la semana');
  barra = { y1: Math.min(...semana.map((n) => n.y1)), y2: Math.max(...semana.map((n) => n.y2)) };
  for (const pestana of ['Entrenar', 'Rutinas', 'Progreso']) {
    await tocar(pestana);
    foto(pestana.toLowerCase());
  }
  await bajar();
  foto('progreso-mas-abajo');
  await tocar('Ejercicios');
  await buscarYTocar(/^Press de banca con barra/);
  await esperar('Volver');
  foto('ejercicio');
  exigirTapado();
  await bajar();
  await esperar('Cómo se hace');
  foto('ejercicio-mas-abajo');
  await tecla(ATRAS);
  await tocar('Semana');
  await esperar('Esta semana');
});

/** Contesta que sí si Android pregunta por los avisos, que es desde el 13. Devuelve si ha preguntado. */
async function permitir(nombre) {
  if (API < 33) return false;
  try {
    await hasta(() => delante().includes('permissioncontroller'), 'No pregunta', 5000);
  } catch {
    return false;
  }
  foto(nombre);
  await tocar(/^(Allow|Permitir)$/);
  return true;
}

/** A qué altura están los botones del descanso. Se lee antes de que empiece. */
let botones = 0;
await paso('Empezar un entreno y hacer una serie', async () => {
  await tocar(/^Empezar pecho y tríceps$/i);
  await esperar('Serie 1 hecha');
  foto('entreno');
  await tecla(ATRAS);
  await tocar(FRANJA);
  botones = (await esperar('Serie 1 hecha')).y;
  writeFileSync(join(capturas, 'vistas.txt'), adb('shell', 'dumpsys activity top'));
  exigirTapado();
  await tocar('Serie 1 hecha');
  const permiso = await permitir('permiso');
  const { fin } = await hasta(descanso, 'No ha empezado el descanso');
  for (let i = 0; i < 4; i++) await aCiegas(MAS_15, botones);
  foto('descanso');
  await hasta(() => descanso()?.fin === fin + 60_000, () => `Con cuatro «+15», el descanso ha cambiado en ${(descanso()?.fin - fin) / 1000} s`);
  return permiso ? 'con permiso para avisar' : 'sin preguntar por los avisos';
});

/** La manda al fondo y la cierra, como hace Android cuando le falta memoria. */
async function cerrarPorMemoria() {
  await tecla(INICIO);
  await dormir(3000);
  shell(`am kill ${APP}`);
  await dormir(1000);
  return shell(`pidof ${APP} || true`) === '';
}

await paso('Si Android la cierra en pleno descanso, al volver sigue contando', async () => {
  const fin = descanso()?.fin;
  exigir(fin > Date.now(), 'No hay ningún descanso con el que probar');
  const cerrada = await cerrarPorMemoria();
  shell(`am start -W -n ${APP}/.MainActivity`);
  await dormir(2500);
  foto('vuelve-en-pleno-descanso');
  /* Que esté en el archivo no quiere decir que la aplicación se acuerde: hay que verla alargarlo. No
     se sabe cuándo ha terminado de abrirse, así que se toca hasta que hace caso. */
  for (let i = 0; descanso()?.fin === fin; i++) {
    exigir(i < 12, 'No se vuelve al descanso que estaba en marcha');
    await aCiegas(MAS_15, botones);
    await dormir(600);
  }
  const alargado = descanso()?.fin - fin;
  exigir(alargado > 0 && alargado % 15_000 === 0, 'El descanso se ha perdido');
  return cerrada ? undefined : 'aunque Android no la ha llegado a cerrar';
});

await paso('El aviso suena con la aplicación cerrada', async () => {
  const fin = descanso()?.fin;
  exigir(fin > Date.now(), 'No hay ningún descanso con el que probar');
  const cerrada = await cerrarPorMemoria();
  const avisos = () => shell('dumpsys notification --noredact');
  await hasta(() => avisos().includes('Descanso terminado'), 'No ha llegado ningún aviso', fin - Date.now() + 30_000);
  const retraso = (Date.now() - fin) / 1000;
  exigir(retraso > -2, `Ha sonado ${-retraso} s antes de tiempo`);
  exigir(avisos().includes('Serie 2 de 3: 80 kg × 8'), 'El aviso no dice qué toca');
  shell('cmd statusbar expand-notifications');
  await dormir(1500);
  foto('aviso');
  await tocar('Descanso terminado');
  /* Derecho a la serie que toca, y no a la portada. */
  await esperar('Serie 2 hecha', 20_000);
  foto('vuelve-del-aviso');
  return `${cerrada ? 'cerrada del todo' : 'seguía viva'}, con ${retraso.toFixed(0)} s de retraso`;
});

await paso('El entreno sigue donde estaba', async () => {
  const enCurso = guardados().find((e) => e.fin === null);
  exigir(enCurso, 'No hay ningún entreno a medias guardado');
  exigir(enCurso.ejercicios[0].series[0].hecha === true, 'La serie que se hizo no está');
  await abrir();
  await esperar('Serie 2 hecha');
});

await paso('«Atrás» cierra lo de delante y nada más', async () => {
  await abrir();
  await tocar(/^Serie 2, /);
  await esperar('Qué tipo de serie es');
  await tecla(ATRAS);
  exigir(!aLaVista().includes('Qué tipo de serie es'), 'La hoja sigue abierta');
  await esperar('Serie 2 hecha');
  await tecla(ATRAS);
  await esperar(FRANJA);
  await tocar('Progreso');
  await tecla(ATRAS);
  await esperar('Esta semana');
  await tecla(ATRAS);
  await dormir(1000);
  exigir(delante() !== APP, 'En la primera pantalla, «atrás» no sale de la aplicación');
});

await paso('Apuntar otro peso y terminar', async () => {
  const habia = guardados().length;
  await abrir();
  await tocar(/kilos\. Tocar para escribirlo$/);
  for (const t of ['8', '2', 'Coma', '5']) await tocar(t);
  foto('teclado-numerico');
  await tocar('Listo');
  const { y1, x, y } = await esperar('Serie 2 hecha').then(() => mirar().find((n) => casa(n, 'Serie 2 hecha')));
  const arriba = (await esperar('Terminar')).y;
  await tocarEn({ x, y });
  await hasta(descanso, 'No ha empezado el descanso');
  await aCiegas(HACER_PEQUENO, arriba);
  foto('descanso-pequeno');
  /* La tira del descanso está justo encima del botón grande. */
  await aCiegas(SALTAR, y1 - dp(40));
  await hasta(() => !descanso(), '«Saltar» no quita el descanso');
  await terminarEntreno();
  const hechos = guardados();
  exigir(hechos.length === habia && hechos.every((e) => e.fin), `Tendría que haber ${habia} entrenos terminados y hay ${hechos.filter((e) => e.fin).length}`);
  const pesos = hechos[0].ejercicios[0].series.filter((s) => s.hecha).map((s) => s.peso);
  exigir(pesos[1] === 82.5, `La segunda serie se ha guardado con ${pesos[1]} kg`);
  return `series de ${pesos.join(' y ')} kg`;
});

await paso('El teclado no tapa lo que se escribe', async () => {
  await abrirPorLaPortada();
  await tocar('Ejercicios');
  await escribir('cinta');
  foto('buscar');
  const seSabe = hayTeclado();
  await tocar(/^Cinta de correr/);
  await esperar('Volver');
  foto('ficha-desde-la-busqueda');
  if (seSabe) exigir(!hayTeclado(), 'El teclado de la búsqueda se queda encima de la ficha');
  await tecla(ATRAS);
  await tocar('Crear un ejercicio');
  await esperar('Ejercicio nuevo');
  await escribir('Prueba');
  foto('crear-con-teclado');
  /* Con el teclado todavía abierto: si tapara el botón, el dedo daría en una tecla. */
  await tocar('Crear');
  await hasta(() => guardado('ejercicios', []).some((e) => e.nombre === 'Prueba'), 'Al tocar «Crear» no se crea');
  return seSabe ? undefined : 'aunque este Android no dice si el teclado está abierto';
});

let copia = '';
await paso('Una copia sale del móvil', async () => {
  const habia = guardados().length;
  await abrirPorLaPortada();
  await tocar('Ajustes', 20_000);
  await buscarYTocar('Guardar una copia');
  await dormir(3000);
  foto('guardar-como');
  await tocar(/^(save|guardar)$/i);
  await dormir(1500);
  foto('copia-guardada');
  copia = shell("find /sdcard/ -name 'fitlog-*.json' 2>/dev/null | head -1");
  exigir(copia, 'No aparece el archivo');
  const texto = adb('exec-out', 'cat', copia).toString();
  exigir(texto, 'El archivo está vacío');
  const dentro = JSON.parse(texto);
  exigir(dentro.entrenos.length === habia, `La copia trae ${dentro.entrenos.length} entrenos de ${habia}`);
  exigir(dentro.entrenos[0].nombre.includes('tríceps'), `Se han estropeado las tildes: ${dentro.entrenos[0].nombre}`);
  await esperar(/Última copia: hoy|Última copia: ahora/);
  return `${copia}, ${Math.round(texto.length / 1024)} KB`;
});

await paso('Borrarlo todo y recuperarlo de la copia', async () => {
  const habia = guardados().length;
  await abrirPorLaPortada();
  await tocar('Ajustes', 20_000);
  await buscarYTocar('Empezar de cero');
  await tocar('Borrarlo todo');
  await hasta(() => guardados().length === 0, 'No se ha borrado');
  await dormir(1000);
  exigir(shell(`ls /data/data/${APP}/app_flutter | grep -c json || true`) === '0', 'Quedan archivos de la aplicación anterior');
  await abrirPorLaPortada();
  await dormir(2500);
  foto('vacia');
  await tocar('Ajustes', 20_000);
  await buscarYTocar('Restaurar una copia');
  await dormir(3000);
  foto('elegir-copia');
  await tocar(/^fitlog-.*json$/);
  await tocar('Restaurar', 10_000);
  await hasta(() => guardados().length === habia, () => `Han vuelto ${guardados().length} entrenos de ${habia}`);
  foto('restaurada');
  return `${habia} entrenos`;
});

/** Un entreno corto de principio a fin, con una captura de lo que se puede quedar sin sitio. */
async function entrenoCorto(como) {
  await abrirPorLaPortada();
  await esperar('Esta semana', 20_000);
  foto(`${como}-semana`);
  await tocar(/^Empezar /);
  const { x, y } = await esperar('Serie 1 hecha');
  foto(`${como}-entreno`);
  await tocarEn({ x, y });
  await hasta(descanso, 'No ha empezado el descanso');
  foto(`${como}-descanso`);
  await aCiegas(EMPEZAR_YA, y);
  await hasta(() => !descanso(), '«Empezar ya» no quita el descanso');
  await terminarEntreno(`${como}-`);
}

await paso('Letra grande', async () => {
  shell('settings put system font_scale 1.3');
  try {
    await entrenoCorto('letra-grande');
  } finally {
    shell('settings put system font_scale 1.0');
  }
});

await paso('Pantalla pequeña', async () => {
  shell('wm size 1080x1920; wm density 480');
  await dormir(2000);
  try {
    await entrenoCorto('pequena');
  } finally {
    shell('wm size reset; wm density reset');
    await dormir(2000);
  }
});

await paso('Mover un ejercicio con el teclado abierto no mezcla lo escrito', async () => {
  const primerDia = () => guardado('rutinas', [])[0]?.dias[0].ejercicios ?? [];
  const [banca, otro] = primerDia();
  exigir(otro, 'No hay ninguna rutina guardada');
  await abrirPorLaPortada();
  await tocar('Rutinas');
  await tocar(/^Empuje, tirón y pierna/);
  await tocar(/^Press de banca con barra/);
  await escribir('99', 'Repeticiones');
  foto('rutina-con-teclado');
  /* Sin cerrar antes el teclado, que es lo que haría cualquiera. */
  await tocar('Bajar');
  await hasta(() => primerDia()[1]?.ejercicioId === banca.ejercicioId, 'No se ha movido');
  await dormir(700);
  foto('rutina-movida');
  const [primero, segundo] = primerDia();
  exigir(segundo.reps.includes('99'), `Lo escrito no ha ido con su ejercicio: ${segundo.reps}`);
  exigir(primero.ejercicioId === otro.ejercicioId && primero.reps === otro.reps, `En el primer puesto hay ${primero.ejercicioId} con ${primero.reps}`);
});

/* Hasta aquí no tendría que haber salido ningún error. A partir de aquí se provoca uno. */
const registro = shell(`logcat -d -v time '*:W' | grep -E 'ReactNativeJS|AndroidRuntime|FATAL|expo' | tail -80 || true`);
writeFileSync(join(capturas, 'registro.txt'), registro);
await paso('Sin errores por el camino', async () => {
  const graves = registro.split('\n').filter((l) => /FATAL EXCEPTION|E\/ReactNativeJS/.test(l));
  exigir(graves.length === 0, graves.slice(0, 8).join('\n'));
});

/**
 * Se la pone desde el aviso o, si se escapa —dura seis segundos y leer la pantalla cuesta casi
 * dos—, desde Ajustes, donde sigue estando. Devuelve por dónde ha sido.
 */
async function ponerLaNueva(nombre) {
  await abrirPorLaPortada();
  try {
    await esperar('Hay una versión nueva', 40_000);
    foto(nombre);
    await tocar('Ponerla', 1000);
    return 'desde el aviso';
  } catch {
    await tocar('Ajustes');
    await buscarYTocar('Ponerla ahora');
    return 'desde Ajustes';
  }
}

await paso('Recién instalada, no anuncia como nueva la que ya trae', async () => {
  if (API === 29) {
    /* La aplicación de Flutter no usaba internet y ésta sí. Android 10 no se entera del permiso
       nuevo hasta que se reinicia el móvil, y la aplicación tiene que decirlo. */
    await abrirPorLaPortada();
    await tocar('Ajustes', 20_000);
    await buscarYTocar('Buscar actualización');
    await esperar(/reinicia el móvil una vez/, 20_000);
    foto('hay-que-reiniciar');
    await reiniciar();
  }
  const { extra } = JSON.parse(execFileSync('unzip', ['-p', nueva, 'assets/app.config']));
  exigir(extra?.version, 'El instalador no dice de qué cambio sale');
  servidor.publicar(join(versiones, 'misma'), extra.version);
  await abrirPorLaPortada();
  await hasta(() => servidor.preguntas.some((ruta) => ruta.endsWith('.hbc')), 'No se la baja', 40_000);
  const limite = Date.now() + 12_000;
  while (Date.now() < limite) {
    exigir(!buscar('Hay una versión nueva'), 'Anuncia una versión nueva y es la misma');
    await dormir(500);
  }
});

await paso('Una versión nueva llega sola', async () => {
  const habia = guardados().length;
  servidor.publicar(join(versiones, 'siguiente'), 'la siguiente');
  const desde = await ponerLaNueva('version-nueva');
  await esperar('Semana nueva', 30_000);
  foto('version-puesta');
  exigir(guardados().length === habia, `Tras cambiar de versión hay ${guardados().length} entrenos y eran ${habia}`);
  await abrirPorLaPortada();
  await esperar('Semana nueva', 30_000);
  return `puesta ${desde}, y al volver a abrirla ahí sigue`;
});

await paso('Una versión que se abre y falla se arregla desde dentro', async () => {
  const habia = guardados().length;
  servidor.publicar(join(versiones, 'falla'), 'la que falla');
  await ponerLaNueva('version-que-falla-lista');
  await esperar('Algo ha fallado', 30_000);
  foto('algo-ha-fallado');
  /* Otra vez la buena, pero más nueva: es el arreglo. */
  servidor.publicar(join(versiones, 'siguiente'), 'la que lo arregla');
  await tocar('Buscar una versión nueva');
  await esperar('Semana nueva', 30_000);
  exigir(guardados().length === habia, 'Se han perdido entrenos');
});

await paso('Una versión rota no deja sin aplicación', async () => {
  const habia = guardados().length;
  servidor.publicar(join(versiones, 'rota'), 'la rota');
  await ponerLaNueva('version-rota-lista');
  await dormir(6000);
  foto('version-rota');
  for (let intento = 1; intento <= 3; intento++) {
    await abrirPorLaPortada();
    await dormir(5000);
    if (aLaVista().includes('Semana nueva')) {
      foto('recuperada');
      exigir(guardados().length === habia, 'Se han perdido entrenos');
      /* Y no la vuelve a ofrecer: al tocarla no pasaría nada. */
      const limite = Date.now() + 12_000;
      while (Date.now() < limite) {
        exigir(!buscar('Hay una versión nueva'), 'Vuelve a ofrecer la versión que no arranca');
        await dormir(500);
      }
      return `vuelve a la anterior al abrirla por ${intento}ª vez`;
    }
  }
  console.log(shell("logcat -d -v time | grep 'dev.expo.updates' | grep -i -E 'recover|launch|error' | tail -30 || true"));
  throw new Error(`No se recupera. Hay: ${aLaVista().join(' | ').slice(0, 400)}`);
});

servidor.cerrar();
console.log(fallos.length ? `\nHan fallado ${fallos.length}: ${fallos.join(', ')}` : '\nTodo bien.');
process.exit(fallos.length ? 1 : 0);
