/**
 * El descanso, a pantalla completa.
 *
 * El móvil está en el suelo o en el banco y uno está de pie, a dos metros y respirando fuerte. Lo
 * único que hay que poder leer desde ahí es cuánto queda; y para lo demás ni siquiera hace falta
 * leer: el color sube desde abajo como el agua, y cuando llega arriba, a por la siguiente.
 */

import { useKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ultimaVezDe } from '@comun/motor/entreno';
import { duracionCorta } from '@comun/motor/fechas';
import { LETRA } from '@/diseno/letras';
import { useColores } from '@/diseno/tema';
import { Numero, Texto } from '@/diseno/texto';
import type { Descanso as DatosDelDescanso, Foto } from '@/estado/estado';
import { estado, useFoto } from '@/estado/usar';
import { desglose } from '@/motor/aparato';
import { contar } from '@/motor/numeros';
import { serieEnFrase } from '@/motor/sesion';
import { textoDeSerie } from '@/motor/textos';
import { BotonDeIcono, Toque } from '@/piezas/controles';
import { useValor } from '@/piezas/movimiento';
import { cuentaAtras, useAhora } from '@/piezas/tiempo';
import { ESFUERZOS, ponerEsfuerzo } from './hojas';
import { loSiguiente, valoresDe } from './usarEntreno';

/** Más o menos tiempo de descanso, sin dejarlo en el pasado. */
export function alargar(segundos: number) {
  const { descanso } = estado.leer().sesion;
  if (!descanso) return;
  const fin = Math.max(Date.now(), Math.max(descanso.fin, Date.now()) + segundos * 1000);
  estado.descansar({ ...descanso, comienzo: Math.min(descanso.comienzo, fin - 1000), fin });
}

/** Lo que viene, en dos líneas: «Luego, serie 3 de 4» y «82,5 kg × 8». */
export function siguienteEnTexto(foto: Foto, descanso: DatosDelDescanso) {
  const sig = loSiguiente(foto, descanso);
  if (!sig || !foto.enCurso) return null;
  const ultima = ultimaVezDe(foto.hechos, sig.linea.ejercicioId);
  const { valores, ejercicio, aparato, modo } = valoresDe(foto, foto.enCurso, sig.linea, sig.indice, ultima);
  const otro = sig.linea.id !== descanso.lineaId;
  const { tipo } = sig.linea.series[sig.indice];
  const cual = serieEnFrase(sig.linea, sig.indice);
  const enSerio = sig.linea.series.filter((s) => s.tipo !== 'calentamiento').length;
  const comoVa = { normal: '', calentamiento: '', fallo: ', al fallo', descendente: ', descendente' }[tipo];
  return {
    lineaId: sig.linea.id,
    titulo: otro ? ejercicio.nombre : tipo === 'calentamiento' ? cual : `${cual.replace(/^la /, '')} de ${enSerio}${comoVa}`,
    numeros: textoDeSerie(valores, ejercicio.medida),
    nota: modo === 'kilos' ? desglose(valores.peso, aparato) : '',
    aPor: otro ? 'A por el siguiente' : `A por ${cual}`,
  };
}

/** Las cifras en cajas iguales, para que la cuenta no baile al cambiar de número. */
function Cuenta({ texto, alto, color }: { texto: string; alto: number; color: string }) {
  if (!/\d/.test(texto)) return <Numero alto={alto} style={{ color }}>{texto}</Numero>;
  return (
    <View style={{ flexDirection: 'row' }}>
      {[...texto].map((t, i) => (
        <Numero key={i} alto={alto} style={{ color, width: alto * (t === ':' ? 0.26 : 0.5), textAlign: 'center' }}>
          {t}
        </Numero>
      ))}
    </View>
  );
}

const ALTO_DE_ESFUERZO = 82;
const ALTO_DE_BOTONES = 72;

