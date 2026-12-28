/** Pinta las páginas y las hojas que hay abiertas, y las hace entrar y salir. */

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  Easing,
  Keyboard,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { useHuecoDeAvisos } from '@/piezas/avisos';
import { BotonDeIcono } from '@/piezas/controles';
import { useAlto } from '@/piezas/medir';
import { useValor } from '@/piezas/movimiento';
import { navegacion, type Capa } from './pila';

export const useSitio = () => useSyncExternalStore(navegacion.suscribir, navegacion.leer, navegacion.leer);

/** Hay quien tiene las animaciones quitadas en el móvil porque le marean. Entonces, ninguna. */
let sinMovimiento = false;
void AccessibilityInfo.isReduceMotionEnabled().then((v) => (sinMovimiento = v));
AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => (sinMovimiento = v));
export const duracion = (ms: number) => (sinMovimiento ? 0 : ms);

/** Cuánto tapa el teclado por abajo. */
export function useTeclado(): number {
  const [alto, setAlto] = useState(0);
  useEffect(() => {
    const abre = Keyboard.addListener('keyboardDidShow', (e) => setAlto(e.endCoordinates.height));
    const cierra = Keyboard.addListener('keyboardDidHide', () => setAlto(0));
    return () => {
      abre.remove();
      cierra.remove();
    };
  }, []);
  return alto;
}

/** De 0 (fuera) a 1 (puesta), y avisa cuando ha terminado de salir. */
function useEntrada(capa: Capa, entra: number, sale: number) {
  const valor = useValor(0);
  useEffect(() => {
    Animated.timing(valor, {
      toValue: capa.saliendo ? 0 : 1,
      duration: duracion(capa.saliendo ? sale : entra),
      easing: capa.saliendo ? Easing.in(Easing.quad) : Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && capa.saliendo) navegacion.quitar(capa.clave);
    });
  }, [valor, capa.saliendo, capa.clave, entra, sale]);
  return valor;
}

function MarcoDePagina({ capa, tapada }: { capa: Capa; tapada: boolean }) {
  const c = useColores();
  const valor = useEntrada(capa, 220, 150);
  return (
    <Animated.View
      aria-hidden={tapada}
      pointerEvents={capa.saliendo ? 'none' : 'auto'}
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: c.fondo,
          opacity: valor,
          transform: [{ translateY: valor.interpolate({ inputRange: [0, 1], outputRange: [36, 0] }) }],
        },
      ]}
    >
      {capa.elemento}
    </Animated.View>
  );
}

function MarcoDeHoja({ capa, tapada }: { capa: Capa; tapada: boolean }) {
  const c = useColores();
  const { height } = useWindowDimensions();
  const valor = useEntrada(capa, 260, 180);
  const arrastre = useValor(0);
  const teclado = useTeclado();
  const margen = useSafeAreaInsets();

  /* Se puede bajar tirando del asa, que es lo que la mano intenta hacer sola. */
  const gestos = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && g.dy > Math.abs(g.dx),
      onPanResponderMove: (_, g) => arrastre.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 90 || g.vy > 0.9) navegacion.cerrarHoja(capa.clave);
        else Animated.spring(arrastre, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
      },
    }),
  ).current;

  const baja = Animated.add(valor.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }), arrastre);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={capa.saliendo ? 'none' : 'auto'} aria-hidden={tapada}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.velo, opacity: valor }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
          style={StyleSheet.absoluteFill}
          onPress={() => navegacion.cerrarHoja(capa.clave)}
        />
      </Animated.View>
      <Animated.View
        style={[
          estilos.hoja,
          {
            backgroundColor: c.panel,
            maxHeight: height - margen.top - 24 - teclado,
            marginBottom: teclado,
            paddingBottom: teclado > 0 ? 12 : margen.bottom + 12,
            transform: [{ translateY: baja }],
          },
        ]}
      >
        <View {...gestos.panHandlers} style={estilos.zonaDelAsa}>
          <View style={[estilos.asa, { backgroundColor: c.lineaFuerte }]} />
        </View>
        {capa.elemento}
      </Animated.View>
    </View>
  );
}

