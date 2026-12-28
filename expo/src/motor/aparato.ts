/**
 * Con qué se carga cada ejercicio, que es de lo que depende la pantalla de una serie.
 *
 * En una barra se piensa en discos por lado; en una máquina, en la placa donde va el pasador; con
 * mancuernas, en el número que llevan pintado. Aquí se decide cuál toca. Se adivina por el tipo de
 * aparato, y se puede corregir a mano desde el propio ejercicio: hay gimnasios con la prensa de
 * discos y gimnasios con la prensa de pila.
 */

import type { Ejercicio } from '@comun/datos/ejercicios';
import type { Material } from '@/almacen/formato';
import { barraPara, enPlacas, porLado, repartir } from './discos';
import { kilos } from './numeros';

/** Qué se apunta: kilos, repeticiones a pelo, segundos aguantados o minutos de cardio. */
export type Modo = 'kilos' | 'cuerpo' | 'tiempo' | 'cardio';

export function modoDe(e: Pick<Ejercicio, 'medida' | 'grupo'>): Modo {
  if (e.medida === 'distancia-tiempo' || (e.medida === 'tiempo' && e.grupo === 'Cardio')) return 'cardio';
  if (e.medida === 'tiempo') return 'tiempo';
  return e.medida === 'reps' ? 'cuerpo' : 'kilos';
}

export type Carga = 'dos-lados' | 'un-lado' | 'placas' | 'numero';

export const CARGAS: { carga: Carga; nombre: string }[] = [
  { carga: 'dos-lados', nombre: 'Discos a los dos lados' },
  { carga: 'un-lado', nombre: 'Discos en un solo sitio' },
  { carga: 'placas', nombre: 'Pila de placas con pasador' },
  { carga: 'numero', nombre: 'Sólo el número' },
];

/** Máquinas a las que se les ponen discos, aunque sean máquinas. */
const DE_DISCOS =
  /^prensa-de-piernas-(45|vertical|a-una)|hack|pendular|palanca|convergente|talones-en-prensa|hip-thrust-en-maquina/;
/** Lo que se carga en una sola punta: contar «por lado» aquí diría la mitad de lo que hay. */
const DE_UN_LADO = /barra-t$|maquina-t$|landmine|cinturon|talones-sentado-en-maquina/;

export interface Aparato {
  carga: Carga;
  /** Lo que pesa vacío. Cero si sólo se cuentan los discos. */
  barra: number;
  placa: number;
}

export function aparatoDe(e: Pick<Ejercicio, 'id' | 'equipo'>, material: Material | undefined, peso?: number): Aparato {
  const conBarra = e.equipo === 'barra' || e.equipo === 'multipower';
  let carga: Carga = 'numero';
  if (material?.carga) carga = material.carga;
  else if (DE_UN_LADO.test(e.id)) carga = 'un-lado';
  else if (conBarra || DE_DISCOS.test(e.id)) carga = 'dos-lados';
  else if (e.equipo === 'máquina' || e.equipo === 'polea') carga = 'placas';

  let barra = material?.barra;
  /* Las Z son más cortas y pesan la mitad. A una máquina de discos no se le suma nada. */
  if (barra === undefined && !conBarra) barra = 0;
  if (barra === undefined && /barra-z$/.test(e.id)) barra = barraPara(peso === undefined ? 10 : Math.min(peso, 10), undefined);
  return { carga, barra: barraPara(peso, barra), placa: material?.placa ?? 10 };
}

/** Cuántos sitios hay donde poner el mismo disco. */
export const ladosDe = (a: Aparato) => (a.carga === 'un-lado' ? 1 : 2);

/** Los discos que hay que coger para cada lado, y lo que sobra si el peso no cuadra. */
export function discosDe(peso: number, a: Aparato): { discos: number[]; lado: number; resto: number } {
  const lado = a.carga === 'un-lado' ? Math.max(0, peso - a.barra) : porLado(peso, a.barra);
  const { discos, resto } = repartir(lado);
  return { discos, lado, resto };
}

/** La cuenta en una frase: «Barra de 20 y 31,25 por lado», «5 placas de 10 y 5 encima». */
export function desglose(peso: number | undefined, a: Aparato): string {
  const kg = peso ?? 0;
  if (a.carga === 'numero') return '';
  if (a.carga === 'placas') {
    const { placas, suplementos, resto } = enPlacas(kg, a.placa);
    if (placas === 0 && suplementos.length === 0) return `Toca la placa del pasador. Cada una pesa ${kilos(a.placa)}`;
    const partes = [placas > 0 ? `${placas} ${placas === 1 ? 'placa' : 'placas'} de ${kilos(a.placa)}` : 'Sin placas'];
    const encima = suplementos.reduce((t, s) => t + s, 0);
    if (encima > 0) partes.push(`${kilos(encima)} encima`);
    return partes.join(' y ') + (resto > 0 ? `. Faltan ${kilos(resto)}` : '');
  }
  const { lado, resto } = discosDe(kg, a);
  const donde = a.carga === 'un-lado' ? 'en discos' : 'por lado';
  if (lado === 0) return a.barra > 0 ? `Sólo la barra, de ${kilos(a.barra)}` : 'Sin discos';
  const vacia = a.barra > 0 ? `Barra de ${kilos(a.barra)} y ` : '';
  const sobra = resto > 0 ? `. No hay disco para ${kilos(resto)}` : '';
  return `${vacia}${kilos(lado)} ${donde}${sobra}`;
}

/**
 * Lo que se propone la primera vez que se hace un ejercicio, cuando no hay nada de donde sacarlo.
 * Con barra, la barra: es lo mínimo que se puede levantar.
 */
export function pesoInicial(a: Aparato): number | undefined {
  return (a.carga === 'dos-lados' || a.carga === 'un-lado') && a.barra > 0 ? a.barra : undefined;
}
