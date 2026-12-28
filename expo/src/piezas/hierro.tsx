/**
 * El hierro: la barra con sus discos, la pila de placas, las mancuernas.
 *
 * Es lo que hace que esta aplicación se entienda desde el banco sin leer. No son adornos: cada
 * disco mide y pinta lo que mide y pinta el de verdad, así que lo que se ve en la pantalla es
 * exactamente lo que tiene que haber en la barra.
 */

import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useColores } from '@/diseno/tema';
import { Numero, Texto } from '@/diseno/texto';
import { DISCOS, type Disco } from '@/motor/discos';
import { cifra, kilos } from '@/motor/numeros';
import { duracion } from '@/navegacion/Capas';
import { Toque } from './controles';
import { useValor } from './movimiento';

export const ALTO_DE_BARRA = 156;
const DISCO_POR_KG = new Map(DISCOS.map((d) => [d.kg, d]));

/**
 * El dibujo entero, más grande o más pequeño. Las medidas de la barra están atadas unas a otras,
 * y así caben en una pantalla baja sin rehacerlas; a cambio se le da más ancho, para que siga
 * llegando de lado a lado.
 */
export function AEscala({ escala, ancho, children }: { escala: number; ancho: number; children: (ancho: number) => ReactNode }) {
  const propio = ancho / escala;
  return (
    <View style={{ width: ancho, height: ALTO_DE_BARRA * escala }}>
      <View style={{ width: propio, height: ALTO_DE_BARRA, transformOrigin: 'top left', transform: [{ scale: escala }] }}>
        {children(propio)}
      </View>
    </View>
  );
}

