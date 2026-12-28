/**
 * Las rutinas: qué son y cómo sale una de un entreno ya hecho.
 *
 * Son funciones puras, sin saber dónde se guardan. Estaban dentro del almacén del navegador y
 * salieron de ahí cuando hicieron falta también en el móvil: el cálculo es el mismo en los dos
 * sitios, y tenerlo dos veces es tenerlo mal en uno.
 */

import type { Entreno, SerieRegistrada } from './entreno';
import { claveDia } from './fechas';
import { nuevoId } from './ids';

/**
 * Un ejercicio dentro de una rutina: lo que uno *pretende* hacer.
 *
 * Las repeticiones son texto (`'8-10'`, `'al fallo'`) y no un número porque una rutina se
 * escribe como se habla. El número exacto se apunta al hacer la serie, que es donde sí
 * tiene que ser un número.
 */
export interface PlantillaEjercicio {
  ejercicioId: string;
  series: number;
  reps: string;
  peso?: number;
  descanso: number;
  notas?: string;
}

/**
 * Un día de la rutina. Una rutina tiene varios días porque así se entrena: «Torso /
 * Pierna», «Empuje / Tirón / Pierna». Guardarlo como una lista plana de ejercicios
 * obligaría a crear cinco rutinas distintas y a no poder verlas como un plan.
 */
export interface DiaDeRutina {
  id: string;
  nombre: string;
  ejercicios: PlantillaEjercicio[];
}

export interface Rutina {
  id: string;
  actualizadoEn: string;
  nombre: string;
  descripcion?: string;
  dias: DiaDeRutina[];
  /** Se muestra primero y se propone al empezar a entrenar. */
  favorita?: boolean;
}

/** Las repeticiones como se escriben en una rutina: `10`, `8-10`, `45 s` o `5 km`. */
export function repsDeSeries(series: SerieRegistrada[]): string {
  const reps = series.map((s) => s.reps).filter((r): r is number => typeof r === 'number');
  if (reps.length > 0) {
    const min = Math.min(...reps);
    const max = Math.max(...reps);
    return min === max ? `${min}` : `${min}-${max}`;
  }
  /* Isométricos y cardio no tienen repeticiones; se apunta lo que sí tienen. */
  const segundos = series.map((s) => s.segundos).filter((x): x is number => typeof x === 'number');
  if (segundos.length > 0) {
    const max = Math.max(...segundos);
    return max >= 60 && max % 60 === 0 ? `${max / 60} min` : `${max} s`;
  }
  const distancias = series.map((s) => s.distancia).filter((x): x is number => typeof x === 'number');
  if (distancias.length > 0) {
    const max = Math.max(...distancias);
    return `${Number.isInteger(max) ? max : max.toFixed(1)} km`;
  }
  return '8-10';
}

/** El peso más alto de las series, que es el que uno intenta repetir. */
export function pesoDeSeries(series: SerieRegistrada[]): number | undefined {
  const pesos = series.map((s) => s.peso).filter((p): p is number => typeof p === 'number' && p > 0);
  return pesos.length > 0 ? Math.max(...pesos) : undefined;
}

/**
 * El día de rutina que sale de un entreno ya hecho.
 *
 * Existe porque los entrenos buenos casi siempre nacen sueltos: uno entra sin plan, va
 * eligiendo sobre la marcha y al terminar piensa «esto lo quiero repetir». Volver a
 * escribirlo a mano en una rutina es media docena de formularios, y por eso no se hace.
 *
 * Se copia **lo que se hizo de verdad**: las series marcadas y sin calentamiento, las
 * repeticiones como rango si variaron, y el peso más alto, que es el que uno intenta
 * repetir o superar.
 */
export function diaDesdeEntreno(entreno: Entreno, nombre?: string): DiaDeRutina {
  return {
    id: nuevoId(),
    nombre: nombre ?? entreno.nombre,
    ejercicios: entreno.ejercicios.map((linea) => {
      const cuentan = linea.series.filter((s) => s.hecha && s.tipo !== 'calentamiento');
      /* Si no se marcó ninguna se cuentan todas: mejor eso que un día vacío. */
      const series = cuentan.length > 0 ? cuentan : linea.series;
      return {
        ejercicioId: linea.ejercicioId,
        series: Math.max(1, series.length),
        reps: repsDeSeries(series),
        peso: pesoDeSeries(series),
        descanso: linea.descanso,
        notas: linea.notas,
      };
    }),
  };
}

/** Una rutina nueva de un solo día, sacada de un entreno. */
export function rutinaDesdeEntreno(entreno: Entreno, nombre?: string, nombreDelDia?: string): Rutina {
  return {
    id: nuevoId(),
    actualizadoEn: new Date().toISOString(),
    nombre: nombre ?? entreno.nombre,
    dias: [diaDesdeEntreno(entreno, nombreDelDia ?? 'Día 1')],
  };
}

export function rutinaVacia(nombre = 'Rutina nueva'): Rutina {
  return {
    id: nuevoId(),
    actualizadoEn: new Date().toISOString(),
    nombre,
    dias: [{ id: nuevoId(), nombre: 'Día 1', ejercicios: [] }],
  };
}

/** Un entreno recién empezado. */
export function entrenoVacio(nombre = 'Entreno libre'): Entreno {
  const ahora = new Date();
  return {
    id: nuevoId(),
    actualizadoEn: ahora.toISOString(),
    fecha: claveDia(ahora),
    nombre,
    rutinaId: null,
    diaId: null,
    comienzo: ahora.toISOString(),
    fin: null,
    ejercicios: [],
  };
}

/**
 * Las favoritas primero y después por nombre: la que se usa cada semana arriba, y el resto
 * donde uno espera encontrarlo.
 */
export function ordenarRutinas(rutinas: Rutina[]): Rutina[] {
  return [...rutinas].sort(
    (a, b) =>
      Number(Boolean(b.favorita)) - Number(Boolean(a.favorita)) ||
      a.nombre.localeCompare(b.nombre),
  );
}
