/**
 * Los colores, en oscuro y en claro.
 *
 * El oscuro es el de casa: un gimnasio de noche, sin deslumbrar entre series. El claro es para
 * entrenar a plena luz, que es donde peor se ve una pantalla. No es el oscuro del revés: el lima
 * sirve de fondo en los dos, pero como **texto** sobre blanco no se lee, y ahí pasa a verde.
 *
 * Cada pareja de texto y fondo que se usa está comprobada en `colores.test.ts`. Si se toca un
 * color, la prueba dice si ha dejado de leerse.
 */

export interface Colores {
  oscuro: boolean;
  /** De más atrás a más adelante. */
  fondo: string;
  panel: string;
  panelAlto: string;
  linea: string;
  lineaFuerte: string;
  texto: string;
  suave: string;
  /** Lo que se puede hacer ahora mismo y lo que ya está hecho. */
  acento: string;
  tintaAcento: string;
  /** El mismo papel, cuando es una letra y no un botón. */
  acentoTexto: string;
  /** Lo que se va llenando durante el descanso. */
  acentoApagado: string;
  aviso: string;
  peligro: string;
  peligroFondo: string;
  /** Lo que se dibuja: hierro, cromo y placas. */
  hierro: string;
  cromo: string;
  cromoClaro: string;
  placa: string;
  tintaPlaca: string;
  placaLibre: string;
  /** El borde de un disco claro sobre un fondo claro. En oscuro no hace falta. */
  filoDeDisco: string;
  velo: string;
}

export const OSCURO: Colores = {
  oscuro: true,
  fondo: '#14181D',
  panel: '#1C2127',
  panelAlto: '#252B33',
  linea: '#2B323B',
  lineaFuerte: '#4A535E',
  texto: '#F3F5F1',
  suave: '#A9B1BA',
  acento: '#A9DC12',
  tintaAcento: '#14181D',
  acentoTexto: '#A9DC12',
  acentoApagado: '#3E5210',
  aviso: '#F0BF2A',
  peligro: '#FF9585',
  peligroFondo: '#3B2220',
  hierro: '#8A939D',
  cromo: '#B4BCC5',
  cromoClaro: '#D5DADF',
  placa: '#D5DADF',
  tintaPlaca: '#14181D',
  placaLibre: '#2B323B',
  filoDeDisco: 'rgba(255,255,255,0)',
  velo: 'rgba(6,8,10,0.66)',
};

export const CLARO: Colores = {
  oscuro: false,
  fondo: '#F2F4EF',
  panel: '#FFFFFF',
  panelAlto: '#E3E7DE',
  linea: '#D9DED3',
  lineaFuerte: '#8D968A',
  texto: '#14181D',
  suave: '#535C66',
  acento: '#A9DC12',
  tintaAcento: '#14181D',
  acentoTexto: '#456100',
  acentoApagado: '#CFE97F',
  aviso: '#7A5B00',
  peligro: '#A8261C',
  peligroFondo: '#F9DFDB',
  hierro: '#79828C',
  cromo: '#A3ACB6',
  cromoClaro: '#C3CAD2',
  placa: '#3A434D',
  tintaPlaca: '#F3F5F1',
  placaLibre: '#DCE0D7',
  filoDeDisco: 'rgba(20,24,29,0.35)',
  velo: 'rgba(20,24,29,0.45)',
};

/** Las dos series de la comparación por grupos. Validadas para daltonismo sobre cada fondo. */
export const SERIES: Record<'oscuro' | 'claro', { ahora: string; antes: string }> = {
  oscuro: { ahora: '#A9DC12', antes: '#6F7B88' },
  claro: { ahora: '#5C8000', antes: '#8D968A' },
};
