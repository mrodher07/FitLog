/** Cerrar un entreno, y lo que se ve justo después. */

import { Share, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Ejercicio } from '@comun/datos/ejercicios';
import {
  duracionEnSegundos,
  resumenDeCardio,
  serieCuenta,
  seriesHechas,
  volumenDeEjercicio,
  volumenDeEntreno,
  type Entreno,
  type RecordBatido,
} from '@comun/motor/entreno';
import { duracionLarga } from '@comun/motor/fechas';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { estado, useFoto } from '@/estado/usar';
import { DISCOS } from '@/motor/discos';
import { cifra, contar, kilos, volumen } from '@/motor/numeros';
import { nombreCorto, resumenDeEntreno } from '@/motor/textos';
import { Hoja } from '@/navegacion/Capas';
import { navegacion } from '@/navegacion/pila';
import { useHuecoDeAvisos } from '@/piezas/avisos';
import { Boton } from '@/piezas/controles';
import { BarraDeVolumen, DiscoDeFrente, type PlacaDeBarra } from '@/piezas/hierro';
import { useAlto } from '@/piezas/medir';
import { Datos } from '@/piezas/pedir';
import { guardarComoRutina } from '../rutinas/GuardarComoRutina';
import { descartar } from './hojas';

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
  return [
    ...(kg > 0 ? [{ numero: v.numero, nombre: `${v.unidad} movidos` }] : []),
    { numero: cifra(series), nombre: series === 1 ? 'serie' : 'series' },
    cardio.hayAlgo ? minutos : { numero: cifra(Math.max(1, Math.round(duracionEnSegundos(e) / 60))), nombre: 'minutos' },
  ];
}

/** Un disco por ejercicio, más grande cuanto más se movió. */
export function placasDeEntreno(e: Entreno, porId: ReadonlyMap<string, Ejercicio>): PlacaDeBarra[] {
  const colores = DISCOS.slice(0, 4);
  let n = 0;
  return e.ejercicios
    .filter((l) => l.series.some(serieCuenta))
    .slice(0, 9)
    .map((l) => {
      const kg = volumenDeEjercicio(l);
      const esCardio = porId.get(l.ejercicioId)?.grupo === 'Cardio';
      const { color, tinta } = colores[n % colores.length];
      if (kg > 0) n += 1;
      return kg > 0
        ? { clave: l.id, volumen: kg, color, tinta, forma: 'disco' as const }
        : { clave: l.id, volumen: 0, color: esCardio ? '#F0BF2A' : '#69727E', tinta, forma: 'aro' as const };
    });
}

// ─────────────────────── Antes de cerrar ───────────────────────

function HojaDeTerminar() {
  const { enCurso, catalogo, porId } = useFoto();
  if (!enCurso) return null;
  const sinHacer = enCurso.ejercicios.filter((l) => l.series.every((s) => !s.hecha));
  const hechas = seriesHechas(enCurso);
  const nada = enCurso.ejercicios.every((l) => l.series.every((s) => !s.hecha));
  return (
    <Hoja
      titulo={nada ? 'Aún no hay nada apuntado' : 'Terminar entreno'}
      nota={nada ? undefined : `${nombreCorto(enCurso)}, ${duracionLarga(duracionEnSegundos(enCurso))}`}
      pie={
        nada ? (
          <>
            <Boton texto="Seguir entrenando" tono="principal" grande onPress={() => navegacion.cerrarHoja()} />
            <Boton texto="Descartar entreno" tono="peligro" onPress={() => descartar(enCurso.id, 0)} />
          </>
        ) : (
          <>
            <Boton
              texto="Terminar"
              tono="principal"
              grande
              onPress={() => {
                const batidos = estado.terminar(enCurso.id);
                navegacion.irA('semana');
                navegacion.abrirPagina('hecho', <Hecho id={enCurso.id} batidos={batidos} />);
              }}
            />
            <Boton texto="Seguir entrenando" onPress={() => navegacion.cerrarHoja()} />
          </>
        )
      }
    >
      <View style={{ gap: 18, paddingBottom: 4 }}>
        {nada ? (
          <Texto color="suave">Marca al menos una serie como hecha, o descártalo si era una prueba.</Texto>
        ) : (
          <Datos datos={datosDeEntreno(enCurso, catalogo)} />
        )}
        {!nada && sinHacer.length > 0 ? (
          <Texto color="aviso">
            {sinHacer.length === 1 ? 'Hay un ejercicio sin ninguna serie marcada' : `Hay ${sinHacer.length} ejercicios sin ninguna serie marcada`}
            {' '}y no {sinHacer.length === 1 ? 'contará' : 'contarán'}: {sinHacer.map((l) => porId.get(l.ejercicioId)?.nombre ?? 'uno borrado').join(', ')}.
          </Texto>
        ) : null}
        {!nada && hechas === 0 ? <Texto color="aviso">Sólo has marcado calentamientos, que no cuentan para las estadísticas.</Texto> : null}
      </View>
    </Hoja>
  );
}

