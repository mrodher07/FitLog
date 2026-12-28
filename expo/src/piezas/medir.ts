/** Lo que mide de alto un hueco de la pantalla. */

import { useCallback, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

/** Devuelve el alto y lo que hay que poner en `onLayout`. Empieza en cero: aún no se ha pintado. */
export function useAlto(): readonly [number, (e: LayoutChangeEvent) => void] {
  const [alto, setAlto] = useState(0);
  const medir = useCallback((e: LayoutChangeEvent) => setAlto(Math.round(e.nativeEvent.layout.height)), []);
  return [alto, medir];
}
