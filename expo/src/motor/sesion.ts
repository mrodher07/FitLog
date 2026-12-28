/**
 * Lo que se puede hacer con un entreno en marcha.
 *
 * Son funciones que reciben un entreno y devuelven otro, sin tocar el que se les da. Así la
 * pantalla sabe qué ha cambiado sin compararlo todo, y se puede probar cada regla —cuál es la
 * serie que toca, qué peso se propone— sin abrir la aplicación.
 */

import type { Ejercicio } from '@comun/datos/ejercicios';
import {
  lugaresUsados,
  serieVacia,
  ultimaVezDe,
  type EjercicioDelEntreno,
  type Entreno,
  type SerieRegistrada,
  type TipoDeSerie,
} from '@comun/motor/entreno';
import { nuevoId } from '@comun/motor/ids';
import { entrenoVacio, type DiaDeRutina, type Rutina } from '@comun/motor/rutinas';

/** Cuántas series se ponen al añadir un ejercicio que no viene de ninguna rutina. */
export const SERIES_DE_SERIE = 3;

/** Lo que puede llevar un entreno sin tocarse para dar por hecho que se sigue con él. */
const SIGUE_CON_EL = 2 * 60 * 60_000;

/**
 * Si al abrir la aplicación hay que ir derecho al entreno. Android puede cerrarla en pleno descanso,
 * y quien vuelve quiere seguir donde estaba, no buscarlo desde la portada. Si lleva horas sin
 * tocarse es que se olvidó terminarlo: entonces se abre por donde siempre, con su tira abajo.
 */
export function sigueEntrenando(enCurso: Pick<Entreno, 'actualizadoEn'> | null, ahora = Date.now()): boolean {
  return enCurso !== null && ahora - Date.parse(enCurso.actualizadoEn) < SIGUE_CON_EL;
}

/**
 * Un entreno nuevo, suelto o sacado de un día de una rutina.
 *
 * Las series nacen sin marcar: la plantilla dice cuántas van, no que ya estén hechas. El peso sí
 * se rellena, para no teclearlo. Y el sitio se hereda del último entreno, porque lo normal es
 * entrenar donde se entrenó ayer.
 */
export function empezarEntreno(
  entrenos: Entreno[],
  descansoPorDefecto: number,
  plan?: { rutina: Rutina; dia: DiaDeRutina },
): Entreno {
  const vacio = entrenoVacio(plan ? `${plan.rutina.nombre} · ${plan.dia.nombre}` : undefined);
  const lugar = lugaresUsados(entrenos)[0];
  return {
    ...vacio,
    ...(lugar ? { lugar } : {}),
    rutinaId: plan?.rutina.id ?? null,
    diaId: plan?.dia.id ?? null,
    ejercicios: (plan?.dia.ejercicios ?? []).map((p) => ({
      id: nuevoId(),
      ejercicioId: p.ejercicioId,
      descanso: p.descanso > 0 ? p.descanso : descansoPorDefecto,
      ...(p.notas ? { notas: p.notas } : {}),
      series: Array.from({ length: Math.max(1, p.series) }, () => ({
        ...serieVacia(),
        ...(p.peso ? { peso: p.peso } : {}),
      })),
    })),
  };
}

/** El cardio se hace de una vez; todo lo demás, por series. */
export function anadirEjercicios(entreno: Entreno, ejercicios: Ejercicio[], descanso: number): Entreno {
  return {
    ...entreno,
    ejercicios: [
      ...entreno.ejercicios,
      ...ejercicios.map((e) => ({
        id: nuevoId(),
        ejercicioId: e.id,
        descanso,
        series: Array.from({ length: e.medida === 'distancia-tiempo' ? 1 : SERIES_DE_SERIE }, () => serieVacia()),
      })),
    ],
  };
}

export function cambiarLinea(
  entreno: Entreno,
  lineaId: string,
  cambio: (linea: EjercicioDelEntreno) => EjercicioDelEntreno,
): Entreno {
  return { ...entreno, ejercicios: entreno.ejercicios.map((l) => (l.id === lineaId ? cambio(l) : l)) };
}

export function quitarLinea(entreno: Entreno, lineaId: string): Entreno {
  return { ...entreno, ejercicios: entreno.ejercicios.filter((l) => l.id !== lineaId) };
}

