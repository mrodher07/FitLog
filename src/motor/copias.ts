/**
 * Cuándo recordar que se haga una copia de seguridad.
 *
 * Los datos viven sólo en el móvil: si se pierde o se rompe, se van con él. La única defensa
 * es que exista una copia fuera, y confiar en que uno se acuerde de hacerla es exactamente lo
 * que falla.
 */

import { estaEnCurso, type Entreno } from './entreno';

/**
 * Cuántos entrenos terminados se han tocado desde la última copia; todos si no hay ninguna.
 *
 * Se mira `actualizadoEn` y no la fecha del entreno porque lo que importa es qué trabajo se
 * perdería: corregir hoy un peso de un entreno de la semana pasada también es trabajo que la
 * copia de antes de ayer no tiene.
 */
export function entrenosSinCopia(entrenos: Entreno[], ultimaCopia: string | null): number {
  const hechos = entrenos.filter((e) => !estaEnCurso(e));
  if (!ultimaCopia) return hechos.length;
  const desde = new Date(ultimaCopia).getTime();
  return hechos.filter((e) => new Date(e.actualizadoEn).getTime() > desde).length;
}

/**
 * A partir de cuántos entrenos sin copia conviene decir algo. Cuatro es una semana normal de
 * gimnasio: lo justo para que perder el móvil escueza, y poco como para dar la lata.
 */
export const ENTRENOS_PARA_RECORDAR_COPIA = 4;

/**
 * Y a los cuántos días, para quien entrena poco: dos entrenos al mes también son un año de
 * historial si nunca se copia.
 */
export const DIAS_PARA_RECORDAR_COPIA = 21;

/**
 * Si toca recordar que haga una copia.
 *
 * Con dos condiciones y no una porque hay dos formas de acumular algo que perder: entrenar
 * mucho en poco tiempo, o poco durante mucho. Y nunca se avisa si no hay nada nuevo que
 * copiar: un aviso que sale cuando no hay nada que hacer se aprende a ignorar, y entonces
 * tampoco sirve el día que sí importa.
 */
export function tocaRecordarCopia(
  sinCopia: number,
  ultimaCopia: string | null,
  ahora: Date = new Date(),
): boolean {
  if (sinCopia === 0) return false;
  if (sinCopia >= ENTRENOS_PARA_RECORDAR_COPIA) return true;
  /* Sin copia nunca, y con menos de esos entrenos, todavía no: los primeros días se está
     probando la aplicación, no guardando un historial. */
  if (!ultimaCopia) return false;
  const dias = (ahora.getTime() - new Date(ultimaCopia).getTime()) / 86_400_000;
  return dias >= DIAS_PARA_RECORDAR_COPIA;
}
