/** Una semana vista de un golpe: qué se hizo cada día y en qué se ha mejorado. */

import type { Ejercicio, Grupo } from '@comun/datos/ejercicios';
import {
  estaEnCurso,
  resumenDeCardio,
  serieCuenta,
  seriesHechas,
  volumenDeEntreno,
  type Entreno,
  type ResumenDeCardio,
  type SerieRegistrada,
} from '@comun/motor/entreno';
import { sumarDias, type ClaveDia } from '@comun/motor/fechas';

export interface DiaDeLaSemana {
  fecha: ClaveDia;
  entrenos: Entreno[];
  volumen: number;
  /** En una palabra, qué se entrenó: «Pecho», «Pierna», «Cinta». */
  rotulo: string;
  soloCardio: boolean;
}

export interface Semana {
  lunes: ClaveDia;
  dias: DiaDeLaSemana[];
  entrenos: Entreno[];
  series: number;
  volumen: number;
  cardio: ResumenDeCardio;
}

/** Los dieciocho grupos caben mal debajo de un disco; las partes del cuerpo, sí. */
const PARTE: Record<Grupo, string> = {
  Pecho: 'Pecho',
  Espalda: 'Espalda',
  Trapecio: 'Espalda',
  Lumbares: 'Espalda',
  Hombros: 'Hombro',
  Bíceps: 'Brazo',
  Tríceps: 'Brazo',
  Antebrazo: 'Brazo',
  Cuádriceps: 'Pierna',
  Isquiotibiales: 'Pierna',
  Glúteos: 'Pierna',
  Aductores: 'Pierna',
  Abductores: 'Pierna',
  Gemelos: 'Pierna',
  Abdomen: 'Abdomen',
  Cuello: 'Cuello',
  'Cuerpo completo': 'Completo',
  Cardio: 'Cardio',
};

/** Lo que más se trabajó, contando series. El cardio sólo da nombre al día si no hubo nada más. */
export function rotuloDelDia(entrenos: Entreno[], porId: ReadonlyMap<string, Ejercicio>): { rotulo: string; soloCardio: boolean } {
  const cuenta = new Map<string, number>();
  let cardio = false;
  for (const linea of entrenos.flatMap((e) => e.ejercicios)) {
    const n = linea.series.filter(serieCuenta).length;
    const ejercicio = porId.get(linea.ejercicioId);
    if (n === 0 || !ejercicio) continue;
    if (ejercicio.grupo === 'Cardio') {
      cardio = true;
      continue;
    }
    const parte = PARTE[ejercicio.grupo];
    cuenta.set(parte, (cuenta.get(parte) ?? 0) + n);
  }
  const [mejor] = [...cuenta.entries()].sort((a, b) => b[1] - a[1]);
  if (mejor) return { rotulo: mejor[0], soloCardio: false };
  return { rotulo: cardio ? 'Cardio' : '', soloCardio: cardio };
}

export function semanaDe(
  todos: Entreno[],
  catalogo: readonly Ejercicio[],
  porId: ReadonlyMap<string, Ejercicio>,
  lunes: ClaveDia,
): Semana {
  const domingo = sumarDias(lunes, 6);
  const entrenos = todos.filter((e) => !estaEnCurso(e) && e.fecha >= lunes && e.fecha <= domingo);
  return {
    lunes,
    entrenos,
    dias: Array.from({ length: 7 }, (_, i) => {
      const fecha = sumarDias(lunes, i);
      const delDia = entrenos.filter((e) => e.fecha === fecha);
      return {
        fecha,
        entrenos: delDia,
        volumen: delDia.reduce((t, e) => t + volumenDeEntreno(e), 0),
        ...rotuloDelDia(delDia, porId),
      };
    }),
    series: entrenos.reduce((t, e) => t + seriesHechas(e), 0),
    volumen: entrenos.reduce((t, e) => t + volumenDeEntreno(e), 0),
    cardio: resumenDeCardio(entrenos, catalogo),
  };
}

export interface Subida {
  ejercicioId: string;
  /** Los kilos de más, o cero si lo que ha subido son las repeticiones. */
  kilos: number;
  repeticiones: number;
  ahora: { peso?: number; reps: number };
}

/** La serie más pesada, y a igual peso la de más repeticiones. */
function laMasFuerte(series: SerieRegistrada[]): SerieRegistrada | null {
  let mejor: SerieRegistrada | null = null;
  for (const s of series) {
    if (!serieCuenta(s) || !s.reps) continue;
    const [p, q] = [s.peso ?? 0, mejor?.peso ?? 0];
    if (!mejor || p > q || (p === q && s.reps > (mejor.reps ?? 0))) mejor = s;
  }
  return mejor;
}

const seriesDe = (e: Entreno, id: string) => e.ejercicios.filter((l) => l.ejercicioId === id).flatMap((l) => l.series);

/**
 * En qué se ha mejorado esta semana, comparado con la última vez antes de ella.
 *
 * Se compara con la sesión anterior y no con el récord de siempre: tras un mes parado, volver a
 * subir dos kilos y medio es una mejora aunque el récord siga lejos, y verlo es lo que anima a
 * seguir. Los récords ya tienen su sitio en Progreso.
 */
export function subidasDe(semana: Semana, todos: Entreno[]): Subida[] {
  const previos = todos.filter((e) => !estaEnCurso(e) && e.fecha < semana.lunes);
  const ids = new Set(semana.entrenos.flatMap((e) => e.ejercicios.map((l) => l.ejercicioId)));
  const subidas: Subida[] = [];
  for (const ejercicioId of ids) {
    const ahora = laMasFuerte(semana.entrenos.flatMap((e) => seriesDe(e, ejercicioId)));
    if (!ahora) continue;
    let antes: SerieRegistrada | null = null;
    let cuando = '';
    for (const e of previos) {
      if (e.fecha <= cuando) continue;
      const mejor = laMasFuerte(seriesDe(e, ejercicioId));
      if (mejor) [antes, cuando] = [mejor, e.fecha];
    }
    if (!antes) continue;
    const kilos = Math.round(((ahora.peso ?? 0) - (antes.peso ?? 0)) * 1000) / 1000;
    const repeticiones = (ahora.reps ?? 0) - (antes.reps ?? 0);
    if (kilos > 0 || (kilos === 0 && repeticiones > 0)) {
      subidas.push({
        ejercicioId,
        kilos,
        repeticiones: kilos > 0 ? 0 : repeticiones,
        ahora: { ...(ahora.peso ? { peso: ahora.peso } : {}), reps: ahora.reps! },
      });
    }
  }
  return subidas.sort((a, b) => b.kilos - a.kilos || b.repeticiones - a.repeticiones);
}
