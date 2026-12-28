/**
 * La aplicación, probada en un Android de verdad: uno virtual, en las máquinas de GitHub.
 *
 *   node pruebas/emulador.mjs <flutter.apk> <nueva.apk> <siguiente/> <rota/> <capturas/>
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

const [flutter, nueva, siguiente, rota, capturas] = process.argv.slice(2);
const APP = 'es.fitlog.fitlog';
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

const limpiar = (t) =>
  t.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/**
 * Lo que hay en la pantalla: cada cosa con lo que pone y dónde está. Con `--compressed` sale lo
 * mismo que oiría alguien con un lector de pantalla, así que lo tapado no cuenta.
 */
function mirar() {
  /* El volcado espera a que la pantalla se quede quieta, y con algo moviéndose a veces se rinde. */
  for (let intento = 0; intento < 5; intento++) {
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
async function esperar(que, tope = 15_000) {
  const hasta = Date.now() + tope;
  for (;;) {
    const nodo = buscar(que);
    if (nodo) return nodo;
    if (Date.now() > hasta) throw new Error(`No aparece ${que}. Hay: ${aLaVista().join(' | ').slice(0, 600)}`);
    await dormir(300);
  }
}

async function tocar(que, tope) {
  const { x, y } = await esperar(que, tope);
  shell(`input tap ${Math.round(x)} ${Math.round(y)}`);
  await dormir(900);
}

/** Toca una casilla de texto —la que se diga o la última— y escribe. Sin tildes: `input text` no sabe. */
async function escribir(texto, etiqueta) {
  const casilla = mirar().findLast((n) => n.clase === 'android.widget.EditText' && (!etiqueta || n.dice === etiqueta));
  exigir(casilla, `No hay dónde escribir «${texto}»`);
  shell(`input tap ${Math.round(casilla.x)} ${Math.round(casilla.y)}`);
  await dormir(1200);
  shell(`input text ${texto}`);
  await dormir(1500);
}

/** Desliza el dedo hacia arriba, para ver lo que hay más abajo. */
async function bajar() {
  const [ancho, alto] = shell('wm size').match(/(\d+)x(\d+)\s*$/).slice(1).map(Number);
  shell(`input swipe ${ancho / 2} ${Math.round(alto * 0.7)} ${ancho / 2} ${Math.round(alto * 0.35)} 400`);
  await dormir(700);
}

/** Baja por la pantalla hasta que algo quede a la vista, y lo toca. */
async function buscarYTocar(que) {
  const alto = Number(/x(\d+)\s*$/.exec(shell('wm size'))[1]);
  for (let i = 0; i < 8; i++) {
    const nodo = buscar(que);
    /* Si está pegado al borde de abajo puede estar tapado a medias: se sube un poco más. */
    if (nodo && nodo.y < alto * 0.9) return tocar(que);
    await bajar();
  }
  throw new Error(`No encuentro ${que} bajando por la pantalla`);
}

async function abrir() {
  shell(`am force-stop ${APP}`);
  return Number(/TotalTime: (\d+)/.exec(shell(`am start -W -n ${APP}/.MainActivity`))?.[1]);
}
/** Si está el teclado abierto. No todas las versiones de Android lo cuentan. */
const hayTeclado = () => shell('dumpsys input_method').includes('mInputShown=true');
const delante = () => /(?:topResumedActivity|mResumedActivity).*? (\S+)\/\S+/.exec(shell('dumpsys activity activities'))?.[1] ?? '';

/** Los entrenos que hay guardados ahora mismo en el teléfono, leídos del archivo. */
const guardados = () => JSON.parse(shell(`cat /data/data/${APP}/files/fitlog/entrenos.json 2>/dev/null || echo '[]'`));

/** Termina el entreno que haya abierto en pantalla. */
async function terminarEntreno() {
  await tocar('Terminar');
  foto('terminar');
  await tocar('Terminar');
  await esperar('Entreno hecho');
  await dormir(1200);
  foto('hecho');
  await tocar('Listo');
  await dormir(1500);
}

// ─────────────────────────── Los pasos ───────────────────────────

const fallos = [];
async function paso(nombre, hacer) {
  const empezado = Date.now();
  try {
    const nota = await hacer();
    console.log(`✓ ${nombre} (${((Date.now() - empezado) / 1000).toFixed(0)} s)${nota ? `: ${nota}` : ''}`);
  } catch (e) {
    fallos.push(nombre);
    console.log(`✗ ${nombre}: ${e.message.slice(0, 1200)}`);
    foto(`FALLA-${nombre.toLowerCase().replace(/[^a-záéíóúñ0-9]+/g, '-').slice(0, 40)}`);
  }
}

const datos = datosDeEjemplo();
const N = datos.entrenos.length;
const servidor = abrirServidor(8099);

/* Hace falta ser administrador para poner y leer los archivos de la aplicación. Recién arrancado,
   Android corta la conexión alguna vez al pedírselo, así que se insiste. */
for (let i = 1; ; i++) {
  let porQue = 'no deja ser administrador';
  try {
    adb('root');
    await dormir(2000);
    adb('wait-for-device');
    if (shell('id -u') === '0') break;
  } catch (e) {
    porQue = e.message;
  }
  if (i === 20) throw new Error(`No se puede preparar el teléfono: ${porQue}`);
  await dormir(2000);
}
/* Que salga el teclado en pantalla aunque el ordenador tenga uno: es lo que tapa cosas. */
shell('settings put secure show_ime_with_hard_keyboard 1');
shell('settings put secure immersive_mode_confirmations confirmed');
/* Sin la ventana de «la aplicación no responde»: taparía lo que hay que ver después de un fallo. */
shell('settings put global hide_error_dialogs 1');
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
  await dormir(1500);
  exigir(guardados().length === N, `En el archivo hay ${guardados().length} entrenos, y eran ${N}`);
  await tocar('Vale');
  foto('semana');
  return `${N} entrenos, abre en ${tarda} ms`;
});

