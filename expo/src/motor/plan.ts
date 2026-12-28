/**
 * Qué toca hoy.
 *
 * Una rutina no dice en qué día de la semana va cada cosa, y está bien que no lo diga: se falla
 * un martes y todo el calendario miente. Lo que sí se sabe es el **orden**: después de empuje va
 * tirón, y después del último, otra vez el primero. Con eso basta para proponer.
 */

import { estaEnCurso, type Entreno } from '@comun/motor/entreno';
import type { DiaDeRutina, Rutina } from '@comun/motor/rutinas';

export interface Plan {
  rutina: Rutina;
  dia: DiaDeRutina;
}

const conAlgo = (r: Rutina) => r.dias.filter((d) => d.ejercicios.length > 0);

/** Los entrenos van del más reciente al más antiguo. */
export function loQueToca(rutinas: Rutina[], entrenos: Entreno[]): Plan | null {
  const utiles = rutinas.filter((r) => conAlgo(r).length > 0);
  if (utiles.length === 0) return null;
  /* Si hay favoritas sólo compiten ellas: marcar una es decir «ésta es la que sigo». */
  const favoritas = utiles.filter((r) => r.favorita);
  const candidatas = favoritas.length > 0 ? favoritas : utiles;

  const ultimo = entrenos.find((e) => !estaEnCurso(e) && candidatas.some((r) => r.id === e.rutinaId));
  const rutina = candidatas.find((r) => r.id === ultimo?.rutinaId) ?? candidatas[0];
  const dias = conAlgo(rutina);
  const anterior = dias.findIndex((d) => d.id === ultimo?.diaId);
  return { rutina, dia: dias[(anterior + 1) % dias.length] };
}