/** Mueve un ejercicio un puesto, por si la máquina que tocaba está ocupada. */
export function moverLinea(entreno: Entreno, lineaId: string, pasos: 1 | -1): Entreno {
  const i = entreno.ejercicios.findIndex((l) => l.id === lineaId);
  const j = i + pasos;
  if (i < 0 || j < 0 || j >= entreno.ejercicios.length) return entreno;
  const ejercicios = [...entreno.ejercicios];
  [ejercicios[i], ejercicios[j]] = [ejercicios[j], ejercicios[i]];
  return { ...entreno, ejercicios };
}

export function cambiarSerie(
  linea: EjercicioDelEntreno,
  indice: number,
  cambio: Partial<SerieRegistrada>,
): EjercicioDelEntreno {
  return { ...linea, series: linea.series.map((s, i) => (i === indice ? { ...s, ...cambio } : s)) };
}

/** Una serie más, igual que la última que contaba. */
export function anadirSerie(linea: EjercicioDelEntreno): EjercicioDelEntreno {
  const ultima = [...linea.series].reverse().find((s) => s.tipo !== 'calentamiento');
  const { peso, reps, segundos, distancia } = ultima ?? {};
  const nueva: SerieRegistrada = {
    ...serieVacia(),
    ...(peso !== undefined ? { peso } : {}),
    ...(reps !== undefined ? { reps } : {}),
    ...(segundos !== undefined ? { segundos } : {}),
    ...(distancia !== undefined ? { distancia } : {}),
  };
  return { ...linea, series: [...linea.series, nueva] };
}

export function quitarSerie(linea: EjercicioDelEntreno, indice: number): EjercicioDelEntreno {
  if (linea.series.length <= 1) return linea;
  return { ...linea, series: linea.series.filter((_, i) => i !== indice) };
}

/** La primera sin hacer, o `null` si están todas. */
export function seriePendiente(linea: EjercicioDelEntreno): number | null {
  const i = linea.series.findIndex((s) => !s.hecha);
  return i < 0 ? null : i;
}

/**
 * Cuál sería el siguiente ejercicio al terminar uno: el primero que quede a medias **después**,
 * y si no hay, el primero de los que se saltaron. Así, dejar la prensa para luego porque está
 * ocupada no obliga a acordarse de volver.
 */
export function siguienteLinea(entreno: Entreno, lineaId: string): EjercicioDelEntreno | null {
  const i = entreno.ejercicios.findIndex((l) => l.id === lineaId);
  const orden = [...entreno.ejercicios.slice(i + 1), ...entreno.ejercicios.slice(0, Math.max(0, i))];
  return orden.find((l) => seriePendiente(l) !== null) ?? null;
}

/**
 * Si después de una serie toca descansar. Calentar no cansa, una descendente va seguida de la
 * anterior —en eso consiste—, y tras la última del entreno no hay nada que esperar.
 */
export function tocaDescansar(entreno: Entreno, linea: EjercicioDelEntreno, indice: number): boolean {
  if (linea.series[indice]?.tipo === 'calentamiento') return false;
  const siguiente = linea.series.find((s, i) => i !== indice && !s.hecha);
  if (siguiente) return siguiente.tipo !== 'descendente';
  return siguienteLinea(entreno, linea.id) !== null;
}

/** El calentamiento no gasta número: la primera es la primera en serio. */
const numeroDeSerie = (linea: EjercicioDelEntreno, indice: number) =>
  linea.series.slice(0, indice + 1).filter((s) => s.tipo !== 'calentamiento').length;

/** Para una casilla estrecha: «Calentar», «Serie 2», «Fallo 3». */
export function rotuloDeSerie(linea: EjercicioDelEntreno, indice: number): string {
  const serie = linea.series[indice];
  if (!serie) return '';
  if (serie.tipo === 'calentamiento') return 'Calentar';
  const numero = numeroDeSerie(linea, indice);
  if (serie.tipo === 'fallo') return `Fallo ${numero}`;
  if (serie.tipo === 'descendente') return `Desc. ${numero}`;
  return `Serie ${numero}`;
}

/** Para meterla en una frase, con su artículo: «la serie 2», «el calentamiento». */
export function serieEnFrase(linea: EjercicioDelEntreno, indice: number): string {
  if (linea.series[indice]?.tipo === 'calentamiento') return 'el calentamiento';
  return `la serie ${numeroDeSerie(linea, indice)}`;
}

