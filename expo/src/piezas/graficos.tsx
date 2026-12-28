/**
 * Los gráficos. Tres, y sin librería: columnas para lo que se acumula cada semana, una línea para
 * lo que cambia con el tiempo y barras tumbadas para comparar grupos.
 *
 * En los tres se puede tocar para leer el número exacto. Lo que no se toca se queda callado: una
 * sola cifra a la vista —la última— dice más que doce apiñadas.
 */

import { useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { Toque } from './controles';

/** Un número redondo por encima del mayor, para que la rejilla diga algo. */
function techo(maximo: number): number {
  if (maximo <= 0) return 1;
  const base = 10 ** Math.floor(Math.log10(maximo));
  return [1, 1.5, 2, 3, 4, 5, 7.5, 10].map((n) => n * base).find((n) => n >= maximo) ?? maximo;
}

export interface Columna {
  clave: string;
  valor: number;
  /** Lo que se lee al tocarla. */
  titulo: string;
  /** Debajo del eje, sólo en algunas. */
  pie?: string;
}

const ALTO = 150;
/** A la derecha, para los números de la rejilla: si van encima, la última columna los tapa. */
const MARGEN = 42;

export function Columnas({ datos, formato, vacio }: { datos: Columna[]; formato: (n: number) => string; vacio: string }) {
  const c = useColores();
  const [tocada, setTocada] = useState<string | null>(null);
  const cual = datos.find((d) => d.clave === tocada) ?? datos.at(-1);
  const tope = techo(Math.max(...datos.map((d) => d.valor), 0));
  if (!cual || datos.every((d) => d.valor === 0)) return <Texto color="suave">{vacio}</Texto>;
  return (
    <View style={{ gap: 12 }}>
      <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <Texto papel="dato">{formato(cual.valor)}</Texto>
        <Texto papel="nota" color="suave">{cual.titulo}</Texto>
      </View>
      <View>
        <View style={{ height: ALTO }}>
          <Rejilla tope={tope} formato={formato} />
          <View style={[StyleSheet.absoluteFill, { right: MARGEN, flexDirection: 'row', alignItems: 'flex-end' }]}>
            {datos.map((d) => {
              const esta = d.clave === cual.clave;
              return (
                <Toque
                  key={d.clave}
                  dice={`${d.titulo}: ${formato(d.valor)}`}
                  onPress={() => setTocada(d.clave)}
                  style={{ flex: 1, height: ALTO, justifyContent: 'flex-end', paddingHorizontal: 2 }}
                >
                  <View
                    style={{
                      height: d.valor > 0 ? Math.max(3, (d.valor / tope) * ALTO) : 0,
                      borderTopLeftRadius: 4,
                      borderTopRightRadius: 4,
                      backgroundColor: esta ? c.acento : c.oscuro ? '#5E7A18' : '#A7BF62',
                    }}
                  />
                </Toque>
              );
            })}
          </View>
        </View>
        <View style={{ height: 1, backgroundColor: c.lineaFuerte }} />
        <View style={{ flexDirection: 'row', paddingTop: 5, height: 22, paddingRight: MARGEN }}>
          {datos.map((d) => (
            <View key={d.clave} style={{ flex: 1, alignItems: 'center' }}>
              {d.pie ? (
                <Texto papel="nota" color="suave" maxFontSizeMultiplier={1} numberOfLines={1} style={{ fontSize: 12, lineHeight: 15, width: 60, textAlign: 'center' }}>
                  {d.pie}
                </Texto>
              ) : null}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

function Rejilla({ tope, formato }: { tope: number; formato: (n: number) => string }) {
  const c = useColores();
  return (
    <>
      {[0, 0.5].map((p) => (
        <View key={p} style={{ position: 'absolute', left: 0, right: 0, top: p * ALTO, height: 1, backgroundColor: c.linea }}>
          <Texto papel="nota" color="suave" maxFontSizeMultiplier={1} style={{ position: 'absolute', right: 0, top: 3, fontSize: 12, lineHeight: 15 }}>
            {formato(tope * (1 - p))}
          </Texto>
        </View>
      ))}
    </>
  );
}

export interface Punto {
  clave: string;
  valor: number;
  titulo: string;
  /** Cuándo, para que un mes sin entrenar se vea como un hueco y no como un paso. */
  dia: number;
}

/** Una línea en el tiempo. Se arrastra el dedo para recorrerla. */
export function Linea({ puntos, formato }: { puntos: Punto[]; formato: (n: number) => string }) {
  const c = useColores();
  const [ancho, setAncho] = useState(0);
  const [tocado, setTocado] = useState<number | null>(null);
  if (puntos.length === 0) return null;
  const i = tocado ?? puntos.length - 1;
  const cual = puntos[Math.min(i, puntos.length - 1)];

  const valores = puntos.map((p) => p.valor);
  const [min, max] = [Math.min(...valores), Math.max(...valores)];
  /* No empieza en cero: aquí lo que importa es si sube, y de 100 a 105 no se vería. */
  const aire = Math.max((max - min) * 0.18, max * 0.02, 0.5);
  const [bajo, alto] = [min - aire, max + aire];
  const [desde, hasta] = [puntos[0].dia, puntos[puntos.length - 1].dia];
  const M = 9;
  const x = (p: Punto) => (hasta === desde ? ancho / 2 : M + ((p.dia - desde) / (hasta - desde)) * (ancho - 2 * M));
  const y = (p: Punto) => M + (1 - (p.valor - bajo) / (alto - bajo)) * (ALTO - 2 * M);
  const trazo = puntos.map((p, n) => `${n === 0 ? 'M' : 'L'}${x(p).toFixed(1)} ${y(p).toFixed(1)}`).join('');

  const seguir = (e: GestureResponderEvent) => {
    const dedo = e.nativeEvent.locationX;
    let mejor = 0;
    puntos.forEach((p, n) => {
      if (Math.abs(x(p) - dedo) < Math.abs(x(puntos[mejor]) - dedo)) mejor = n;
    });
    setTocado(mejor);
  };
  return (
    <View style={{ gap: 12 }}>
      <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <Texto papel="dato">{formato(cual.valor)}</Texto>
        <Texto papel="nota" color="suave">{cual.titulo}</Texto>
      </View>
      <View
        style={{ height: ALTO }}
        onLayout={(e) => setAncho(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => true}
        onResponderGrant={seguir}
        onResponderMove={seguir}
      >
        {ancho > 0 ? (
          <Svg width={ancho} height={ALTO} pointerEvents="none">
            <Line x1={0} x2={ancho} y1={ALTO - 0.5} y2={ALTO - 0.5} stroke={c.linea} strokeWidth={1} />
            <Line x1={0} x2={ancho} y1={0.5} y2={0.5} stroke={c.linea} strokeWidth={1} />
            <Line x1={x(cual)} x2={x(cual)} y1={0} y2={ALTO} stroke={c.lineaFuerte} strokeWidth={1} />
            {puntos.length > 1 ? <Path d={trazo} fill="none" stroke={c.acentoTexto} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" /> : null}
            {puntos.length <= 30 ? puntos.map((p) => <Circle key={p.clave} cx={x(p)} cy={y(p)} r={3} fill={c.acentoTexto} />) : null}
            <Circle cx={x(cual)} cy={y(cual)} r={7} fill={c.acentoTexto} stroke={c.fondo} strokeWidth={3} />
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

export interface BarraDeGrupo {
  clave: string;
  nombre: string;
  valor: number;
  /** Con qué se compara: una rayita encima de la barra. */
  referencia?: number;
}

/** Barras tumbadas, con el nombre encima y el número al final. */
export function BarrasTumbadas({ datos, formato }: { datos: BarraDeGrupo[]; formato: (n: number) => string }) {
  const c = useColores();
  const tope = Math.max(1, ...datos.flatMap((d) => [d.valor, d.referencia ?? 0]));
  return (
    <View style={{ gap: 13 }}>
      {datos.map((d) => (
        <View
          key={d.clave}
          accessible
          accessibilityLabel={`${d.nombre}: ${formato(d.valor)}${d.referencia === undefined ? '' : `, de media ${formato(d.referencia)}`}`}
          style={{ gap: 5 }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Texto papel="nota" style={{ fontSize: 15 }}>{d.nombre}</Texto>
            <Texto papel="datoCorto">{formato(d.valor)}</Texto>
          </View>
          <View style={{ height: 12, borderRadius: 4, backgroundColor: c.panelAlto }}>
            <View style={{ width: `${(d.valor / tope) * 100}%`, height: 12, borderRadius: 4, backgroundColor: c.oscuro ? c.acento : '#5C8000' }} />
            {d.referencia === undefined ? null : (
              <View style={{ position: 'absolute', left: `${(d.referencia / tope) * 100}%`, marginLeft: -2, top: -4, width: 4, height: 20, borderRadius: 2, backgroundColor: c.texto, borderWidth: 1, borderColor: c.fondo }} />
            )}
          </View>
        </View>
      ))}
    </View>
  );
}
