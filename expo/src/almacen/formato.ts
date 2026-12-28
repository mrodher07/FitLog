/**
 * Entender lo que hay en un archivo.
 *
 * Aquí llegan datos de cuatro sitios: lo que guarda esta aplicación, lo que dejó la anterior
 * —la de Flutter—, una copia de la versión web y una copia que alguien ha tocado a mano. Todo
 * pasa por estas funciones, que no se fían de nada: lo que falta se rellena, lo que no se
 * entiende se descarta **de uno en uno**, y un entreno roto no se lleva por delante el resto
 * del historial.
 *
 * Hay dos diferencias entre versiones que importan:
 *
 *  · La de Flutter escribe `null` donde aquí no hay nada, y un `null` en un peso acaba siendo
 *    un cero en la primera suma.
 *  · También escribe las horas en local y sin zona (`2026-08-19T18:00:00.123456`), y la web en
 *    UTC. Mezcladas se ordenan mal, porque se comparan como texto. Aquí salen todas iguales.
 */

import { EQUIPOS, GRUPOS, type Ejercicio, type Equipo, type Grupo, type Medida as FormaDeMedir } from '@comun/datos/ejercicios';
import { claveDia } from '@comun/motor/fechas';
import type { EjercicioDelEntreno, Entreno, SerieRegistrada, TipoDeSerie } from '@comun/motor/entreno';
import { nuevoId } from '@comun/motor/ids';
import type { Medida } from '@comun/motor/medidas';
import type { DiaDeRutina, PlantillaEjercicio, Rutina } from '@comun/motor/rutinas';
import { CARGAS, type Carga } from '@/motor/aparato';

/** Lo que mide el aparato de cada ejercicio, que no es igual en todos los gimnasios. */
export interface Material {
  /** Cómo se le pone el peso, si no es lo que se adivina por el tipo de aparato. */
  carga?: Carga;
  /** Lo que pesa la barra vacía. */
  barra?: number;
  /** Lo que pesa cada placa de la máquina. */
  placa?: number;
}

export interface Ajustes {
  nombre: string;
  tema: 'oscuro' | 'claro';
  descansoPorDefecto: number;
  /** Vibrar al acabar el descanso. */
  avisoDescanso: boolean;
  /** Notificación al acabar el descanso aunque la aplicación no esté delante. */
  avisoConPantallaApagada: boolean;
  /** El descanso ocupa toda la pantalla, para leerlo desde el banco. */
  descansoEnGrande: boolean;
  /** Cuándo se guardó la última copia fuera del móvil. */
  ultimaCopia: string | null;
  material: Record<string, Material>;
}

export const AJUSTES_POR_DEFECTO: Ajustes = {
  nombre: '',
  tema: 'oscuro',
  descansoPorDefecto: 90,
  avisoDescanso: true,
  avisoConPantallaApagada: true,
  descansoEnGrande: true,
  ultimaCopia: null,
  material: {},
};

export interface Datos {
  /** Del más reciente al más antiguo. */
  entrenos: Entreno[];
  rutinas: Rutina[];
  /** Sólo los propios: el catálogo de casa vive en el código. */
  ejercicios: Ejercicio[];
  /** De la más reciente a la más antigua. */
  medidas: Medida[];
  ajustes: Ajustes;
}

export const DATOS_VACIOS: Datos = {
  entrenos: [],
  rutinas: [],
  ejercicios: [],
  medidas: [],
  ajustes: AJUSTES_POR_DEFECTO,
};

type Crudo = Record<string, unknown>;

const esObjeto = (v: unknown): v is Crudo => typeof v === 'object' && v !== null && !Array.isArray(v);
const texto = (v: unknown) => (typeof v === 'string' && v !== '' ? v : undefined);
const numero = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const entero = (v: unknown) => {
  const n = numero(v);
  return n === undefined ? undefined : Math.round(n);
};
const uno = <T extends string>(v: unknown, posibles: readonly T[], siNo: T): T =>
  posibles.includes(v as T) ? (v as T) : siNo;

/** Quita los huecos sin valor, para que un registro no arrastre diez `undefined`. */
function sinHuecos<T extends object>(registro: T): T {
  return Object.fromEntries(Object.entries(registro).filter(([, v]) => v !== undefined)) as T;
}

/** Convierte cada elemento de una lista y se salta los que no se entienden. */
export function listaDe<T>(crudo: unknown, convertir: (v: unknown) => T | null): T[] {
  if (!Array.isArray(crudo)) return [];
  return crudo.map(convertir).filter((v): v is T => v !== null);
}

