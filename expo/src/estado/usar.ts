/** El estado de la aplicación, listo para usarse desde una pantalla. */

import { useMemo, useSyncExternalStore } from 'react';
import { ultimaVezDe } from '@comun/motor/entreno';
import { disco, discoAntiguo } from '@/sistema/archivos';
import { crearEstado, type Foto } from './estado';

export const estado = crearEstado(disco, discoAntiguo);

/** La foto entera. Lo que no cambia conserva la referencia, así que `useMemo` sirve de verdad. */
export function useFoto(): Foto {
  return useSyncExternalStore(estado.suscribir, estado.leer, estado.leer);
}

/** Las series de la última vez que se hizo un ejercicio, sin contar el entreno en marcha. */
export function useUltimaVez(ejercicioId: string | undefined) {
  const { hechos } = useFoto();
  return useMemo(() => (ejercicioId ? ultimaVezDe(hechos, ejercicioId) : null), [hechos, ejercicioId]);
}
