/**
 * La copia de seguridad: un archivo con todo, para no depender de este móvil.
 *
 * El formato es el mismo que el de la versión web y el de la aplicación anterior, a propósito:
 * una copia hecha con cualquiera de las tres se puede restaurar en las otras.
 */

import type { Ejercicio } from '@comun/datos/ejercicios';
import {
  ejercicioDe,
  entrenoDe,
  listaDe,
  medidaDe,
  ordenarEntrenos,
  ordenarMedidas,
  rutinaDe,
  type Datos,
} from './formato';
import { ordenarRutinas } from '@comun/motor/rutinas';
import { arreglarTildesEn } from './tildes';

export type Colecciones = Omit<Datos, 'ajustes'>;

export function crearCopia(datos: Datos, ahora = new Date()): string {
  return JSON.stringify({ version: 1, exportadoEn: ahora.toISOString(), ...datos }, null, 2);
}

/** Lo que hay en una copia. Lanza un error con un texto que se puede enseñar si no es una copia. */
export function leerCopia(contenido: string): Colecciones {
  let crudo: unknown;
  try {
    /* Algunos programas ponen una marca invisible al principio del archivo, y con ella deja de
       ser JSON. */
    crudo = JSON.parse(contenido.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('Ese archivo no se entiende. ¿Seguro que es una copia de FitLog?');
  }
  const claves = ['entrenos', 'rutinas', 'ejercicios', 'medidas'] as const;
  const c = crudo as Partial<Record<(typeof claves)[number], unknown>> | null;
  if (typeof c !== 'object' || c === null || !claves.some((k) => Array.isArray(c[k]))) {
    throw new Error('Ese archivo no es una copia de FitLog.');
  }
  return coleccionesDe(c);
}

/** Las cuatro listas, limpias y con las tildes arregladas. */
export function coleccionesDe(c: Partial<Record<keyof Colecciones, unknown>>): Colecciones {
  return {
    entrenos: listaDe(arreglarTildesEn(c.entrenos), entrenoDe),
    rutinas: listaDe(arreglarTildesEn(c.rutinas), rutinaDe),
    ejercicios: listaDe(arreglarTildesEn(c.ejercicios), ejercicioDe),
    medidas: listaDe(arreglarTildesEn(c.medidas), medidaDe),
  };
}

function juntar<T extends { id: string; actualizadoEn?: string }>(tengo: T[], llegan: T[]): [T[], number] {
  const porId = new Map(tengo.map((r) => [r.id, r]));
  let nuevos = 0;
  for (const llega of llegan) {
    const previo = porId.get(llega.id);
    if (previo && (previo.actualizadoEn ?? '') > (llega.actualizadoEn ?? '')) continue;
    /* Lo idéntico no se cuenta como importado: decir «42 registros» al restaurar dos veces la
       misma copia haría pensar que se ha duplicado algo. */
    if (previo && JSON.stringify(previo) === JSON.stringify(llega)) continue;
    porId.set(llega.id, llega);
    nuevos += 1;
  }
  return [[...porId.values()], nuevos];
}

/**
 * Junta lo que llega con lo que hay. No borra nada: une por id y, si chocan, gana lo tocado más
 * tarde. Así restaurar dos veces la misma copia no duplica, y traer la del móvil viejo no se
 * lleva por delante lo de aquí.
 *
 * Un entreno que en la copia estaba a medias llega terminado: el que está en curso es el de este
 * móvil, y despertarse con un entreno de hace tres meses en marcha no lo quiere nadie.
 */
export function fusionar(tengo: Datos, llega: Colecciones): { datos: Datos; importados: number } {
  const miEnCurso = tengo.entrenos.find((e) => e.fin === null)?.id;
  const [entrenos, a] = juntar(
    tengo.entrenos,
    llega.entrenos.map((e) =>
      e.fin === null && e.id !== miEnCurso
        ? { ...e, fin: e.actualizadoEn > e.comienzo ? e.actualizadoEn : e.comienzo }
        : e,
    ),
  );
  const [rutinas, b] = juntar(tengo.rutinas, llega.rutinas);
  const [ejercicios, c] = juntar<Ejercicio>(tengo.ejercicios, llega.ejercicios);
  const [medidas, d] = juntar(tengo.medidas, llega.medidas);
  return {
    datos: {
      entrenos: ordenarEntrenos(entrenos),
      rutinas: ordenarRutinas(rutinas),
      ejercicios,
      medidas: ordenarMedidas(medidas),
      ajustes: tengo.ajustes,
    },
    importados: a + b + c + d,
  };
}
