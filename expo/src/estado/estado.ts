/**
 * Lo que la aplicación sabe en cada momento, y las únicas puertas para cambiarlo.
 *
 * Todo vive en memoria y se guarda detrás. Se guarda **con retardo**: sumar discos a la barra son
 * cinco toques seguidos, y escribir el historial entero cinco veces para quedarse con el último
 * no tiene sentido. Lo pendiente se vuelca al irse la aplicación al fondo, que es cuando Android
 * puede llevársela; la promesa es que no hay que darle a guardar nunca.
 *
 * Cada cambio da una foto nueva y no toca la anterior. Es lo que permite que una pantalla sepa si
 * tiene que repintarse comparando dos referencias, en vez de recorrer cien entrenos.
 */

import { catalogoCon, EJERCICIOS, type Ejercicio } from '@comun/datos/ejercicios';
import { recordsBatidos, type Entreno, type RecordBatido } from '@comun/motor/entreno';
import { nuevoId } from '@comun/motor/ids';
import type { Medida } from '@comun/motor/medidas';
import { ordenarRutinas, type DiaDeRutina, type Rutina } from '@comun/motor/rutinas';
import { abrir, asentar, vaciar, type DiscoAntiguo } from '@/almacen/almacen';
import { crearCopia, fusionar, leerCopia } from '@/almacen/copia';
import { guardarJson, leerJson, type Disco } from '@/almacen/disco';
import { DATOS_VACIOS, ordenarEntrenos, ordenarMedidas, type Ajustes, type Datos } from '@/almacen/formato';
import { empezarEntreno } from '@/motor/sesion';
import type { Plan } from '@/motor/plan';

export interface Descanso {
  entrenoId: string;
  lineaId: string;
  /** La serie que se acaba de hacer. */
  serie: number;
  /** Se guarda cuándo acaba y no cuánto queda: así da igual que la aplicación se pare en medio. */
  comienzo: number;
  fin: number;
}

/** Por dónde se iba. Se guarda aparte porque no es historial: no va en las copias. */
export interface Sesion {
  lineaId: string | null;
  descanso: Descanso | null;
}

export interface Foto {
  cargando: boolean;
  datos: Datos;
  /** El de casa con los ejercicios propios delante. */
  catalogo: readonly Ejercicio[];
  porId: ReadonlyMap<string, Ejercicio>;
  /** El que no tiene fin. Sale de los datos y no de una variable aparte, para que no haya dos verdades. */
  enCurso: Entreno | null;
  /** Los terminados, que son los que cuentan para todo lo demás. */
  hechos: Entreno[];
  sesion: Sesion;
  /** Entrenos traídos de la versión anterior al abrir por primera vez. */
  traidos: number | null;
  /** La última escritura no salió. Se dice: lo contrario sería perder datos en silencio. */
  falloAlGuardar: boolean;
}

const SESION_VACIA: Sesion = { lineaId: null, descanso: null };

function catalogoDe(propios: Ejercicio[]): Pick<Foto, 'catalogo' | 'porId'> {
  const catalogo = propios.length > 0 ? catalogoCon(propios) : EJERCICIOS;
  return { catalogo, porId: new Map(catalogo.map((e) => [e.id, e])) };
}

function entrenosDe(entrenos: Entreno[], antes: Entreno[]): Pick<Foto, 'enCurso' | 'hechos'> {
  const hechos = entrenos.filter((e) => e.fin !== null);
  /* Mientras se entrena, los terminados no cambian: devolver la misma lista evita rehacer todas
     las cuentas del historial con cada disco que se pone. */
  const iguales = hechos.length === antes.length && hechos.every((e, i) => e === antes[i]);
  return { enCurso: entrenos.find((e) => e.fin === null) ?? null, hechos: iguales ? antes : hechos };
}

export type Estado = ReturnType<typeof crearEstado>;

