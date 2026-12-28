/** Todo lo que la pantalla del entreno necesita saber del ejercicio que se está haciendo. */

import { useMemo } from 'react';
import type { Ejercicio } from '@comun/datos/ejercicios';
import type { EjercicioDelEntreno, Entreno } from '@comun/motor/entreno';
import type { Material } from '@/almacen/formato';
import type { Descanso, Foto } from '@/estado/estado';
import { estado, useFoto, useUltimaVez } from '@/estado/usar';
import { aparatoDe, modoDe, pesoInicial, type Aparato, type Modo } from '@/motor/aparato';
import { cambiarLinea, propuestaDe, seriePendiente, siguienteLinea, type Propuesta } from '@/motor/sesion';

/** Con qué se empieza cuando no hay nada de donde sacarlo. Se ven en pantalla, así que se corrigen. */
const DE_PARTIDA: Record<Modo, Propuesta> = {
  kilos: { reps: 10 },
  cuerpo: { reps: 10 },
  tiempo: { segundos: 30 },
  cardio: { segundos: 20 * 60 },
};

export interface LineaActual {
  entreno: Entreno;
  linea: EjercicioDelEntreno;
  ejercicio: Ejercicio;
  modo: Modo;
  indice: number;
  /** Los números que se ven, que son los que se apuntan al marcar. */
  valores: Propuesta;
  aparato: Aparato;
  material: Material | undefined;
  ultima: ReturnType<typeof useUltimaVez>;
  cambiar: (cambio: (l: EjercicioDelEntreno) => EjercicioDelEntreno) => void;
}

/** Un ejercicio que ya no está en el catálogo sigue teniendo series que enseñar. */
const perdido = (id: string): Ejercicio => ({
  id, nombre: 'Ejercicio borrado', grupo: 'Cuerpo completo', equipo: 'otro', secundarios: [], medida: 'peso-reps', unilateral: false,
});

/** Los números que se verían en una serie concreta. */
export function valoresDe(
  foto: Foto,
  entreno: Entreno,
  linea: EjercicioDelEntreno,
  indice: number,
  ultima: ReturnType<typeof useUltimaVez>,
): { valores: Propuesta; aparato: Aparato; ejercicio: Ejercicio; modo: Modo } {
  const ejercicio = foto.porId.get(linea.ejercicioId) ?? perdido(linea.ejercicioId);
  const modo = modoDe(ejercicio);
  const dia = foto.datos.rutinas.find((r) => r.id === entreno.rutinaId)?.dias.find((d) => d.id === entreno.diaId);
  const plan = dia?.ejercicios.find((p) => p.ejercicioId === linea.ejercicioId);
  const p = propuestaDe(linea, indice, ultima?.series ?? null, plan?.reps);
  const material = foto.datos.ajustes.material[ejercicio.id];
  const aparato = aparatoDe(ejercicio, material, p.peso);
  const conSegundos = ejercicio.medida === 'peso-tiempo';
  return {
    ejercicio,
    modo,
    aparato,
    valores: {
      ...p,
      peso: p.peso ?? (modo === 'kilos' ? pesoInicial(aparato) : undefined),
      reps: conSegundos || modo === 'tiempo' || modo === 'cardio' ? undefined : p.reps ?? DE_PARTIDA[modo].reps,
      segundos: conSegundos ? p.segundos ?? 30 : modo === 'tiempo' || modo === 'cardio' ? p.segundos ?? DE_PARTIDA[modo].segundos : undefined,
    },
  };
}

export function useLineaActual(elegida: { linea: string; serie: number } | null): LineaActual | null {
  const foto = useFoto();
  const entreno = foto.enCurso;
  const linea = entreno?.ejercicios.find((l) => l.id === foto.sesion.lineaId) ?? entreno?.ejercicios[0];
  const ultima = useUltimaVez(linea?.ejercicioId);
  return useMemo(() => {
    if (!entreno || !linea) return null;
    const vale = elegida?.linea === linea.id && elegida.serie < linea.series.length;
    const indice = vale ? elegida.serie : seriePendiente(linea) ?? linea.series.length - 1;
    const v = valoresDe(foto, entreno, linea, indice, ultima);
    return {
      entreno,
      linea,
      indice,
      ultima,
      ...v,
      material: foto.datos.ajustes.material[linea.ejercicioId],
      cambiar: (cambio) => estado.cambiarEntreno(entreno.id, (e) => cambiarLinea(e, linea.id, cambio)),
    };
  }, [foto, entreno, linea, elegida, ultima]);
}

/** Qué viene después de la serie por la que se está descansando. */
export function loSiguiente(foto: Foto, descanso: Descanso): { linea: EjercicioDelEntreno; indice: number } | null {
  const entreno = foto.enCurso;
  const linea = entreno?.ejercicios.find((l) => l.id === descanso.lineaId);
  if (!entreno || !linea) return null;
  const enEsta = seriePendiente(linea);
  if (enEsta !== null) return { linea, indice: enEsta };
  const otra = siguienteLinea(entreno, linea.id);
  return otra ? { linea: otra, indice: seriePendiente(otra) ?? 0 } : null;
}

export function cambiarMaterial(id: string, cambio: Partial<Material>) {
  const { material } = estado.leer().datos.ajustes;
  estado.cambiarAjustes({ material: { ...material, [id]: { ...material[id], ...cambio } } });
}