export function Capas({ children }: { children: ReactNode }) {
  const { pestana, paginas, hojas } = useSitio();
  useEffect(() => {
    const escucha = BackHandler.addEventListener('hardwareBackPress', () => navegacion.atras());
    return () => escucha.remove();
  }, []);
  /* Cambiar de sitio cierra el teclado. Android no lo hace por su cuenta mientras el campo siga
     debajo: al abrir un ejercicio desde la búsqueda, la ficha saldría con media pantalla tapada. */
  const abierto = [pestana, ...[...paginas, ...hojas].filter((x) => !x.saliendo).map((x) => x.clave)].join(' ');
  useEffect(() => Keyboard.dismiss(), [abierto]);

  /* Lo que queda detrás se deja de leer en voz alta: quien usa un lector de pantalla tiene que
     encontrarse sólo con lo que está delante, igual que quien mira. */
  const puestas = (capas: readonly Capa[]) => capas.some((x) => !x.saliendo);
  const hayHoja = puestas(hojas);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }} aria-hidden={hayHoja || puestas(paginas)}>{children}</View>
      {paginas.map((p, i) => <MarcoDePagina key={p.clave} capa={p} tapada={hayHoja || puestas(paginas.slice(i + 1))} />)}
      {hojas.map((h, i) => <MarcoDeHoja key={h.clave} capa={h} tapada={puestas(hojas.slice(i + 1))} />)}
    </View>
  );
}

/** Lo de dentro de una hoja: título, contenido que se puede desplazar y botones fijos abajo. */
export function Hoja({
  titulo,
  nota,
  accion,
  pie,
  children,
}: {
  titulo?: string;
  nota?: string;
  /** Un botón a la derecha del título. */
  accion?: ReactNode;
  pie?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <>
      {titulo ? (
        <View style={estilos.cabeza}>
          <View style={{ flex: 1, gap: 3 }}>
            <Texto papel="titulo" accessibilityRole="header" style={{ fontSize: 26, lineHeight: 30 }}>{titulo}</Texto>
            {nota ? <Texto papel="nota" color="suave">{nota}</Texto> : null}
          </View>
          {accion}
        </View>
      ) : null}
      {children ? (
        <ScrollView
          style={{ flexGrow: 0, flexShrink: 1 }}
          contentContainerStyle={estilos.cuerpo}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : null}
      {pie ? <View style={estilos.pie}>{pie}</View> : null}
    </>
  );
}

/** Una página: flecha de atrás, título y contenido. */
export function Pagina({
  titulo,
  acciones,
  pie,
  children,
}: {
  titulo?: string;
  acciones?: ReactNode;
  pie?: ReactNode;
  children: ReactNode;
}) {
  const margen = useSafeAreaInsets();
  const teclado = useTeclado();
  const [altoDelPie, medirPie] = useAlto();
  useHuecoDeAvisos(teclado + (pie ? altoDelPie : margen.bottom));
  return (
    <View style={{ flex: 1, paddingTop: margen.top, paddingBottom: teclado }}>
      <View style={estilos.barraDeArriba}>
        <BotonDeIcono icono="volver" dice="Volver" onPress={() => navegacion.cerrarPagina()} />
        <Texto papel="apartado" numberOfLines={1} style={{ flex: 1 }}>{titulo}</Texto>
        {acciones}
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: margen.bottom + 32 }}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {pie ? <View onLayout={medirPie} style={{ padding: 20, paddingTop: 12, paddingBottom: margen.bottom + 16 }}>{pie}</View> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  hoja: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    width: '100%',
    maxWidth: 640,
    marginHorizontal: 'auto',
  },
  zonaDelAsa: { alignItems: 'center', paddingTop: 10, paddingBottom: 14 },
  asa: { width: 40, height: 5, borderRadius: 3 },
  cabeza: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 20, paddingBottom: 12 },
  cuerpo: { paddingHorizontal: 20, paddingBottom: 8 },
  pie: { paddingHorizontal: 20, paddingTop: 12, gap: 10 },
  barraDeArriba: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 52, paddingLeft: 6, paddingRight: 12 },
});
