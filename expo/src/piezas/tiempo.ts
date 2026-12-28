/** Relojes que corren mientras se mira la pantalla. */

import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { hoy, type ClaveDia } from '@comun/motor/fechas';

/** La hora, puesta al día cada tanto y al volver a la aplicación. */
export function useAhora(cada: number, andando = true): number {
  const [ahora, setAhora] = useState(Date.now);
  useEffect(() => {
    if (!andando) return;
    setAhora(Date.now());
    const reloj = setInterval(() => setAhora(Date.now()), cada);
    const vuelta = AppState.addEventListener('change', (e) => e === 'active' && setAhora(Date.now()));
    return () => {
      clearInterval(reloj);
      vuelta.remove();
    };
  }, [cada, andando]);
  return ahora;
}

/**
 * Qué día es hoy, y que se note cuando cambia.
 *
 * Android deja la aplicación abierta días enteros por detrás. Al volver a ella no se vuelve a
 * pintar nada por su cuenta, y el lunes seguiría enseñando la semana pasada como si fuera ésta.
 */
export function useHoy(): ClaveDia {
  const [dia, setDia] = useState(() => hoy());
  useEffect(() => {
    const mirar = () => setDia(hoy());
    const reloj = setInterval(mirar, 60_000);
    const vuelta = AppState.addEventListener('change', (e) => e === 'active' && mirar());
    return () => {
      clearInterval(reloj);
      vuelta.remove();
    };
  }, []);
  return dia;
}

/** `1:52`, o `52` si ya no queda ni un minuto: cuantas menos cifras, más grandes caben. */
export function cuentaAtras(segundos: number): string {
  const s = Math.max(0, segundos);
  if (s < 60) return `${s}`;
  return `${Math.floor(s / 60)}:${`${s % 60}`.padStart(2, '0')}`;
}
