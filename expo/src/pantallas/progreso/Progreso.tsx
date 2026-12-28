/** Lo que se mira despacio: semanas, grupos, récords y el cuerpo. */

import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { GRUPOS } from '@comun/datos/ejercicios';
import {
  entrenosPorLugar,
  recordsDe,
  resumenDeCardio,
  seriesHechas,
  seriesPorGrupo,
  volumenDeEntreno,
  volumenPorSemana,
} from '@comun/motor/entreno';
import { fechaDeClave, formatoFecha, lunesDe, sumarDias } from '@comun/motor/fechas';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { useFoto } from '@/estado/usar';
import { cifra, contar, kilos, volumen } from '@/motor/numeros';
import { Selector, Toque } from '@/piezas/controles';
import { BarrasTumbadas, Columnas } from '@/piezas/graficos';
import { Datos } from '@/piezas/pedir';
import { useHoy } from '@/piezas/tiempo';
import { abrirFicha } from '../ejercicios/Ficha';
import { Pantalla } from '../Pantalla';
import { Cuerpo } from './Cuerpo';

type Parte = 'volumen' | 'grupos' | 'records' | 'cuerpo';
const PARTES: { valor: Parte; nombre: string }[] = [
  { valor: 'volumen', nombre: 'Volumen' },
  { valor: 'grupos', nombre: 'Grupos' },
  { valor: 'records', nombre: 'Récords' },
  { valor: 'cuerpo', nombre: 'Cuerpo' },
];

export function Progreso() {
  const [parte, setParte] = useState<Parte>('volumen');
  const { hechos } = useFoto();
  return (
    <Pantalla titulo="Progreso">
      <Selector opciones={PARTES} valor={parte} alElegir={setParte} />
      <View style={{ paddingTop: 24 }}>
        {parte === 'cuerpo' ? <Cuerpo />
          : hechos.length === 0 ? <Texto color="suave">Con dos o tres entrenos guardados, esto empieza a contar algo.</Texto>
          : parte === 'volumen' ? <Volumen />
          : parte === 'grupos' ? <Grupos />
          : <Records />}
      </View>
    </Pantalla>
  );
}

const SEMANAS = 12;
const MES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Los kilos, en corto para los ejes: `12,5 t` cuando ya son muchas cifras. */
const enCorto = (kg: number) => (kg >= 10_000 ? `${cifra(kg / 1000, kg % 1000 === 0 ? 0 : 1)} t` : `${cifra(kg)} kg`);

function Volumen() {
  const { hechos, catalogo } = useFoto();
  const este = lunesDe(useHoy());
  const { semanas, total, series, cardio, lugares } = useMemo(() => {
    const porSemana = new Map(volumenPorSemana(hechos, lunesDe).map((s) => [s.semana, s]));
    let mesAntes = -1;
    return {
      semanas: Array.from({ length: SEMANAS }, (_, i) => {
        const lunes = sumarDias(este, -7 * (SEMANAS - 1 - i));
        const s = porSemana.get(lunes);
        const mes = fechaDeClave(lunes).getMonth();
        const pie = mes !== mesAntes ? MES_CORTO[mes] : undefined;
        mesAntes = mes;
        return {
          clave: lunes,
          valor: s?.volumen ?? 0,
          titulo: `${i === SEMANAS - 1 ? 'esta semana' : `semana del ${formatoFecha(lunes)}`}, ${contar(s?.entrenos ?? 0, 'entreno', 'entrenos', 'sin entrenar')}`,
          pie,
        };
      }),
      total: hechos.reduce((t, e) => t + volumenDeEntreno(e), 0),
      series: hechos.reduce((t, e) => t + seriesHechas(e), 0),
      cardio: resumenDeCardio(hechos, catalogo),
      lugares: entrenosPorLugar(hechos),
    };
  }, [hechos, catalogo, este]);
  const v = volumen(total);
  return (
    <View style={{ gap: 32 }}>
      <View style={{ gap: 14 }}>
        <Texto papel="apartado">Las últimas {SEMANAS} semanas</Texto>
        <Columnas datos={semanas} formato={enCorto} vacio="Sin kilos en estas semanas." />
      </View>
      <View style={{ gap: 10 }}>
        <Texto papel="apartado">Desde que empezaste</Texto>
        <Datos
          datos={[
            { numero: cifra(hechos.length), nombre: hechos.length === 1 ? 'entreno' : 'entrenos' },
            { numero: v.numero, nombre: `${v.unidad} movidos` },
            { numero: cifra(series), nombre: series === 1 ? 'serie' : 'series' },
          ]}
        />
      </View>
      {cardio.hayAlgo ? (
        <View style={{ gap: 10 }}>
          <Texto papel="apartado">Cardio</Texto>
          <Datos
            datos={[
              { numero: cifra(cardio.minutos), nombre: cardio.minutos === 1 ? 'minuto' : 'minutos' },
              { numero: cardio.kilometros > 0 ? kilos(Math.round(cardio.kilometros * 10) / 10) : '—', nombre: 'km' },
              { numero: cardio.calorias > 0 ? cifra(cardio.calorias) : '—', nombre: 'kcal' },
            ]}
          />
        </View>
      ) : null}
      {lugares.length > 0 ? (
        <View style={{ gap: 14 }}>
          <Texto papel="apartado">Dónde entrenas</Texto>
          <BarrasTumbadas datos={lugares.slice(0, 6).map((l) => ({ clave: l.lugar, nombre: l.lugar, valor: l.entrenos }))} formato={cifra} />
        </View>
      ) : null}
    </View>
  );
}

