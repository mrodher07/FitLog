/** Las frases que se montan con datos. Aquí y no en las pantallas para poder leerlas y probarlas juntas. */

import type { Ejercicio } from '@comun/datos/ejercicios';
import type { SerieRegistrada } from '@comun/motor/entreno';
import { claveDia, diasEntre, duracionCorta, fechaDeClave, formatoFecha, hoy, sumarDias, type ClaveDia } from '@comun/motor/fechas';
import { cifra, contar, kilos, volumen } from './numeros';
import type { Semana, Subida } from './semana';

/** «Nunca», «Hoy», «Ayer», «Hace 12 días». */
export function textoDeUltimaCopia(cuando: string | null): string {
  if (!cuando) return 'Nunca';
  const dias = diasEntre(claveDia(new Date(cuando)), hoy());
  if (dias <= 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  return `Hace ${dias} días`;
}

/**
 * El aviso de la copia dice **cuánto trabajo se perdería**, no «acuérdate de hacer una copia».
 * Un aviso que sólo manda hacer algo se aprende a cerrar sin leerlo; uno que pone el número
 * delante se decide cada vez que sale.
 */
export function avisoDeCopia(sinCopia: number, ultimaCopia: string | null): string {
  const trabajo = contar(sinCopia, 'entreno', 'entrenos');
  if (!ultimaCopia) {
    return `Todavía no has guardado ninguna copia: lo que llevas apuntado (${trabajo}) sólo existe en este móvil y se iría con él.`;
  }
  return `Desde la última copia (${textoDeUltimaCopia(ultimaCopia).toLowerCase()}) hay ${trabajo} sin guardar fuera del móvil.`;
}

/** «Del 21 al 27 de diciembre», o con los dos meses si la semana cae entre dos. */
export function rangoDeSemana(lunes: ClaveDia): string {
  const domingo = sumarDias(lunes, 6);
  const mismoMes = fechaDeClave(lunes).getMonth() === fechaDeClave(domingo).getMonth();
  return `Del ${mismoMes ? fechaDeClave(lunes).getDate() : formatoFecha(lunes)} al ${formatoFecha(domingo)}`;
}

/** «660 más», «3 menos» o «igual». */
export function comparado(ahora: number, antes: number, formato: (n: number) => string = cifra): string {
  const diferencia = ahora - antes;
  if (Math.abs(diferencia) < 0.05) return 'igual';
  return `${formato(Math.abs(diferencia))} ${diferencia > 0 ? 'más' : 'menos'}`;
}

/** Una serie en corto, como se diría: `80 kg × 8`, `12 rep`, `45 s`, `5,2 km en 30 min`. */
export function textoDeSerie(s: Partial<SerieRegistrada>, medida: Ejercicio['medida']): string {
  if (medida === 'distancia-tiempo') {
    const partes = [
      s.distancia ? `${kilos(s.distancia)} km` : '',
      s.segundos ? duracionCorta(s.segundos) : '',
    ].filter(Boolean);
    return partes.join(' en ') || (s.calorias ? `${cifra(s.calorias)} kcal` : '—');
  }
  if (medida === 'tiempo' || medida === 'peso-tiempo') {
    const tiempo = s.segundos ? duracionCorta(s.segundos) : '—';
    return s.peso ? `${kilos(s.peso)} kg · ${tiempo}` : tiempo;
  }
  if (!s.peso) return s.reps ? `${s.reps} rep` : '—';
  return `${medida === 'reps' ? '+' : ''}${kilos(s.peso)} kg × ${s.reps ?? '—'}`;
}

/** La misma, para una casilla estrecha: `80×8`. */
export function serieCorta(s: Partial<SerieRegistrada>, medida: Ejercicio['medida']): string {
  if (medida === 'distancia-tiempo') return s.segundos ? `${Math.round(s.segundos / 60)} min` : '—';
  if (medida === 'tiempo' || medida === 'peso-tiempo') return s.segundos ? `${s.segundos} s` : '—';
  if (!s.peso) return s.reps ? `${s.reps}` : '—';
  return `${medida === 'reps' ? '+' : ''}${kilos(s.peso)}×${s.reps ?? '—'}`;
}

export function textoDeSubida(s: Subida): string {
  return s.kilos > 0 ? `+${kilos(s.kilos)} kg` : `+${s.repeticiones} rep`;
}

/** El resumen de la semana, para mandárselo a alguien. */
export function resumenParaCompartir(
  semana: Semana,
  subidas: Subida[],
  nombreDe: (id: string) => string,
): string {
  const v = volumen(semana.volumen);
  const lineas = [
    `${rangoDeSemana(semana.lunes)}: ${contar(semana.entrenos.length, 'entreno', 'entrenos', 'sin entrenar')}`,
  ];
  if (semana.series > 0) lineas.push(`${contar(semana.series, 'serie', 'series')} y ${v.numero} ${v.unidad} movidos`);
  if (semana.cardio.hayAlgo) {
    const km = semana.cardio.kilometros > 0 ? ` y ${kilos(semana.cardio.kilometros)} km` : '';
    lineas.push(`${semana.cardio.minutos} min${km} de cardio`);
  }
  if (subidas.length > 0) {
    lineas.push('', 'Lo que he subido:');
    for (const s of subidas) {
      const marca = s.ahora.peso ? `${kilos(s.ahora.peso)} × ${s.ahora.reps}` : `${s.ahora.reps} rep`;
      lineas.push(`· ${nombreDe(s.ejercicioId)}: ${marca} (${textoDeSubida(s)})`);
    }
  }
  return lineas.join('\n');
}
