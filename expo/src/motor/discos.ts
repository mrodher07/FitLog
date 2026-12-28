/**
 * De kilos a hierro: qué discos van a cada lado y en qué placa entra el pasador.
 *
 * Es la idea del diseño entero. «82,5 kg» es una cuenta que hay que hacer cada serie delante de
 * la barra; «un 25, un 5 y un 1,25 por lado» es lo que uno coge del suelo.
 */

export interface Disco {
  kg: number;
  /** Medidas en el dibujo, a escala 1. */
  alto: number;
  ancho: number;
  color: string;
  tinta: string;
}

/** Los colores son los de competición, que son los que llevan casi todos los discos con color. */
export const DISCOS: readonly Disco[] = [
  { kg: 25, alto: 152, ancho: 27, color: '#C8322B', tinta: '#FFFFFF' },
  { kg: 20, alto: 152, ancho: 25, color: '#2563B8', tinta: '#FFFFFF' },
  { kg: 15, alto: 134, ancho: 23, color: '#F0BF2A', tinta: '#14181D' },
  { kg: 10, alto: 114, ancho: 21, color: '#1B7F45', tinta: '#FFFFFF' },
  { kg: 5, alto: 88, ancho: 18, color: '#ECEFE9', tinta: '#14181D' },
  { kg: 2.5, alto: 68, ancho: 13, color: '#69727E', tinta: '#FFFFFF' },
  { kg: 1.25, alto: 54, ancho: 10, color: '#C3CAD2', tinta: '#14181D' },
];

/** Las barras que hay en un gimnasio, y cero para quien sólo cuenta los discos. */
export const BARRAS = [20, 15, 10, 0] as const;

/** Lo que pesa cada placa en las máquinas más comunes. */
export const PLACAS = [5, 7, 10, 15] as const;

const redondo = (n: number) => Math.round(n * 1000) / 1000;

/** Reparte un peso en discos de mayor a menor, como se carga. Lo que no cuadra sale en `resto`. */
export function repartir(kg: number): { discos: number[]; resto: number } {
  let falta = Math.max(0, kg);
  const discos: number[] = [];
  for (const d of DISCOS) {
    while (falta >= d.kg - 0.001) {
      discos.push(d.kg);
      falta = redondo(falta - d.kg);
    }
  }
  return { discos, resto: falta < 0.01 ? 0 : falta };
}

/** Lo que va a cada lado de la barra. Si pesa menos que la barra vacía, nada. */
export function porLado(peso: number, barra: number): number {
  return Math.max(0, redondo((peso - barra) / 2));
}

/**
 * Qué barra se está usando, si nadie lo ha dicho.
 *
 * Se empieza por la olímpica, que es la de casi todo, y se baja hasta la primera que quepa en lo
 * que se levanta: un curl de 15 kilos con barra no puede ser con una de 20.
 */
export function barraPara(peso: number | undefined, elegida: number | undefined): number {
  if (elegida !== undefined) return elegida;
  if (peso === undefined) return 20;
  return BARRAS.find((b) => b <= peso + 0.001) ?? 0;
}

/** Los suplementos que se cuelgan encima de la pila para afinar entre placa y placa. */
export const SUPLEMENTOS = [2.5, 5] as const;

/** Un peso de máquina: dónde va el pasador, qué suplementos lleva y lo que no cuadra. */
export function enPlacas(peso: number, placa: number): { placas: number; suplementos: number[]; resto: number } {
  const placas = Math.floor((peso + 0.001) / placa);
  let falta = redondo(peso - placas * placa);
  const suplementos: number[] = [];
  for (const s of [...SUPLEMENTOS].reverse()) {
    if (falta >= s - 0.001 && s < placa) {
      suplementos.push(s);
      falta = redondo(falta - s);
    }
  }
  return { placas, suplementos, resto: falta < 0.01 ? 0 : falta };
}

/** Sube o baja sin pasar de cero y sin arrastrar decimales de la coma flotante. */
export function sumarPeso(peso: number | undefined, cuanto: number): number {
  return Math.max(0, redondo((peso ?? 0) + cuanto));
}