function Grupos() {
  const c = useColores();
  const { hechos, catalogo } = useFoto();
  const este = lunesDe(useHoy());
  const datos = useMemo(() => {
    const hace4 = sumarDias(este, -28);
    const deEsta = seriesPorGrupo(hechos.filter((e) => e.fecha >= este), catalogo);
    const deAntes = seriesPorGrupo(hechos.filter((e) => e.fecha >= hace4 && e.fecha < este), catalogo);
    return GRUPOS.filter((g) => g !== 'Cardio' && (deEsta[g] || deAntes[g])).map((g) => ({
      clave: g,
      nombre: g,
      valor: deEsta[g] ?? 0,
      referencia: (deAntes[g] ?? 0) / 4,
    })).sort((a, b) => b.valor - a.valor || b.referencia - a.referencia);
  }, [hechos, catalogo, este]);
  if (datos.length === 0) return <Texto color="suave">Nada en las últimas cinco semanas.</Texto>;
  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 6 }}>
        <Texto papel="apartado">Series por grupo esta semana</Texto>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 4, height: 18, borderRadius: 2, backgroundColor: c.texto }} />
          <Texto papel="nota" color="suave">tu media de las cuatro semanas de antes</Texto>
        </View>
      </View>
      <BarrasTumbadas datos={datos} formato={(n) => kilos(Math.round(n * 10) / 10)} />
      <Texto papel="nota" color="suave">
        Un grupo que sólo acompaña cuenta media serie: el press de banca suma una de pecho y media de tríceps. Se suele poner en diez
        series por semana lo que hace falta para que un grupo crezca.
      </Texto>
    </View>
  );
}

function Records() {
  const c = useColores();
  const { hechos, porId } = useFoto();
  const marcas = useMemo(() => {
    const ids = new Set(hechos.flatMap((e) => e.ejercicios.map((l) => l.ejercicioId)));
    return [...ids]
      .flatMap((id) => {
        const r = recordsDe(hechos, id);
        return r.mejorPeso ? [{ id, r, mejor: r.mejorPeso }] : [];
      })
      /* Los que se siguen haciendo, arriba. */
      .sort((a, b) => (a.r.ultimaVez! < b.r.ultimaVez! ? 1 : a.r.ultimaVez! > b.r.ultimaVez! ? -1 : b.r.vecesEntrenado - a.r.vecesEntrenado));
  }, [hechos]);
  if (marcas.length === 0) return <Texto color="suave">Los récords salen de las series con peso y repeticiones. Apunta unas cuantas y aparecerán.</Texto>;
  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 12, paddingBottom: 6 }}>
        <Texto papel="nota" color="suave" style={{ flex: 1 }}>Ejercicio</Texto>
        <Texto papel="nota" color="suave" style={{ width: 92, textAlign: 'right' }}>Más peso</Texto>
        <Texto papel="nota" color="suave" style={{ width: 62, textAlign: 'right' }}>Máximo</Texto>
      </View>
      {marcas.map(({ id, r, mejor }) => (
        <Toque
          key={id}
          onPress={() => abrirFicha(id)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8, borderTopWidth: 1, borderColor: c.linea }}
        >
          <View style={{ flex: 1 }}>
            <Texto numberOfLines={2}>{porId.get(id)?.nombre ?? 'Ejercicio borrado'}</Texto>
            <Texto papel="nota" color="suave">{formatoFecha(mejor.fecha)}</Texto>
          </View>
          <Texto papel="dato" numberOfLines={1} style={{ width: 92, textAlign: 'right' }}>{kilos(mejor.peso)} × {mejor.reps}</Texto>
          <Texto papel="dato" color="suave" numberOfLines={1} style={{ width: 62, textAlign: 'right' }}>
            {r.mejorEstimado?.estimado ? kilos(r.mejorEstimado.estimado) : '—'}
          </Texto>
        </Toque>
      ))}
      <Texto papel="nota" color="suave" style={{ paddingTop: 14 }}>
        El máximo es un cálculo: lo que podrías levantar una sola vez según tu mejor serie de hasta doce repeticiones.
      </Texto>
    </View>
  );
}