await paso('Las cinco pestañas', async () => {
  for (const pestana of ['Entrenar', 'Rutinas', 'Progreso']) {
    await tocar(pestana);
    foto(pestana.toLowerCase());
  }
  await bajar();
  foto('progreso-mas-abajo');
  await tocar('Ejercicios');
  await buscarYTocar(/^Press de banca con barra/);
  foto('ejercicio');
  await bajar();
  await esperar('Cómo se hace');
  foto('ejercicio-mas-abajo');
  await tecla(ATRAS);
  await tocar('Semana');
  await esperar('Esta semana');
});

/** Contesta que sí si Android pregunta algo. Devuelve si ha preguntado. */
async function permitir(nombre) {
  for (let i = 0; i < 4; i++) {
    if (buscar(/^(Allow|Permitir)$/)) {
      foto(nombre);
      await tocar(/^(Allow|Permitir)$/);
      return true;
    }
    await dormir(500);
  }
  return false;
}

let descansoHasta = 0;
await paso('Empezar un entreno y hacer una serie', async () => {
  await tocar(/^Empezar pecho y tríceps$/i);
  await esperar('Serie 1 hecha');
  foto('entreno');
  descansoHasta = Date.now() + 30_000;
  await tocar('Serie 1 hecha');
  const permiso = await permitir('permiso');
  for (let i = 0; i < 4; i++) await tocar('15 segundos más');
  descansoHasta += 60_000;
  foto('descanso');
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
  const cerrada = await cerrarPorMemoria();
  shell(`am start -W -n ${APP}/.MainActivity`);
  await esperar(/en marcha\. Volver al entreno/);
  foto('vuelve-en-pleno-descanso');
  const { descanso } = JSON.parse(shell(`cat /data/data/${APP}/files/fitlog/sesion.json`));
  exigir(descanso?.fin > Date.now(), 'El descanso se ha perdido');
  return cerrada ? undefined : 'aunque Android no la ha llegado a cerrar';
});

await paso('El aviso suena con la aplicación cerrada', async () => {
  const cerrada = await cerrarPorMemoria();
  while (Date.now() < descansoHasta + 30_000) {
    if (shell('dumpsys notification --noredact').includes('Descanso terminado')) break;
    await dormir(1000);
  }
  const retraso = ((Date.now() - descansoHasta) / 1000).toFixed(0);
  exigir(shell('dumpsys notification --noredact').includes('Descanso terminado'), 'No ha llegado ningún aviso');
  shell('cmd statusbar expand-notifications');
  await dormir(1500);
  foto('aviso');
  await tocar('Descanso terminado');
  await dormir(4000);
  foto('vuelve-del-aviso');
  exigir(delante() === APP, `Al tocar el aviso se abre ${delante()}`);
  return `${cerrada ? 'cerrada del todo' : 'seguía viva'}, con ${retraso} s de retraso`;
});

