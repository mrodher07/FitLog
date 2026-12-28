/**
 * Todo lo que se lee sale de aquí, para que un tamaño no se elija dos veces.
 *
 * El tamaño del texto del móvil se respeta, pero con tope: quien lo tiene al máximo debe poder
 * leer la aplicación, y una cifra de noventa píxeles ya la lee. Por eso los números grandes no
 * crecen más y el resto crece hasta un tercio.
 */

import { Text, type TextProps, type TextStyle } from 'react-native';
import { LETRA } from './letras';
import { useColores, type Tinta } from './tema';

const PAPELES = {
  /** El título de una pantalla. */
  pagina: { fontFamily: LETRA.titulo, fontSize: 34, lineHeight: 40 },
  /** El nombre de un ejercicio cuando es lo que se está haciendo. */
  titulo: { fontFamily: LETRA.titulo, fontSize: 30, lineHeight: 34 },
  /** El encabezado de una parte de la pantalla. */
  apartado: { fontFamily: LETRA.fuerte, fontSize: 17, lineHeight: 24 },
  cuerpo: { fontFamily: LETRA.texto, fontSize: 16, lineHeight: 22 },
  fuerte: { fontFamily: LETRA.fuerte, fontSize: 16, lineHeight: 22 },
  nota: { fontFamily: LETRA.texto, fontSize: 14, lineHeight: 19 },
  notaFuerte: { fontFamily: LETRA.fuerte, fontSize: 14, lineHeight: 19 },
  /** Una cifra que es la noticia. */
  cifra: { fontFamily: LETRA.numero, fontSize: 36, lineHeight: 40 },
  /** Una cifra dentro de una fila. */
  dato: { fontFamily: LETRA.titulo, fontSize: 22, lineHeight: 27 },
  datoCorto: { fontFamily: LETRA.titulo, fontSize: 18, lineHeight: 23 },
  boton: { fontFamily: LETRA.titulo, fontSize: 25, lineHeight: 30 },
} satisfies Record<string, TextStyle>;

export type Papel = keyof typeof PAPELES;

const DE_CIFRAS: readonly Papel[] = ['cifra', 'dato', 'datoCorto'];

export interface PropiedadesDeTexto extends TextProps {
  papel?: Papel;
  color?: Tinta;
  centrado?: boolean;
}

export function Texto({ papel = 'cuerpo', color = 'texto', centrado, style, ...resto }: PropiedadesDeTexto) {
  const c = useColores();
  return (
    <Text
      maxFontSizeMultiplier={DE_CIFRAS.includes(papel) ? 1.1 : 1.3}
      {...resto}
      style={[
        PAPELES[papel],
        { color: c[color], includeFontPadding: false },
        centrado && { textAlign: 'center' },
        style,
      ]}
    />
  );
}

/**
 * Un número del tamaño que haga falta. No crece con el texto del móvil: ya es el protagonista.
 *
 * El renglón mide lo justo para que no se corte la coma, que es lo que más baja, y el margen
 * negativo quita el aire que eso deja por arriba y por abajo.
 */
export function Numero({ alto, color = 'texto', style, ...resto }: TextProps & { alto: number; color?: Tinta }) {
  const c = useColores();
  return (
    <Text
      allowFontScaling={false}
      numberOfLines={1}
      {...resto}
      style={[
        {
          fontFamily: LETRA.numero,
          fontSize: alto,
          lineHeight: Math.round(alto * 1.06),
          marginVertical: -Math.round(alto * 0.07),
          color: c[color],
          includeFontPadding: false,
        },
        style,
      ]}
    />
  );
}

/** Lo que va al lado de un número grande: «kg». Con sitio por debajo para que quepa la «g». */
export function Unidad({ alto = 30, style, ...resto }: TextProps & { alto?: number }) {
  const c = useColores();
  return (
    <Text
      allowFontScaling={false}
      {...resto}
      style={[
        { fontFamily: LETRA.titulo, fontSize: alto, lineHeight: Math.round(alto * 1.24), color: c.texto, includeFontPadding: false },
        style,
      ]}
    />
  );
}