export const terminar = () => navegacion.abrirHoja('terminar', <HojaDeTerminar />);

// ─────────────────────── Después ───────────────────────

const QUE_RECORD = { peso: 'Nunca habías movido tanto', estimado: 'Tu mejor serie hasta ahora', reps: 'Más repeticiones que nunca' };

export function Records({ batidos }: { batidos: RecordBatido[] }) {
  const c = useColores();
  const { porId } = useFoto();
  return (
    <View>
      {batidos.map((r, i) => {
        const sube = r.antes === null ? 0 : r.ahora - r.antes;
        return (
          <View key={r.ejercicioId} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 66, borderTopWidth: i > 0 ? 1 : 0, borderColor: c.linea }}>
            <DiscoDeFrente color={c.acento} tinta={c.tintaAcento} texto={`+${r.tipo === 'reps' ? sube : kilos(Math.round(sube * 10) / 10)}`} />
            <View style={{ flex: 1 }}>
              <Texto numberOfLines={2}>{porId.get(r.ejercicioId)?.nombre}</Texto>
              <Texto papel="nota" color="suave">{QUE_RECORD[r.tipo]}</Texto>
            </View>
            <Texto papel="dato">{r.tipo === 'reps' ? `${r.ahora} rep` : `${kilos(r.ahora)} kg`}</Texto>
          </View>
        );
      })}
    </View>
  );
}

function Hecho({ id, batidos }: { id: string; batidos: RecordBatido[] }) {
  const c = useColores();
  const margen = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { hechos, catalogo, porId } = useFoto();
  const [pie, medirPie] = useAlto();
  useHuecoDeAvisos(margen.bottom + 16 + pie);
  const e = hechos.find((x) => x.id === id);
  if (!e) return null;
  const suelto = !e.rutinaId;
  return (
    <View style={{ flex: 1, paddingTop: margen.top + 28, paddingBottom: margen.bottom + 16, justifyContent: 'space-between' }}>
      <View style={{ gap: 24, flexShrink: 1 }}>
        <View style={{ paddingHorizontal: 20, gap: 2 }}>
          <Texto papel="pagina" accessibilityRole="header">Entreno hecho</Texto>
          <Texto color="suave" numberOfLines={2}>{nombreCorto(e)}, {duracionLarga(duracionEnSegundos(e))}</Texto>
        </View>
        <BarraDeVolumen placas={placasDeEntreno(e, porId)} ancho={width} />
        <View style={{ paddingHorizontal: 20 }}><Datos datos={datosDeEntreno(e, catalogo)} /></View>
        {batidos.length > 0 ? (
          <View style={{ paddingHorizontal: 20, flexShrink: 1 }}>
            <Texto papel="apartado">{batidos.length === 1 ? 'Has batido un récord' : `Has batido ${batidos.length} récords`}</Texto>
            <Records batidos={batidos.slice(0, 3)} />
            {batidos.length > 3 ? <Texto papel="nota" color="suave">Y {contar(batidos.length - 3, 'récord más', 'récords más')}, en Progreso.</Texto> : null}
          </View>
        ) : null}
      </View>
      <View onLayout={medirPie} style={{ paddingHorizontal: 20, gap: 10, paddingTop: 16 }}>
        <Boton texto="Listo" tono="principal" grande onPress={() => navegacion.cerrarPagina()} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Boton
            texto="Compartir"
            icono="compartir"
            style={{ flex: 1 }}
            onPress={() => void Share.share({ message: resumenDeEntreno(e, porId) }).catch(() => {})}
          />
          {suelto ? <Boton texto="Hacerlo rutina" icono="lista" style={{ flex: 1, borderColor: c.linea }} onPress={() => guardarComoRutina(e)} /> : null}
        </View>
      </View>
    </View>
  );
}