export function crearEstado(disco: Disco, antiguo?: DiscoAntiguo, retardo = 400) {
  let foto: Foto = {
    cargando: true,
    datos: DATOS_VACIOS,
    ...catalogoDe([]),
    enCurso: null,
    hechos: [],
    sesion: SESION_VACIA,
    traidos: null,
    falloAlGuardar: false,
  };
  const oyentes = new Set<() => void>();
  const pendientes = new Map<string, ReturnType<typeof setTimeout>>();
  /** Las escrituras van en fila: dos a la vez sobre el mismo archivo se pisarían los nombres. */
  let cola: Promise<void> = Promise.resolve();

  function poner(cambio: Partial<Foto>) {
    foto = { ...foto, ...cambio };
    for (const avisar of oyentes) avisar();
  }

  function encolar(tarea: () => Promise<void>) {
    cola = cola.then(tarea).then(
      () => {
        if (foto.falloAlGuardar) poner({ falloAlGuardar: false });
      },
      () => {
        if (!foto.falloAlGuardar) poner({ falloAlGuardar: true });
      },
    );
    return cola;
  }

  function escribir(nombre: string) {
    clearTimeout(pendientes.get(nombre));
    pendientes.delete(nombre);
    /* Se lee la foto al escribir y no al encolar: si entretanto ha cambiado, se guarda lo último. */
    return encolar(() =>
      guardarJson(disco, nombre, nombre === 'sesion' ? foto.sesion : foto.datos[nombre as keyof Datos]),
    );
  }

  function programar(nombre: string, ya = false) {
    clearTimeout(pendientes.get(nombre));
    if (ya) void escribir(nombre);
    else pendientes.set(nombre, setTimeout(() => void escribir(nombre), retardo));
  }

  /** Cambia una colección, recalcula lo que cuelga de ella y la manda a guardar. */
  function cambiar(parcial: Partial<Datos>, ya = false) {
    poner({
      datos: { ...foto.datos, ...parcial },
      ...(parcial.ejercicios ? catalogoDe(parcial.ejercicios) : {}),
      ...(parcial.entrenos ? entrenosDe(parcial.entrenos, foto.hechos) : {}),
    });
    for (const nombre of Object.keys(parcial)) programar(nombre, ya);
  }

  function ponerSesion(parcial: Partial<Sesion>) {
    poner({ sesion: { ...foto.sesion, ...parcial } });
    programar('sesion');
  }

  const ahora = () => new Date().toISOString();

  const estado = {
    leer: () => foto,

    suscribir(avisar: () => void) {
      oyentes.add(avisar);
      return () => void oyentes.delete(avisar);
    },

    async abrir() {
      const apertura = await abrir(disco, antiguo);
      const guardada = (await leerJson(disco, 'sesion').catch(() => null)) as Partial<Sesion> | null;
      const sesion = { ...SESION_VACIA, ...guardada };
      const { enCurso, hechos } = entrenosDe(apertura.datos.entrenos, []);
      poner({
        cargando: false,
        datos: apertura.datos,
        ...catalogoDe(apertura.datos.ejercicios),
        enCurso,
        hechos,
        traidos: apertura.traidos,
        /* Un descanso sólo sigue en pie si es de este entreno y no ha terminado ya. */
        sesion:
          enCurso && sesion.descanso?.entrenoId === enCurso.id && sesion.descanso.fin > Date.now()
            ? sesion
            : { ...SESION_VACIA, lineaId: enCurso ? sesion.lineaId : null },
      });
      if (apertura.porAsentar) void encolar(() => asentar(disco, apertura));
    },

    /** Escribe ya todo lo que estuviera esperando y no vuelve hasta que está en el disco. */
    async guardarYa() {
      for (const nombre of [...pendientes.keys()]) void escribir(nombre);
      await cola;
    },

    olvidarTraidos: () => poner({ traidos: null }),

    cambiarAjustes: (parcial: Partial<Ajustes>) => cambiar({ ajustes: { ...foto.datos.ajustes, ...parcial } }),

    // ─────────────── Entrenos ───────────────

    /**
     * Empieza un entreno. Si ya hay uno en marcha devuelve ése: dos a la vez no tiene sentido, y
     * perder el que estaba a medias por un toque de más sería mucho peor.
     */
    empezar(plan?: Plan): Entreno {
      if (foto.enCurso) return foto.enCurso;
      const entreno = empezarEntreno(foto.hechos, foto.datos.ajustes.descansoPorDefecto, plan);
      poner({ sesion: { lineaId: entreno.ejercicios[0]?.id ?? null, descanso: null } });
      programar('sesion');
      /* Se guarda ya: si Android se lleva la aplicación en los primeros segundos, no debe desaparecer. */
      cambiar({ entrenos: ordenarEntrenos([entreno, ...foto.datos.entrenos]) }, true);
      return entreno;
    },

    cambiarEntreno(id: string, cambio: (e: Entreno) => Entreno) {
      cambiar({
        entrenos: foto.datos.entrenos.map((e) => (e.id === id ? { ...cambio(e), id, actualizadoEn: ahora() } : e)),
      });
    },

    /** Cierra el entreno y devuelve los récords que haya batido. */
    terminar(id: string): RecordBatido[] {
      const entreno = foto.datos.entrenos.find((e) => e.id === id);
      if (!entreno) return [];
      const cerrado = { ...entreno, fin: ahora(), actualizadoEn: ahora() };
      const batidos = recordsBatidos(cerrado, foto.hechos);
      ponerSesion(SESION_VACIA);
      cambiar({ entrenos: foto.datos.entrenos.map((e) => (e.id === id ? cerrado : e)) }, true);
      return batidos;
    },

    borrarEntreno(id: string) {
      if (foto.enCurso?.id === id) ponerSesion(SESION_VACIA);
      cambiar({ entrenos: foto.datos.entrenos.filter((e) => e.id !== id) }, true);
    },

    irA: (lineaId: string | null) => {
      if (foto.sesion.lineaId !== lineaId) ponerSesion({ lineaId });
    },

    descansar: (descanso: Descanso | null) => ponerSesion({ descanso }),

    // ─────────────── Rutinas ───────────────

    guardarRutina(rutina: Rutina, ya = false) {
      const tocada = { ...rutina, actualizadoEn: ahora() };
      const otras = foto.datos.rutinas.filter((r) => r.id !== rutina.id);
      cambiar({ rutinas: ordenarRutinas([...otras, tocada]) }, ya);
    },

    duplicarRutina(rutina: Rutina): Rutina {
      /* Los días también estrenan id: si lo compartieran, «qué toca hoy» confundiría la copia con
         la original. */
      const copia: Rutina = {
        ...rutina,
        id: nuevoId(),
        nombre: `${rutina.nombre} (copia)`,
        favorita: false,
        dias: rutina.dias.map((d) => ({ ...d, id: nuevoId(), ejercicios: d.ejercicios.map((e) => ({ ...e })) })),
      };
      estado.guardarRutina(copia, true);
      return copia;
    },

    anadirDia(rutinaId: string, dia: DiaDeRutina) {
      const rutina = foto.datos.rutinas.find((r) => r.id === rutinaId);
      if (rutina) estado.guardarRutina({ ...rutina, dias: [...rutina.dias, dia] }, true);
    },

    borrarRutina: (id: string) => cambiar({ rutinas: foto.datos.rutinas.filter((r) => r.id !== id) }, true),

    // ─────────────── Ejercicios propios ───────────────

    guardarEjercicio(ejercicio: Ejercicio) {
      const otros = foto.datos.ejercicios.filter((e) => e.id !== ejercicio.id);
      cambiar({ ejercicios: [...otros, { ...ejercicio, propio: true }] }, true);
    },

    borrarEjercicio: (id: string) => cambiar({ ejercicios: foto.datos.ejercicios.filter((e) => e.id !== id) }, true),

    // ─────────────── Medidas ───────────────

    guardarMedida(medida: Medida) {
      const otras = foto.datos.medidas.filter((m) => m.id !== medida.id);
      cambiar({ medidas: ordenarMedidas([...otras, { ...medida, actualizadoEn: ahora() }]) }, true);
    },

    borrarMedida: (id: string) => cambiar({ medidas: foto.datos.medidas.filter((m) => m.id !== id) }, true),

    // ─────────────── Copias ───────────────

    copia: () => crearCopia(foto.datos),

    apuntarCopia: () => cambiar({ ajustes: { ...foto.datos.ajustes, ultimaCopia: ahora() } }, true),

    /**
     * Restaura una copia y devuelve cuántas cosas ha traído. También cuenta como tener una copia:
     * el archivo que se acaba de leer existe fuera de este móvil, y un móvil nuevo que saluda con
     * «tienes 200 entrenos sin copia» enseña a no hacer caso de los avisos.
     */
    restaurar(texto: string): number {
      const { datos, importados } = fusionar(foto.datos, leerCopia(texto));
      cambiar({ ...datos, ajustes: { ...datos.ajustes, ultimaCopia: ahora() } }, true);
      return importados;
    },

    async empezarDeCero() {
      for (const espera of pendientes.values()) clearTimeout(espera);
      pendientes.clear();
      poner({ datos: DATOS_VACIOS, ...catalogoDe([]), enCurso: null, hechos: [], sesion: SESION_VACIA });
      await encolar(async () => {
        await vaciar(disco, antiguo);
      });
    },
  };

  return estado;
}