await paso('El entreno sigue donde estaba', async () => {
  const enCurso = guardados().find((e) => e.fin === null);
  exigir(enCurso, 'No hay ningún entreno a medias guardado');
  exigir(enCurso.ejercicios[0].series[0].hecha === true, 'La serie que se hizo no está');
  await abrir();
  await esperar(/en marcha\. Volver al entreno/);
  foto('en-marcha');
  await tocar(/en marcha\. Volver al entreno/);
  await esperar('Serie 2 hecha');
});

await paso('«Atrás» cierra lo de delante y nada más', async () => {
  await tocar(/^Serie 2, /);
  await esperar('Qué tipo de serie es');
  await tecla(ATRAS);
  exigir(!aLaVista().includes('Qué tipo de serie es'), 'La hoja sigue abierta');
  await esperar('Serie 2 hecha');
  await tecla(ATRAS);
  await esperar(/en marcha\. Volver al entreno/);
  await tocar('Progreso');
  await tecla(ATRAS);
  await esperar('Esta semana');
  await tecla(ATRAS);
  await dormir(1000);
  exigir(delante() !== APP, 'En la primera pantalla, «atrás» no sale de la aplicación');
});

await paso('Apuntar otro peso y terminar', async () => {
  await abrir();
  await tocar(/en marcha\. Volver al entreno/);
  await tocar(/kilos\. Tocar para escribirlo$/);
  for (const t of ['8', '2', 'Coma', '5']) await tocar(t);
  foto('teclado-numerico');
  await tocar('Listo');
  await tocar('Serie 2 hecha');
  await tocar('Ver el entreno mientras descansas');
  foto('descanso-pequeno');
  await terminarEntreno();
  const hechos = guardados();
  exigir(hechos.length === N + 1 && hechos.every((e) => e.fin), `Tendría que haber ${N + 1} entrenos terminados y hay ${hechos.filter((e) => e.fin).length}`);
  const pesos = hechos[0].ejercicios[0].series.filter((s) => s.hecha).map((s) => s.peso);
  exigir(pesos[1] === 82.5, `La segunda serie se ha guardado con ${pesos[1]} kg`);
  return `series de ${pesos.join(' y ')} kg`;
});

await paso('El teclado no tapa lo que se escribe', async () => {
  await tocar('Ejercicios');
  await escribir('cinta');
  foto('buscar');
  const seSabe = hayTeclado();
  await tocar(/^Cinta de correr/);
  foto('ficha-desde-la-busqueda');
  if (seSabe) exigir(!hayTeclado(), 'El teclado de la búsqueda se queda encima de la ficha');
  await tecla(ATRAS);
  await tocar('Crear un ejercicio');
  await escribir('Prueba');
  foto('crear-con-teclado');
  await esperar('Crear');
  await tecla(ATRAS);
  await tecla(ATRAS);
  return seSabe ? undefined : 'aunque este Android no dice si el teclado está abierto';
});

let copia = '';
await paso('Una copia sale del móvil', async () => {
  await abrir();
  await tocar('Ajustes', 20_000);
  await buscarYTocar('Guardar una copia');
  await dormir(3000);
  foto('guardar-como');
  await tocar(/^(save|guardar)$/i);
  await dormir(2500);
  foto('copia-guardada');
  copia = shell("find /sdcard/ -name 'fitlog-*.json' 2>/dev/null | head -1");
  exigir(copia, 'No aparece el archivo');
  const dentro = JSON.parse(adb('exec-out', 'cat', copia).toString());
  exigir(dentro.entrenos.length === N + 1, `La copia trae ${dentro.entrenos.length} entrenos`);
  exigir(dentro.entrenos[0].nombre.includes('tríceps'), `Se han estropeado las tildes: ${dentro.entrenos[0].nombre}`);
  await esperar(/Última copia: hoy|Última copia: ahora/);
  return copia;
});