/** Un disco visto de canto, entrando desde fuera como se mete en la barra. */
function DeCanto({ disco, escala, desde }: { disco: Disco; escala: number; desde: number }) {
  const c = useColores();
  const valor = useValor(0);
  useEffect(() => {
    Animated.timing(valor, {
      toValue: 1,
      duration: duracion(190),
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [valor]);
  const ancho = Math.max(5, disco.ancho * escala);
  return (
    <Animated.View
      style={{
        width: ancho,
        height: disco.alto,
        borderRadius: 4,
        backgroundColor: disco.color,
        borderWidth: c.oscuro ? 0 : 1,
        borderColor: c.filoDeDisco,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: valor.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
        transform: [{ translateX: valor.interpolate({ inputRange: [0, 1], outputRange: [desde, 0] }) }],
      }}
    >
      <View style={[estilos.brillo, { left: 0, backgroundColor: 'rgba(255,255,255,0.2)' }]} />
      <View style={[estilos.brillo, { right: 0, backgroundColor: 'rgba(0,0,0,0.24)' }]} />
      {ancho >= 18 ? (
        <Texto papel="notaFuerte" maxFontSizeMultiplier={1} style={{ color: disco.tinta, fontFamily: 'SairaCondensed_700Bold', fontSize: 14, lineHeight: 18 }}>
          {kilos(disco.kg)}
        </Texto>
      ) : null}
    </Animated.View>
  );
}

function Lado({ discos, sitio, izquierda }: { discos: number[]; sitio: number; izquierda: boolean }) {
  const puestos = discos.map((kg) => DISCO_POR_KG.get(kg)!);
  const total = puestos.reduce((t, d) => t + d.ancho, 0) + 2 * Math.max(0, puestos.length - 1);
  const escala = Math.min(1, (sitio - 6) / Math.max(1, total));
  return (
    <View style={{ width: sitio, height: '100%', flexDirection: izquierda ? 'row-reverse' : 'row', alignItems: 'center', gap: 2 }}>
      {puestos.map((d, i) => (
        <DeCanto key={`${i}-${d.kg}`} disco={d} escala={escala} desde={izquierda ? -44 : 44} />
      ))}
    </View>
  );
}

/**
 * La barra cargada, vista de frente. Al tocarla se quita el último disco de cada lado.
 *
 * Con `unLado` se dibuja la punta de una barra apoyada en el suelo, como en el remo en T.
 */
export function Barra({
  discos,
  ancho,
  conBarra,
  unLado,
  alQuitar,
}: {
  discos: number[];
  ancho: number;
  /** Las máquinas de discos no tienen barra larga: sólo los tubos donde se meten. */
  conBarra: boolean;
  unLado?: boolean;
  alQuitar?: () => void;
}) {
  const c = useColores();
  const centro = unLado ? 0 : conBarra ? 100 : 128;
  const manga = unLado ? Math.min(190, ancho * 0.52) : (ancho - centro) / 2 - 8;
  const collarin = <View style={{ width: 8, height: 36, borderRadius: 3, backgroundColor: c.cromoClaro }} />;
  return (
    <Toque
      dice={discos.length > 0 ? 'Quitar el último disco' : 'Barra sin discos'}
      onPress={() => discos.length > 0 && alQuitar?.()}
      style={{ width: ancho, height: ALTO_DE_BARRA }}
    >
      <View style={[estilos.eje, { left: unLado ? 0 : manga, right: unLado ? manga : manga, backgroundColor: c.hierro }]} />
      <View style={[StyleSheet.absoluteFill, { flexDirection: 'row', alignItems: 'center' }]}>
        {unLado ? <View style={{ flex: 1 }} /> : (
          <>
            <View style={{ width: manga, height: '100%', justifyContent: 'center' }}>
              <View style={[estilos.manga, { backgroundColor: c.cromo }]} />
              <Lado discos={discos} sitio={manga} izquierda />
            </View>
            {collarin}
            <View style={{ flex: 1 }} />
          </>
        )}
        {collarin}
        <View style={{ width: manga, height: '100%', justifyContent: 'center' }}>
          <View style={[estilos.manga, { backgroundColor: c.cromo }]} />
          <Lado discos={discos} sitio={manga} izquierda={false} />
        </View>
      </View>
    </Toque>
  );
}

/** Los discos sueltos, de frente: tocar uno lo pone en la barra. */
export function JuegoDeDiscos({ lados, ancho, alPoner }: { lados: number; ancho: number; alPoner: (kg: number) => void }) {
  const lado = Math.min(48, Math.floor((ancho - 6 * (DISCOS.length - 1)) / DISCOS.length));
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {DISCOS.map((d) => (
        <Toque
          key={d.kg}
          dice={`Poner ${kilos(d.kg)} ${lados === 2 ? 'por lado' : 'kilos'}`}
          hitSlop={{ top: 6, bottom: 6, left: 3, right: 3 }}
          onPress={() => alPoner(d.kg)}
        >
          <DiscoDeFrente color={d.color} tinta={d.tinta} texto={d.kg === 1.25 ? '1,25' : kilos(d.kg)} lado={lado} />
        </Toque>
      ))}
    </View>
  );
}

export function DiscoDeFrente({ color, tinta, texto, lado = 46 }: { color: string; tinta: string; texto: string; lado?: number }) {
  const c = useColores();
  return (
    <View
      style={{
        width: lado,
        height: lado,
        borderRadius: lado / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 3,
        borderColor: c.oscuro ? 'rgba(255,255,255,0.26)' : c.filoDeDisco,
      }}
    >
      <Texto maxFontSizeMultiplier={1} style={{ color: tinta, fontFamily: 'SairaCondensed_700Bold', fontSize: texto.length > 3 ? 14 : 17, lineHeight: 21 }}>
        {texto}
      </Texto>
    </View>
  );
}

const ALTO_DE_PLACA = 44;
const HUECO = 14;

/** La pila de una máquina: se toca la placa en la que entra el pasador. */
export function Pila({
  placas,
  placa,
  ancho,
  alto,
  alElegir,
}: {
  /** En cuál está el pasador. Cero si en ninguna. */
  placas: number;
  /** Lo que pesa cada una. */
  placa: number;
  ancho: number;
  alto: number;
  alElegir: (placas: number) => void;
}) {
  const c = useColores();
  const caja = useRef<ScrollViewInstance>(null);
  const cuantas = Math.max(20, placas + 6);
  const primera = useRef(true);
  const visibles = Math.floor((alto - HUECO * 2) / ALTO_DE_PLACA);
  /* A la derecha queda sitio para el pomo del pasador, que sobresale. */
  const larga = ancho - 30;

  /* Se deja a la vista la placa elegida con un par de las de abajo, para que se vea que sigue. */
  useEffect(() => {
    const y = Math.max(0, (placas - visibles + 2) * ALTO_DE_PLACA);
    if (placas > 0) caja.current?.scrollTo({ y, animated: !primera.current });
    primera.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibles]);

  return (
    <View style={{ width: ancho, height: alto }}>
      <ScrollView ref={caja} nestedScrollEnabled showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: HUECO, paddingBottom: 6 }}>
        <View style={[estilos.guia, { left: larga * 0.22, backgroundColor: c.lineaFuerte }]} />
        <View style={[estilos.guia, { left: larga * 0.74, backgroundColor: c.lineaFuerte }]} />
        <View style={[estilos.cable, { left: larga / 2 - 2, backgroundColor: c.cromoClaro }]} />
        {Array.from({ length: cuantas }, (_, i) => {
          const n = i + 1;
          const dentro = n <= placas;
          return (
            <Toque
              key={n}
              dice={`${kilos(n * placa)} kilos`}
              accessibilityState={{ selected: n === placas }}
              onPress={() => alElegir(n === placas ? n - 1 : n)}
              style={{ width: ancho, height: ALTO_DE_PLACA, marginBottom: n === placas ? HUECO : 0 }}
            >
              <View style={[estilos.placa, { width: larga, backgroundColor: dentro ? c.placa : c.placaLibre }]}>
                <View style={[estilos.cantoDeArriba, { backgroundColor: 'rgba(255,255,255,0.16)' }]} />
                <View style={[estilos.cantoDeAbajo, { backgroundColor: 'rgba(0,0,0,0.2)' }]} />
                <Texto papel="dato" color={dentro ? 'tintaPlaca' : 'suave'} maxFontSizeMultiplier={1} style={{ fontSize: 21 }}>
                  {kilos(n * placa)}
                </Texto>
              </View>
              {n === placas ? (
                <>
                  <View style={[estilos.pasador, { left: larga - 46, backgroundColor: c.acento, borderColor: c.fondo }]} />
                  <View style={[estilos.pomo, { left: larga + 7, backgroundColor: c.acento }]} />
                </>
              ) : null}
            </Toque>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** Una mancuerna, más gorda cuanto más pesa. */
export function Mancuerna({ peso, ancho }: { peso: number; ancho: number }) {
  const c = useColores();
  const t = Math.min(1, Math.sqrt(Math.max(0, peso) / 50));
  const alto = 46 + 74 * t;
  const grueso = 24 + 34 * t;
  const agarre = 92;
  const total = agarre + 2 * (grueso + 14);
  const y = (n: number) => (ALTO_DE_BARRA - n) / 2;
  const x = (ancho - total) / 2;
  return (
    <Svg width={ancho} height={ALTO_DE_BARRA}>
      <Rect x={x + grueso} y={y(18)} width={agarre + 28} height={18} fill={c.hierro} />
      {[x + grueso + 2, x + grueso + 14 + agarre].map((q) => (
        <Rect key={q} x={q} y={y(alto * 0.62)} width={12} height={alto * 0.62} rx={3} fill={c.cromo} />
      ))}
      {[x, x + total - grueso].map((q) => (
        <Rect key={q} x={q} y={y(alto)} width={grueso} height={alto} rx={7} fill={c.oscuro ? '#58626D' : '#3A434D'} />
      ))}
      {[x + 4, x + total - grueso + 4].map((q) => (
        <Rect key={q} x={q} y={y(alto) + 5} width={4} height={alto - 10} rx={2} fill="rgba(255,255,255,0.22)" />
      ))}
    </Svg>
  );
}

export function Kettlebell({ peso, ancho }: { peso: number; ancho: number }) {
  const c = useColores();
  const t = Math.min(1, Math.sqrt(Math.max(0, peso) / 40));
  const lado = 96 + 50 * t;
  const cuerpo = c.oscuro ? '#58626D' : '#3A434D';
  return (
    <Svg width={ancho} height={ALTO_DE_BARRA}>
      <Svg x={(ancho - lado) / 2} y={ALTO_DE_BARRA - lado - 2} width={lado} height={lado} viewBox="0 0 100 100">
        <Path d="M28 46C20 22 27 7 50 7s30 15 22 39" fill="none" stroke={c.cromo} strokeWidth={11} strokeLinecap="round" />
        <Path d="M50 33c23 0 34 14 34 32 0 13-6 22-12 28a5 5 0 0 1-4 2H32a5 5 0 0 1-4-2c-6-6-12-15-12-28 0-18 11-32 34-32z" fill={cuerpo} />
        <Circle cx={50} cy={65} r={17} fill={c.fondo} opacity={0.28} />
        <Path d="M27 55c3-8 9-12 16-14" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth={4} strokeLinecap="round" />
      </Svg>
    </Svg>
  );
}

/** Los minutos de cardio, como la vuelta de un reloj: media hora es media vuelta. */
export function Vuelta({ minutos, lado, children }: { minutos: number; lado: number; children?: ReactNode }) {
  const c = useColores();
  const grosor = 12;
  const radio = (lado - grosor) / 2;
  const largo = 2 * Math.PI * radio;
  const parte = Math.min(1, Math.max(0, minutos) / 60);
  return (
    <View style={{ width: lado, height: lado, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={lado} height={lado} style={StyleSheet.absoluteFill}>
        <Circle cx={lado / 2} cy={lado / 2} r={radio} fill="none" stroke={c.panelAlto} strokeWidth={grosor} />
        {parte > 0 ? (
          <Circle
            cx={lado / 2}
            cy={lado / 2}
            r={radio}
            fill="none"
            stroke={c.oscuro ? c.aviso : '#D9A400'}
            strokeWidth={grosor}
            strokeLinecap={parte < 1 ? 'round' : 'butt'}
            strokeDasharray={`${largo * parte} ${largo}`}
            transform={`rotate(-90 ${lado / 2} ${lado / 2})`}
          />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

// ─────────────────────── La barra que cuenta cosas ───────────────────────

export interface PlacaDeBarra {
  clave: string;
  volumen: number;
  color: string;
  tinta: string;
  /** Qué se dibuja: un disco, un aro de cardio, un hueco de puntos o nada. */
  forma: 'disco' | 'aro' | 'hueco' | 'nada';
  /** Debajo de la barra. */
  pie?: string;
  subpie?: string;
  resaltado?: boolean;
  alTocar?: () => void;
  dice?: string;
}

const ALTO_DE_TRAMO = 184;

/** Una barra con un disco por cada cosa, más grande cuanto más volumen: los días de una semana, los ejercicios de un entreno. */
export function BarraDeVolumen({ placas, ancho }: { placas: PlacaDeBarra[]; ancho: number }) {
  const c = useColores();
  const tope = Math.max(1, ...placas.map((p) => p.volumen));
  const hueco = (ancho - 28) / Math.max(1, placas.length);
  const grueso = Math.min(46, hueco - 6);
  return (
    <View style={{ width: ancho }}>
      <View style={[estilos.ejeDeVolumen, { backgroundColor: c.hierro }]} />
      <View style={{ flexDirection: 'row', paddingHorizontal: 14 }}>
        {placas.map((p) => {
          /* La raíz y no la proporción directa: un día flojo al lado de uno enorme tiene que
             seguir pareciendo un disco y no una moneda. */
          const alto = 74 + (ALTO_DE_TRAMO - 74) * Math.sqrt(p.volumen / tope);
          const Tramo = p.alTocar ? Toque : View;
          return (
            <Tramo
              key={p.clave}
              {...(p.alTocar ? { dice: p.dice, onPress: p.alTocar } : { accessible: true, accessibilityLabel: p.dice })}
              style={{ width: hueco, alignItems: 'center' }}
            >
              <View style={{ height: ALTO_DE_TRAMO, justifyContent: 'center' }}>
                {p.forma === 'disco' ? (
                  <View style={[estilos.discoDeVolumen, { width: grueso, height: alto, backgroundColor: p.color, borderWidth: c.oscuro ? 0 : 1, borderColor: c.filoDeDisco }]}>
                    <View style={[estilos.brilloAncho, { left: 0, backgroundColor: 'rgba(255,255,255,0.2)' }]} />
                    <View style={[estilos.brilloAncho, { right: 0, backgroundColor: 'rgba(0,0,0,0.24)' }]} />
                    <Numero alto={p.volumen >= 10_000 ? 14 : 16} style={{ color: p.tinta, fontFamily: 'SairaCondensed_700Bold' }}>
                      {p.volumen > 0 ? cifra(p.volumen) : ''}
                    </Numero>
                  </View>
                ) : p.forma === 'aro' ? (
                  <View style={[estilos.aro, { borderColor: p.color, backgroundColor: c.fondo }]} />
                ) : p.forma === 'hueco' ? (
                  <View style={[estilos.huecoDePuntos, { width: grueso, borderColor: c.suave, backgroundColor: c.fondo }]} />
                ) : null}
              </View>
              <View style={{ alignItems: 'center', paddingTop: 4, minHeight: 42 }}>
                <Texto papel={p.resaltado ? 'notaFuerte' : 'nota'} color={p.resaltado ? 'texto' : 'suave'} maxFontSizeMultiplier={1.1}>
                  {p.pie ?? ''}
                </Texto>
                <Texto papel={p.resaltado ? 'notaFuerte' : 'nota'} color={p.resaltado ? 'texto' : 'suave'} maxFontSizeMultiplier={1} numberOfLines={1} style={{ fontSize: 13, lineHeight: 17 }}>
                  {p.subpie ?? ''}
                </Texto>
              </View>
            </Tramo>
          );
        })}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  eje: { position: 'absolute', top: ALTO_DE_BARRA / 2 - 4, height: 8 },
  manga: { position: 'absolute', left: 0, right: 0, height: 16 },
  brillo: { position: 'absolute', top: 0, bottom: 0, width: 3 },
  brilloAncho: { position: 'absolute', top: 0, bottom: 0, width: 4 },
  guia: { position: 'absolute', top: 6, bottom: 0, width: 6 },
  cable: { position: 'absolute', top: 0, height: HUECO, width: 4 },
  placa: { height: 41, borderRadius: 5, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  cantoDeArriba: { position: 'absolute', top: 0, left: 0, right: 0, height: 2 },
  cantoDeAbajo: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 3 },
  pasador: { position: 'absolute', top: 15, width: 60, height: 11, borderRadius: 4, borderWidth: 1 },
  pomo: { position: 'absolute', top: 7, width: 20, height: 27, borderRadius: 7 },
  ejeDeVolumen: { position: 'absolute', left: 0, right: 0, top: ALTO_DE_TRAMO / 2 - 5, height: 10 },
  discoDeVolumen: { borderRadius: 6, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  aro: { width: 32, height: 32, borderRadius: 16, borderWidth: 6 },
  huecoDePuntos: { height: 170, borderRadius: 6, borderWidth: 2, borderStyle: 'dashed' },
});
