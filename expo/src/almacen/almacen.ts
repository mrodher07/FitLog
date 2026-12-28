/**
 * Leer todo al abrir y guardar cada cosa cuando cambia.
 *
 * La primera vez que se abre esta versión se traen los datos de la anterior, la de Flutter. Las
 * dos son la misma aplicación para Android —mismo nombre interno, misma firma—, así que al
 * instalar una encima de la otra la carpeta de datos se queda donde estaba. Se **copian**, no se
 * mueven: los archivos viejos no se tocan, y si algo saliera mal seguirían ahí.
 */

import { ordenarRutinas } from '@comun/motor/rutinas';
import { coleccionesDe, fusionar } from './copia';
import { borrarJson, guardarJson, leerJson, type Disco } from './disco';
import { ajustesDe, DATOS_VACIOS, ordenarEntrenos, ordenarMedidas, type Datos } from './formato';
import { arreglarTildesEn } from './tildes';

export const COLECCIONES = ['entrenos', 'rutinas', 'ejercicios', 'medidas', 'ajustes'] as const;
export type Coleccion = (typeof COLECCIONES)[number];

/** La carpeta de la aplicación anterior. Se lee, y sólo se borra si se pide borrarlo todo. */
export type DiscoAntiguo = Pick<Disco, 'leer' | 'borrar'>;

async function leerTodo(disco: DiscoAntiguo): Promise<Record<Coleccion, unknown>> {
  const partes = await Promise.all(COLECCIONES.map((nombre) => leerSuelto(disco, nombre)));
  return Object.fromEntries(COLECCIONES.map((nombre, i) => [nombre, partes[i]])) as Record<Coleccion, unknown>;
}

async function leerSuelto(disco: DiscoAntiguo, nombre: string): Promise<unknown> {
  try {
    return JSON.parse((await disco.leer(`${nombre}.json`)) ?? 'null');
  } catch {
    return null;
  }
}

export interface Apertura {
  datos: Datos;
  /** Cuántos entrenos se acaban de traer de la versión anterior, si se ha traído algo. */
  traidos: number | null;
  /** Falta dejar escrito lo que se ha traído. Ver `asentar`. */
  porAsentar: boolean;
}

/** Lee todo. No escribe nada: así la aplicación se abre aunque el móvil no tenga ni un hueco. */
export async function abrir(disco: Disco, antiguo?: DiscoAntiguo): Promise<Apertura> {
  const crudo = Object.fromEntries(
    await Promise.all(COLECCIONES.map(async (nombre) => [nombre, await leerJson(disco, nombre)])),
  ) as Record<Coleccion, unknown>;

  const mias = coleccionesDe(crudo);
  const datos: Datos = {
    entrenos: ordenarEntrenos(mias.entrenos),
    rutinas: ordenarRutinas(mias.rutinas),
    ejercicios: mias.ejercicios,
    medidas: ordenarMedidas(mias.medidas),
    ajustes: ajustesDe(crudo.ajustes),
  };
  if (!antiguo || (await leerJson(disco, 'migracion')) !== null) {
    return { datos, traidos: null, porAsentar: false };
  }

  const viejo = await leerTodo(antiguo);
  if (COLECCIONES.every((nombre) => viejo[nombre] === null)) {
    return { datos, traidos: null, porAsentar: true };
  }
  const deAntes = coleccionesDe(viejo);
  const { datos: juntos } = fusionar(datos, deAntes);
  /* Un entreno a medias en la versión vieja sigue a medias aquí: lo normal es actualizar en el
     sofá, pero puede tocar en mitad de uno. */
  const enCurso = deAntes.entrenos.find((e) => e.fin === null);
  const yaHayUno = datos.entrenos.some((e) => e.fin === null);
  const entrenos = enCurso && !yaHayUno
    ? ordenarEntrenos(juntos.entrenos.map((e) => (e.id === enCurso.id ? enCurso : e)))
    : juntos.entrenos;
  return {
    datos: {
      ...juntos,
      entrenos,
      ajustes: crudo.ajustes === null ? ajustesDe(arreglarTildesEn(viejo.ajustes)) : datos.ajustes,
    },
    traidos: entrenos.length,
    porAsentar: true,
  };
}

/**
 * Escribe lo traído de la versión anterior. La marca va lo último: si el móvil se apaga a mitad,
 * la próxima vez se repite entero, y como se junta por id no se duplica nada.
 */
export async function asentar(disco: Disco, { datos, traidos }: Apertura): Promise<void> {
  if (traidos !== null) {
    for (const nombre of COLECCIONES) await guardarJson(disco, nombre, datos[nombre]);
  }
  await guardarJson(disco, 'migracion', { cuando: new Date().toISOString(), entrenos: traidos });
}

/**
 * Empezar de cero. Se borra también lo que dejó la aplicación anterior: no se ve, pero sigue
 * siendo suyo, y quien toca «borrarlo todo» entiende todo. La marca de la migración se queda.
 */
export async function vaciar(disco: Disco, antiguo?: DiscoAntiguo): Promise<Datos> {
  for (const nombre of COLECCIONES) {
    await borrarJson(disco, nombre);
    await antiguo?.borrar(`${nombre}.json`);
  }
  return DATOS_VACIOS;
}