export function Descanso({ alMinimizar }: { alMinimizar: () => void }) {
  /* Que la pantalla no se apague mientras se descansa: es justo cuando se mira de lejos. */
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const c = useColores();
  const foto = useFoto();
  const margen = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { descanso } = foto.sesion;
  const ahora = useAhora(250);
  const marea = useValor(0);

  const comienzo = descanso?.comienzo ?? 0;
  const fin = descanso?.fin ?? 0;
  const queda = Math.ceil((fin - ahora) / 1000);
  const terminado = queda <= 0;

  /* Segundo a segundo y no de un tirón: así se corrige sola al volver de otra aplicación. */
  useEffect(() => {
    const parte = (cuando: number) => Math.min(1, Math.max(0, (cuando - comienzo) / Math.max(1, fin - comienzo)));
    Animated.timing(marea, {
      toValue: queda <= 0 ? 1 : parte(Date.now() + 1000),
      duration: queda <= 0 ? 200 : 1000,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start();
  }, [marea, comienzo, fin, queda]);

  useEffect(() => {
    if (terminado) AccessibilityInfo.announceForAccessibility('Descanso terminado');
  }, [terminado]);

  const entreno = foto.enCurso;
  const linea = entreno?.ejercicios.find((l) => l.id === descanso?.lineaId);
  if (!descanso || !linea) return null;
  const serie = linea.series[descanso.serie];
  const ejercicio = foto.porId.get(linea.ejercicioId);
  const sigue = siguienteEnTexto(foto, descanso);

  const texto = terminado ? '¡Ya!' : cuentaAtras(queda);
  const cifras = [...texto].reduce((t, x) => t + (/[:¡!]/.test(x) ? 0.26 : 0.5), 0);
  const alto = Math.min(terminado ? 170 : 194, (width - 32) / cifras, height * 0.26);
  const conEsfuerzo = ejercicio?.grupo !== 'Cardio' && serie !== undefined;
  const cerrar = () => {
    /* Si lo que viene es otro ejercicio, se va a él: ya está dicho en grande que es lo siguiente. */
    if (sigue && sigue.lineaId !== linea.id) estado.irA(sigue.lineaId);
    estado.descansar(null);
  };
  const arriba = margen.top + 10;
  const abajo = margen.bottom + 20;

  /** Lo mismo se pinta dos veces: una sobre el fondo y otra, en tinta oscura, dentro del agua. */
  const contenido = (tinta: string, floja: string, cifra: string) => (
    <View style={{ width, height, paddingTop: arriba, paddingBottom: abajo + ALTO_DE_BOTONES + 18, paddingHorizontal: 20 }}>
      <Texto papel="pagina" maxFontSizeMultiplier={1} style={{ fontSize: 42, lineHeight: 48, color: tinta }}>
        {terminado ? 'Descanso hecho' : 'Descansa'}
      </Texto>
      <Texto maxFontSizeMultiplier={1} numberOfLines={1} style={{ fontSize: 18, lineHeight: 24, color: floja }}>
        {ejercicio?.nombre ?? ''}
      </Texto>
      <View style={{ height: conEsfuerzo ? ALTO_DE_ESFUERZO + 14 : 0 }} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Cuenta texto={texto} alto={alto} color={cifra} />
        <Texto maxFontSizeMultiplier={1} style={{ fontSize: 18, lineHeight: 24, height: 24, color: tinta }}>
          {terminado && queda < -4 ? `Hace ${duracionCorta(-queda)}` : ''}
        </Texto>
      </View>
      <View>
        <Texto maxFontSizeMultiplier={1} numberOfLines={1} style={{ fontSize: 18, lineHeight: 24, fontFamily: LETRA.fuerte, color: tinta }}>
          {sigue ? `Luego, ${sigue.titulo}` : 'Era la última'}
        </Texto>
        <Texto maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: LETRA.titulo, fontSize: 48, lineHeight: 54, color: tinta }}>
          {sigue ? sigue.numeros : contar(entreno!.ejercicios.length, 'ejercicio', 'ejercicios')}
        </Texto>
        {sigue?.nota ? (
          <Texto maxFontSizeMultiplier={1} numberOfLines={1} style={{ fontSize: 17, lineHeight: 23, color: floja }}>{sigue.nota}</Texto>
        ) : null}
      </View>
    </View>
  );

  const falta = Animated.multiply(Animated.subtract(1, marea), height);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: c.fondo, overflow: 'hidden' }]} accessibilityViewIsModal>
      {contenido(c.texto, c.suave, c.acentoTexto)}
      <Animated.View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: c.acento, transform: [{ translateY: falta }] }]}
      >
        <Animated.View style={{ transform: [{ translateY: Animated.multiply(falta, -1) }] }}>
          {contenido(c.tintaAcento, c.tintaAcento, c.tintaAcento)}
        </Animated.View>
      </Animated.View>

      <View style={{ position: 'absolute', right: 12, top: arriba }}>
        <View style={[estilos.redondo, { backgroundColor: c.panelAlto }]}>
          <BotonDeIcono icono="abajo" dice="Ver el entreno mientras descansas" lado={48} onPress={alMinimizar} />
        </View>
      </View>

      {conEsfuerzo ? (
        <View style={{ position: 'absolute', left: 20, right: 20, top: arriba + 48 + 24 + 14, height: ALTO_DE_ESFUERZO, borderRadius: 16, backgroundColor: c.panelAlto, padding: 10, gap: 6 }}>
          <Texto papel="nota" color="suave" maxFontSizeMultiplier={1} numberOfLines={1} style={{ paddingLeft: 4 }}>
            Esfuerzo de esa serie: 10 es que no salía otra
          </Texto>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {ESFUERZOS.map((n) => {
              const puesto = serie.rpe === n;
              return (
                <Toque
                  key={n}
                  dice={`Esfuerzo ${n}`}
                  accessibilityState={{ selected: puesto }}
                  onPress={() => ponerEsfuerzo(linea.id, descanso.serie, puesto ? undefined : n)}
                  hitSlop={{ top: 4, bottom: 8 }}
                  style={[estilos.esfuerzo, { backgroundColor: puesto ? c.texto : c.fondo }]}
                >
                  <Texto papel="datoCorto" maxFontSizeMultiplier={1} style={{ color: puesto ? c.fondo : c.texto }}>{n}</Texto>
                </Toque>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={{ position: 'absolute', left: 20, right: 20, bottom: abajo, flexDirection: 'row', gap: 10 }}>
        {terminado ? null : (
          <>
            <BotonDeDescanso texto="−15" dice="15 segundos menos" onPress={() => alargar(-15)} />
            <BotonDeDescanso texto="+15" dice="15 segundos más" onPress={() => alargar(15)} />
          </>
        )}
        <BotonDeDescanso ancho texto={terminado ? (sigue?.aPor ?? 'Seguir') : 'Empezar ya'} onPress={cerrar} />
      </View>
    </View>
  );
}

function BotonDeDescanso({ texto, dice, ancho, onPress }: { texto: string; dice?: string; ancho?: boolean; onPress: () => void }) {
  const c = useColores();
  return (
    <Toque
      dice={dice}
      onPress={onPress}
      style={[estilos.boton, { backgroundColor: c.oscuro ? '#2B3239' : c.texto }, ancho ? { flex: 1 } : { width: 78 }]}
    >
      <Texto papel="boton" maxFontSizeMultiplier={1} numberOfLines={1} style={{ color: '#F3F5F1', fontSize: 26 }}>{texto}</Texto>
    </Toque>
  );
}

const estilos = StyleSheet.create({
  redondo: { borderRadius: 24, overflow: 'hidden' },
  esfuerzo: { flex: 1, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  boton: { height: ALTO_DE_BOTONES, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
