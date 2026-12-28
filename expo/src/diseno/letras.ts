/**
 * Las letras de la aplicación.
 *
 * Es una sola familia en dos anchuras: la estrecha para números y títulos, que así caben enormes
 * en un móvil, y la semiestrecha para leer. Son de Google Fonts, con licencia libre, y van dentro
 * de la aplicación: no se descargan de ningún sitio.
 *
 * Cada grosor es una familia aparte a propósito. Si se pidiera `fontWeight` encima, Android
 * engordaría a mano una letra que ya es gruesa.
 */

import { SairaCondensed_700Bold } from '@expo-google-fonts/saira-condensed/700Bold';
import { SairaCondensed_800ExtraBold } from '@expo-google-fonts/saira-condensed/800ExtraBold';
import { SairaSemiCondensed_400Regular } from '@expo-google-fonts/saira-semi-condensed/400Regular';
import { SairaSemiCondensed_600SemiBold } from '@expo-google-fonts/saira-semi-condensed/600SemiBold';

export const ARCHIVOS_DE_LETRA = {
  SairaCondensed_700Bold,
  SairaCondensed_800ExtraBold,
  SairaSemiCondensed_400Regular,
  SairaSemiCondensed_600SemiBold,
};

export const LETRA = {
  numero: 'SairaCondensed_800ExtraBold',
  titulo: 'SairaCondensed_700Bold',
  texto: 'SairaSemiCondensed_400Regular',
  fuerte: 'SairaSemiCondensed_600SemiBold',
} satisfies Record<string, keyof typeof ARCHIVOS_DE_LETRA>;