/**
 * Un instante en ISO y UTC, venga como venga. Sin zona se toma como hora local, que es lo que
 * quiso decir quien la escribió. Se hace a mano y no con `new Date(texto)` porque cada motor de
 * JavaScript entiende a su manera los seis decimales que escribe Dart.
 */
export function instante(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const partes =
    /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d)(?:[.,](\d+))?)?\s*(Z|[+-]\d\d:?\d\d)?$/i.exec(v.trim());
  if (!partes) return undefined;
  const [, a, m, d, h, min, s = '0', decimales = '0', zona] = partes;
  const ms = Math.floor(Number(`0.${decimales}`) * 1000);
  const campos = [Number(a), Number(m) - 1, Number(d), Number(h), Number(min), Number(s), ms] as const;
  let fecha: Date;
  if (!zona) {
    fecha = new Date(...campos);
  } else {
    let desfase = 0;
    if (zona.toUpperCase() !== 'Z') {
      const cifras = zona.replace(/\D/g, '');
      desfase = (Number(cifras.slice(0, 2)) * 60 + Number(cifras.slice(2))) * (zona[0] === '-' ? -1 : 1);
    }
    fecha = new Date(Date.UTC(...campos) - desfase * 60_000);
  }
  return Number.isNaN(fecha.getTime()) ? undefined : fecha.toISOString();
}

const dia = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : undefined);

const TIPOS: readonly TipoDeSerie[] = ['normal', 'calentamiento', 'fallo', 'descendente'];
const FORMAS: readonly FormaDeMedir[] = ['peso-reps', 'reps', 'tiempo', 'peso-tiempo', 'distancia-tiempo'];

function serieDe(v: unknown): SerieRegistrada | null {
  if (!esObjeto(v)) return null;
  return sinHuecos({
    peso: numero(v.peso),
    reps: entero(v.reps),
    segundos: entero(v.segundos),
    distancia: numero(v.distancia),
    calorias: numero(v.calorias),
    rpe: numero(v.rpe),
    hecha: v.hecha === true,
    tipo: uno(v.tipo, TIPOS, 'normal'),
  });
}

function lineaDe(v: unknown): EjercicioDelEntreno | null {
  if (!esObjeto(v)) return null;
  const ejercicioId = texto(v.ejercicioId);
  if (!ejercicioId) return null;
  return sinHuecos({
    id: texto(v.id) ?? nuevoId(),
    ejercicioId,
    notas: texto(v.notas),
    descanso: entero(v.descanso) ?? AJUSTES_POR_DEFECTO.descansoPorDefecto,
    series: listaDe(v.series, serieDe),
  });
}

export function entrenoDe(v: unknown): Entreno | null {
  if (!esObjeto(v)) return null;
  const id = texto(v.id);
  const comienzo = instante(v.comienzo) ?? (dia(v.fecha) ? instante(`${v.fecha}T12:00`) : undefined);
  if (!id || !comienzo) return null;
  return sinHuecos({
    id,
    actualizadoEn: instante(v.actualizadoEn) ?? instante(v.fin) ?? comienzo,
    fecha: dia(v.fecha) ?? claveDia(new Date(comienzo)),
    nombre: texto(v.nombre) ?? 'Entreno',
    rutinaId: texto(v.rutinaId) ?? null,
    diaId: texto(v.diaId) ?? null,
    comienzo,
    fin: instante(v.fin) ?? null,
    notas: texto(v.notas),
    sensacion: entero(v.sensacion),
    lugar: texto(v.lugar),
    ejercicios: listaDe(v.ejercicios, lineaDe),
  });
}

function plantillaDe(v: unknown): PlantillaEjercicio | null {
  if (!esObjeto(v)) return null;
  const ejercicioId = texto(v.ejercicioId);
  if (!ejercicioId) return null;
  return sinHuecos({
    ejercicioId,
    series: Math.max(1, entero(v.series) ?? 3),
    reps: texto(v.reps) ?? '8-10',
    peso: numero(v.peso),
    descanso: entero(v.descanso) ?? AJUSTES_POR_DEFECTO.descansoPorDefecto,
    notas: texto(v.notas),
  });
}

function diaDeRutinaDe(v: unknown): DiaDeRutina | null {
  if (!esObjeto(v)) return null;
  return {
    id: texto(v.id) ?? nuevoId(),
    nombre: texto(v.nombre) ?? 'Día',
    ejercicios: listaDe(v.ejercicios, plantillaDe),
  };
}