await paso('Borrarlo todo y recuperarlo de la copia', async () => {
  await buscarYTocar('Empezar de cero');
  await tocar('Borrarlo todo');
  await dormir(1500);
  exigir(guardados().length === 0, 'No se ha borrado');
  exigir(shell(`ls /data/data/${APP}/app_flutter | grep -c json || true`) === '0', 'Quedan archivos de la aplicación anterior');
  await abrir();
  await dormir(2500);
  foto('vacia');
  await tocar('Ajustes', 20_000);
  await buscarYTocar('Restaurar una copia');
  await dormir(3000);
  foto('elegir-copia');
  await tocar(/^fitlog-.*json$/);
  await tocar('Restaurar', 10_000);
  await dormir(1500);
  foto('restaurada');
  exigir(guardados().length === N + 1, `Han vuelto ${guardados().length} entrenos de ${N + 1}`);
  return `${guardados().length} entrenos`;
});

await paso('Letra grande', async () => {
  shell('settings put system font_scale 1.3');
  await abrir();
  await dormir(3000);
  foto('letra-grande-semana');
  await tocar(/^Empezar /);
  await dormir(1500);
  foto('letra-grande-entreno');
  await tocar(/^Serie 1 hecha$/);
  foto('letra-grande-descanso');
  await tocar('Empezar ya');
  shell('settings put system font_scale 1.0');
});

await paso('Pantalla pequeña', async () => {
  shell('wm size 1080x1920; wm density 480');
  await dormir(2000);
  await abrir();
  await dormir(3000);
  foto('pequena-semana');
  await tocar(/en marcha\. Volver al entreno/);
  await dormir(1000);
  foto('pequena-entreno');
  await tocar(/^Serie \d hecha$/);
  foto('pequena-descanso');
  await tocar('Empezar ya');
  await terminarEntreno();
  shell('wm size reset; wm density reset');
  await dormir(2000);
});

await paso('Mover un ejercicio con el teclado abierto no mezcla lo escrito', async () => {
  const primerDia = () => JSON.parse(shell(`cat /data/data/${APP}/files/fitlog/rutinas.json`))[0].dias[0].ejercicios;
  const [banca, otro] = primerDia();
  await abrir();
  await tocar('Rutinas');
  await tocar(/^Empuje, tirón y pierna/);
  await tocar(/^Press de banca con barra/);
  await escribir('99', 'Repeticiones');
  foto('rutina-con-teclado');
  /* Sin cerrar antes el teclado, que es lo que haría cualquiera. */
  await tocar('Bajar');
  await dormir(1500);
  foto('rutina-movida');
  const [primero, segundo] = primerDia();
  exigir(segundo.ejercicioId === banca.ejercicioId && segundo.reps.includes('99'), `En el segundo puesto hay ${segundo.ejercicioId} con ${segundo.reps}`);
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
  await abrir();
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

await paso('Una versión nueva llega sola', async () => {
  servidor.publicar(siguiente);
  const desde = await ponerLaNueva('version-nueva');
  await esperar('Semana nueva', 30_000);
  foto('version-puesta');
  exigir(guardados().length === N + 2, `Tras cambiar de versión hay ${guardados().length} entrenos y eran ${N + 2}`);
  await abrir();
  await esperar('Semana nueva', 30_000);
  return `puesta ${desde}, y al volver a abrirla ahí sigue`;
});

await paso('Una versión rota no deja sin aplicación', async () => {
  servidor.publicar(rota);
  await ponerLaNueva('version-rota-lista');
  await dormir(6000);
  foto('version-rota');
  for (let intento = 1; intento <= 3; intento++) {
    await abrir();
    await dormir(5000);
    if (aLaVista().includes('Semana nueva')) {
      foto('recuperada');
      exigir(guardados().length === N + 2, 'Se han perdido entrenos');
      /* Y no la vuelve a ofrecer: al tocarla no pasaría nada. */
      const hasta = Date.now() + 12_000;
      while (Date.now() < hasta) exigir(!buscar('Hay una versión nueva'), 'Vuelve a ofrecer la versión que no arranca');
      return `vuelve a la anterior al abrirla por ${intento}ª vez`;
    }
  }
  throw new Error(`No se recupera. Hay: ${aLaVista().join(' | ').slice(0, 400)}`);
});

servidor.cerrar();
console.log(fallos.length ? `\nHan fallado ${fallos.length}: ${fallos.join(', ')}` : '\nTodo bien.');
process.exit(fallos.length ? 1 : 0);