export const TIPOS_DE_SERIE: { tipo: TipoDeSerie; nombre: string; explica: string }[] = [
  { tipo: 'normal', nombre: 'Normal', explica: 'Cuenta para el volumen y los récords.' },
  { tipo: 'calentamiento', nombre: 'Calentamiento', explica: 'Se apunta, pero no cuenta para nada.' },
  { tipo: 'fallo', nombre: 'Al fallo', explica: 'Hasta que no sale otra repetición.' },
  { tipo: 'descendente', nombre: 'Descendente', explica: 'Quitar peso y seguir sin descansar.' },
];

/** Los números que se enseñan en una serie sin hacer: los que se apuntarán si se marca tal cual. */
export interface Propuesta {
  peso?: number;
  reps?: number;
  segundos?: number;
  distancia?: number;
  calorias?: number;
}

/** El primer número de «8-10», «10» o «12 por lado». De «al fallo» no sale ninguno. */
export function repsDeTexto(texto: string | undefined): number | undefined {
  if (!texto || /\b(s|seg|min|km)\b/i.test(texto)) return undefined;
  const n = /\d+/.exec(texto)?.[0];
  return n ? Number(n) : undefined;
}

/**
 * Qué proponer en una serie.
 *
 * Lo apuntado manda siempre. Lo que falta se saca, por este orden:
 *
 *  · El **peso**, de la serie anterior de hoy —si hoy se ha subido, se sigue con lo subido— y si
 *    no, de la misma serie de la última vez.
 *  · Las **repeticiones**, de la misma serie de la última vez, porque la tercera casi nunca sale
 *    como la primera; después, de la anterior de hoy y de lo que diga la rutina.
 *
 * El calentamiento no hereda de las series en serio ni al revés.
 */
export function propuestaDe(
  linea: EjercicioDelEntreno,
  indice: number,
  ultima: SerieRegistrada[] | null,
  repsDeLaRutina?: string,
): Propuesta {
  const serie = linea.series[indice];
  if (!serie) return {};
  const calienta = serie.tipo === 'calentamiento';
  const anteriores = linea.series.slice(0, indice).filter((s) => (s.tipo === 'calentamiento') === calienta);
  const anterior = anteriores[anteriores.length - 1];
  const antes = calienta ? undefined : ultima?.[anteriores.length] ?? ultima?.[ultima.length - 1];

  const sacar = (clave: keyof Propuesta) => serie[clave] ?? anterior?.[clave] ?? antes?.[clave];
  return {
    peso: sacar('peso'),
    reps: serie.reps ?? antes?.reps ?? anterior?.reps ?? repsDeTexto(repsDeLaRutina),
    segundos: serie.segundos ?? antes?.segundos ?? anterior?.segundos,
    /* Lo que dice la máquina al acabar no se propone nunca: cada día es distinto, y apuntar sin
       querer los kilómetros de la semana pasada es peor que no apuntar ninguno. */
    distancia: serie.distancia,
    calorias: serie.calorias,
  };
}

/**
 * Cambia el peso de una serie y, si todavía no está hecha, el de las que vienen detrás con el
 * mismo.
 *
 * Subir de 80 a 82,5 en la primera y tener que repetirlo en la segunda y en la tercera es justo
 * el trabajo que se quiere evitar. Corregir una serie ya hecha, en cambio, es corregir esa serie.
 */
export function ponerPeso(linea: EjercicioDelEntreno, indice: number, peso: number | undefined): EjercicioDelEntreno {
  const esta = linea.series[indice];
  if (!esta) return linea;
  const calienta = esta.tipo === 'calentamiento';
  return {
    ...linea,
    series: linea.series.map((s, i) => {
      const sigue =
        i > indice && !esta.hecha && !s.hecha && esta.peso !== undefined && s.peso === esta.peso
        && (s.tipo === 'calentamiento') === calienta;
      return i === indice || sigue ? { ...s, peso } : s;
    }),
  };
}

/** Marca una serie como hecha con los números que se veían. */
export function marcarHecha(linea: EjercicioDelEntreno, indice: number, valores: Propuesta): EjercicioDelEntreno {
  const limpios = Object.fromEntries(Object.entries(valores).filter(([, v]) => v !== undefined));
  return cambiarSerie(linea, indice, { ...limpios, hecha: true });
}

/** Las series que contaron la última vez, que es con lo que se compara. */
export function seriesDeLaUltimaVez(entrenos: Entreno[], ejercicioId: string, entrenoId: string) {
  return ultimaVezDe(entrenos, ejercicioId, entrenoId);
}

/** Si vale la pena terminar: qué se ha quedado sin marcar. */
export function sinMarcar(entreno: Entreno): number {
  return entreno.ejercicios.filter((l) => l.series.every((s) => !s.hecha)).length;
}