export function rutinaDe(v: unknown): Rutina | null {
  if (!esObjeto(v)) return null;
  const id = texto(v.id);
  if (!id) return null;
  return sinHuecos({
    id,
    actualizadoEn: instante(v.actualizadoEn) ?? new Date(0).toISOString(),
    nombre: texto(v.nombre) ?? 'Rutina',
    descripcion: texto(v.descripcion),
    dias: listaDe(v.dias, diaDeRutinaDe),
    favorita: v.favorita === true ? true : undefined,
  });
}

export function ejercicioDe(v: unknown): Ejercicio | null {
  if (!esObjeto(v)) return null;
  const id = texto(v.id);
  const nombre = texto(v.nombre);
  if (!id || !nombre) return null;
  const grupo = uno<Grupo>(v.grupo, GRUPOS, 'Cuerpo completo');
  return {
    id,
    nombre,
    grupo,
    equipo: uno<Equipo>(v.equipo, EQUIPOS, 'otro'),
    secundarios: listaDe(v.secundarios, (x) => (GRUPOS.includes(x as Grupo) ? (x as Grupo) : null)),
    medida: uno(v.medida, FORMAS, 'peso-reps'),
    unilateral: v.unilateral === true,
    propio: true,
  };
}

export function medidaDe(v: unknown): Medida | null {
  if (!esObjeto(v)) return null;
  const id = texto(v.id);
  const fecha = dia(v.fecha);
  if (!id || !fecha) return null;
  return sinHuecos({
    id,
    actualizadoEn: instante(v.actualizadoEn) ?? new Date(0).toISOString(),
    fecha,
    peso: numero(v.peso),
    grasa: numero(v.grasa),
    musculo: numero(v.musculo),
    cintura: numero(v.cintura),
    pecho: numero(v.pecho),
    brazo: numero(v.brazo),
    pierna: numero(v.pierna),
    cadera: numero(v.cadera),
    notas: texto(v.notas),
  });
}

/** Los ajustes, con los valores por defecto donde falte algo: un ajuste nuevo no rompe los viejos. */
export function ajustesDe(v: unknown): Ajustes {
  if (!esObjeto(v)) return AJUSTES_POR_DEFECTO;
  const siNo = AJUSTES_POR_DEFECTO;
  const material: Record<string, Material> = {};
  if (esObjeto(v.material)) {
    for (const [id, m] of Object.entries(v.material)) {
      if (!esObjeto(m)) continue;
      const carga = CARGAS.find((c) => c.carga === m.carga)?.carga;
      material[id] = sinHuecos({ carga, barra: numero(m.barra), placa: numero(m.placa) });
    }
  }
  const logico = (x: unknown, porDefecto: boolean) => (typeof x === 'boolean' ? x : porDefecto);
  return {
    nombre: texto(v.nombre) ?? '',
    tema: uno(v.tema, ['oscuro', 'claro'] as const, 'oscuro'),
    descansoPorDefecto: entero(v.descansoPorDefecto) ?? siNo.descansoPorDefecto,
    avisoDescanso: logico(v.avisoDescanso, siNo.avisoDescanso),
    avisoConPantallaApagada: logico(v.avisoConPantallaApagada, siNo.avisoConPantallaApagada),
    descansoEnGrande: logico(v.descansoEnGrande, siNo.descansoEnGrande),
    ultimaCopia: instante(v.ultimaCopia) ?? null,
    material,
  };
}

/**
 * Deja la lista de entrenos como la espera el resto: del más reciente al más antiguo y con uno
 * solo en curso como mucho. Dos a la vez sólo pueden venir de juntar datos de dos móviles; el
 * más viejo se da por terminado en el último momento en que se tocó.
 */
export function ordenarEntrenos(entrenos: Entreno[]): Entreno[] {
  const orden = [...entrenos].sort((a, b) => (a.comienzo < b.comienzo ? 1 : a.comienzo > b.comienzo ? -1 : 0));
  let hayUnoEnCurso = false;
  return orden.map((e) => {
    if (e.fin !== null) return e;
    if (!hayUnoEnCurso) {
      hayUnoEnCurso = true;
      return e;
    }
    return { ...e, fin: e.actualizadoEn > e.comienzo ? e.actualizadoEn : e.comienzo };
  });
}

export function ordenarMedidas(medidas: Medida[]): Medida[] {
  return [...medidas].sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
}
