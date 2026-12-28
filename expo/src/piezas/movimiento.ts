/** Lo que se mueve. */

import { useState } from 'react';
import { Animated } from 'react-native';

/**
 * Un valor animado que dura lo que dura la pieza. React Native ya trae uno, pero el navegador
 * donde se prueban las pantallas no, y así vale el mismo código para los dos.
 */
export function useValor(inicial: number): Animated.Value {
  const [valor] = useState(() => new Animated.Value(inicial));
  return valor;
}
