/** Las frases que se montan con datos. Aquí y no en las pantallas para poder leerlas y probarlas juntas. */

import type { Ejercicio } from '@comun/datos/ejercicios';
import {
  duracionEnSegundos,
  resumenDeCardio,
  serieCuenta,
  seriesHechas,
  volumenDeEntreno,
  type Entreno,
  type SerieRegistrada,
} from '@comun/motor/entreno';
import {
  claveDia,
  diasEntre,
  duracionCorta,
  duracionLarga,
  fechaDeClave,
  formatoFecha,
  hoy,
  sumarDias,
  type ClaveDia,
} from '@comun/motor/fechas';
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

/**
 * «Del 21 al 27 de diciembre», o con los dos meses si la semana cae entre dos. El año sólo se dice
 * si la semana entera es de otro: en la de Nochevieja, que tiene un pie en cada uno, no aclara nada.
 */
export function rangoDeSemana(lunes: ClaveDia): string {
  const domingo = sumarDias(lunes, 6);
  const sinAno = (dia: ClaveDia) => formatoFecha(dia).replace(/ de \d+$/, '');
  const mismoMes = fechaDeClave(lunes).getMonth() === fechaDeClave(domingo).getMonth();
  const deEsteAno = [lunes, domingo].some((dia) => formatoFecha(dia) === sinAno(dia));
  return `Del ${mismoMes ? fechaDeClave(lunes).getDate() : sinAno(lunes)} al ${deEsteAno ? sinAno(domingo) : formatoFecha(domingo)}`;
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

/** Un entreno entero en texto, para mandárselo a alguien o pegarlo donde haga falta. */
export function resumenDeEntreno(e: Entreno, porId: ReadonlyMap<string, Ejercicio>): string {
  const v = volumen(volumenDeEntreno(e));
  const cabecera = [
    `${e.nombre}, ${formatoFecha(e.fecha)}`,
    [
      duracionLarga(duracionEnSegundos(e)),
      contar(seriesHechas(e), 'serie', 'series'),
      volumenDeEntreno(e) > 0 ? `${v.numero} ${v.unidad}` : '',
      e.lugar ?? '',
    ].filter(Boolean).join(' · '),
  ];
  const lineas = e.ejercicios.flatMap((l) => {
    const hechas = l.series.filter(serieCuenta);
    const ejercicio = porId.get(l.ejercicioId);
    if (hechas.length === 0) return [];
    const series = hechas.map((s) => textoDeSerie(s, ejercicio?.medida ?? 'peso-reps') + (s.rpe ? ` (esfuerzo ${s.rpe})` : ''));
    return [`· ${ejercicio?.nombre ?? 'Ejercicio'}: ${series.join(', ')}`];
  });
  return [...cabecera, '', ...lineas].join('\n');
}

/** Un nombre metido en mitad de una frase: «Empezar pecho y tríceps», pero «Empezar PPL». */
export function enFrase(nombre: string): string {
  return /^\p{Lu}\p{Ll}/u.test(nombre) ? nombre.charAt(0).toLowerCase() + nombre.slice(1) : nombre;
}

export const enMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** «Pecho · barra». En los de cardio el grupo y el aparato se llaman igual, y con decirlo una vez basta. */
export function queEs(e: Pick<Ejercicio, 'grupo' | 'equipo' | 'unilateral'>): string {
  const partes = [e.grupo, e.equipo === e.grupo.toLowerCase() ? '' : e.equipo, e.unilateral ? 'un lado cada vez' : ''];
  return partes.filter(Boolean).join(' · ');
}

/**
 * El nombre de un entreno sin la rutina delante. Se guardan como «Empuje, tirón y pierna · Pecho y
 * tríceps», y en un renglón de móvil eso se corta justo por lo que distingue a uno de otro.
 */
export function nombreCorto(e: Pick<Entreno, 'nombre' | 'rutinaId'>): string {
  const i = e.rutinaId ? e.nombre.lastIndexOf(' · ') : -1;
  return i > 0 ? e.nombre.slice(i + 3) : e.nombre;
}

/** Y la rutina sola, si la hay. */
export function rutinaDelNombre(e: Pick<Entreno, 'nombre' | 'rutinaId'>): string {
  const i = e.rutinaId ? e.nombre.lastIndexOf(' · ') : -1;
  return i > 0 ? e.nombre.slice(0, i) : '';
}

/** Los tres números de un entreno: kilos y series si los hubo; si sólo fue cardio, lo recorrido. */
export function datosDeEntreno(e: Entreno, catalogo: readonly Ejercicio[]) {
  const kg = volumenDeEntreno(e);
  const v = volumen(kg);
  const cardio = resumenDeCardio([e], catalogo);
  const series = seriesHechas(e);
  const minutos = { numero: cifra(cardio.minutos), nombre: 'min de cardio' };
  const deCardio = new Set(catalogo.filter((x) => x.grupo === 'Cardio').map((x) => x.id));
  if (cardio.hayAlgo && e.ejercicios.every((l) => deCardio.has(l.ejercicioId) || !l.series.some(serieCuenta))) {
    return [
      minutos,
      ...(cardio.kilometros > 0 ? [{ numero: kilos(Math.round(cardio.kilometros * 10) / 10), nombre: 'km' }] : []),
      ...(cardio.calorias > 0 ? [{ numero: cifra(cardio.calorias), nombre: 'kcal' }] : []),
    ];
  }
  const duro = Math.max(1, Math.round(duracionEnSegundos(e) / 60));
  return [
    ...(kg > 0 ? [{ numero: v.numero, nombre: `${v.unidad} movidos` }] : []),
    { numero: cifra(series), nombre: series === 1 ? 'serie' : 'series' },
    cardio.hayAlgo ? minutos : { numero: cifra(duro), nombre: duro === 1 ? 'minuto' : 'minutos' },
  ];
}
