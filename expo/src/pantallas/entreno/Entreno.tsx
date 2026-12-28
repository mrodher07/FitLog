/** El entreno en marcha: un ejercicio cada vez, con el peso dibujado. */

import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { segundosEntre } from '@comun/motor/fechas';
import type { EjercicioDelEntreno, Entreno } from '@comun/motor/entreno';
import { Icono } from '@/diseno/iconos';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { estado, useFoto } from '@/estado/usar';
import { anadirSerie, marcarHecha, rotuloDeSerie, serieEnFrase, seriePendiente, siguienteLinea, tocaDescansar, type Propuesta } from '@/motor/sesion';
import { nombreCorto, serieCorta, textoDeSerie } from '@/motor/textos';
import { Fondo } from '@/navegacion/Capas';
import { navegacion } from '@/navegacion/pila';
import { useHuecoDeAvisos } from '@/piezas/avisos';
import { Boton, BotonDeIcono, Toque } from '@/piezas/controles';
import { useAlto } from '@/piezas/medir';
import { cuentaAtras, useAhora } from '@/piezas/tiempo';
import { hecho, toque } from '@/sistema/vibrar';
import { verTecnica } from '../ejercicios/Tecnica';
import { Aparatos } from './Aparatos';
import { Descanso } from './Descanso';
import { anadirAlEntreno, verEjercicioDelEntreno, verEntreno, verLista, verSerie } from './hojas';
import { terminar } from './Terminar';
import { useLineaActual, valoresDe, type LineaActual } from './usarEntreno';

export const abrirEntreno = () => navegacion.abrirPagina('entreno', <PantallaEntreno />);

/** Cuanto más largo el nombre, más pequeña la letra: siempre entero y como mucho en dos líneas. */
const letraDeTitulo = (nombre: string, baja: boolean) =>
  (nombre.length <= 26 ? 30 : nombre.length <= 38 ? 26 : 22) - (baja ? 4 : 0);

const ALTO_DE_CASILLA = 60;
const HUECO_DE_CASILLAS = 8;
const HUECO_DEL_CENTRO = 16;

function PantallaEntreno() {
  const { enCurso, sesion, datos } = useFoto();
  const margen = useSafeAreaInsets();
  /** El descanso que se ha preferido ver pequeño. Con el siguiente se vuelve a empezar en grande. */
  const [pequeno, setPequeno] = useState(0);
  if (!enCurso) return null;
  const { descanso } = sesion;
  const enGrande = descanso !== null && datos.ajustes.descansoEnGrande && pequeno !== descanso.comienzo;
  return (
    <View style={{ flex: 1 }}>
      <Fondo oculto={enGrande} aria-hidden={enGrande} style={{ paddingTop: margen.top }}>
        <Cabecera entreno={enCurso} />
        {enCurso.ejercicios.length === 0 ? <Vacio /> : <Cuerpo enLinea={descanso !== null && !enGrande} alAgrandar={() => setPequeno(0)} />}
      </Fondo>
      {enGrande ? <Descanso alMinimizar={() => setPequeno(descanso.comienzo)} /> : null}
    </View>
  );
}

function Cabecera({ entreno }: { entreno: Entreno }) {
  useAhora(15_000);
  const minutos = Math.floor(segundosEntre(entreno.comienzo, null) / 60);
  return (
    <View style={estilos.cabecera}>
      <BotonDeIcono icono="abajo" dice="Dejar el entreno en marcha y ver lo demás" onPress={() => navegacion.cerrarPagina()} />
      <Toque dice={`${entreno.nombre}. Cambiar nombre, sitio o notas`} onPress={verEntreno} style={{ flex: 1, minHeight: 48, justifyContent: 'center' }}>
        <Texto papel="fuerte" numberOfLines={1} style={{ fontSize: 17 }}>{nombreCorto(entreno)}</Texto>
        <Texto papel="nota" color="suave" numberOfLines={1}>
          {minutos} min{entreno.lugar ? ` · ${entreno.lugar}` : ''}
        </Texto>
      </Toque>
      <Boton texto="Terminar" onPress={() => terminar()} style={{ minHeight: 44, borderRadius: 10, paddingHorizontal: 16 }} />
    </View>
  );
}

function Vacio() {
  const margen = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, padding: 20, paddingBottom: margen.bottom + 20, justifyContent: 'space-between' }}>
      <View style={{ flex: 1, justifyContent: 'center', gap: 8 }}>
        <Texto papel="pagina">¿Por dónde empiezas?</Texto>
        <Texto color="suave">Elige uno o varios ejercicios. Puedes añadir más en cualquier momento.</Texto>
      </View>
      <Boton texto="Elegir ejercicios" tono="principal" grande onPress={() => anadirAlEntreno()} />
    </View>
  );
}

/** Un tramo por ejercicio, relleno según lo que lleva hecho. */
function Tira({ entreno, actual }: { entreno: Entreno; actual: EjercicioDelEntreno }) {
  const c = useColores();
  const i = entreno.ejercicios.indexOf(actual);
  return (
    <Toque dice={`Ejercicio ${i + 1} de ${entreno.ejercicios.length}. Ver todos`} onPress={verLista} style={estilos.tira}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        {entreno.ejercicios.map((l) => {
          const parte = l.series.filter((s) => s.hecha).length / Math.max(1, l.series.length);
          const este = l.id === actual.id;
          return (
            <View key={l.id} style={{ flex: 1, height: este ? 10 : 6, borderRadius: 5, backgroundColor: este ? c.lineaFuerte : c.panelAlto, overflow: 'hidden' }}>
              <View style={{ width: `${parte * 100}%`, height: '100%', backgroundColor: c.acento }} />
            </View>
          );
        })}
      </View>
      <Texto papel="notaFuerte" color="suave" maxFontSizeMultiplier={1.1}>{i + 1} de {entreno.ejercicios.length}</Texto>
      <Icono nombre="abajo" color={c.suave} lado={16} grosor={2.6} />
    </Toque>
  );
}

/** Lo que se apunta es lo que se ve, menos los ceros, que no son un dato. */
function paraApuntar({ valores }: LineaActual): Propuesta {
  return Object.fromEntries(Object.entries(valores).filter(([, v]) => v)) as Propuesta;
}

/** `enLinea`: se está descansando, pero en una tira debajo de las series y no a pantalla completa. */
function Cuerpo({ enLinea, alAgrandar }: { enLinea: boolean; alAgrandar: () => void }) {
  const foto = useFoto();
  const { width, height } = useWindowDimensions();
  const margen = useSafeAreaInsets();
  const [elegida, setElegida] = useState<{ linea: string; serie: number } | null>(null);
  const [alto, medir] = useAlto();
  const [pie, medirPie] = useAlto();
  useHuecoDeAvisos(pie);
  const actual = useLineaActual(elegida);
  if (!actual) return null;
  const { entreno, linea, indice, ejercicio, modo } = actual;
  const serie = linea.series[indice];
  const pendiente = seriePendiente(linea);
  const siguiente = siguienteLinea(entreno, linea.id);

  const marcar = () => {
    hecho();
    const valores = paraApuntar(actual);
    actual.cambiar((l) => marcarHecha(l, indice, valores));
    setElegida(null);
    const toca = modo !== 'cardio' && tocaDescansar(entreno, linea, indice);
    const comienzo = Date.now();
    /* Si no toca se quita el que hubiera: la serie a la que esperaba ya está hecha. */
    estado.descansar(toca ? { entrenoId: entreno.id, lineaId: linea.id, serie: indice, comienzo, fin: comienzo + linea.descanso * 1000 } : null);
  };
  const seguir = (id: string) => {
    setElegida(null);
    estado.irA(id);
  };

  let boton: { texto: string; alTocar: () => void };
  if (!serie.hecha) {
    const cual = modo === 'cardio' ? 'Hecho'
      : serie.tipo === 'calentamiento' ? 'Calentamiento hecho'
      : `${serieEnFrase(linea, indice).replace(/^la s/, 'S')} hecha`;
    boton = { texto: cual, alTocar: marcar };
  } else if (pendiente !== null) {
    boton = { texto: `Seguir con ${serieEnFrase(linea, pendiente)}`, alTocar: () => setElegida(null) };
  } else if (siguiente) {
    boton = { texto: `Siguiente: ${foto.porId.get(siguiente.ejercicioId)?.nombre ?? 'el que queda'}`, alTocar: () => seguir(siguiente.id) };
  } else {
    boton = { texto: 'Terminar entreno', alTocar: () => terminar() };
  }

  const letra = letraDeTitulo(ejercicio.nombre, height - margen.top - margen.bottom < 700);
  const filas = Math.ceil((linea.series.length + 1) / 4);
  const altoDeCasillas = filas * ALTO_DE_CASILLA + (filas - 1) * HUECO_DE_CASILLAS;

  return (
    <>
      <Tira entreno={entreno} actual={linea} />
      <View style={estilos.titulo}>
        <View style={{ flex: 1, gap: 2 }}>
          <Texto papel="titulo" numberOfLines={2} accessibilityRole="header" style={{ fontSize: letra, lineHeight: letra * 1.12 }}>
            {ejercicio.nombre}
          </Texto>
          <DeAntes actual={actual} />
        </View>
        <BotonDeIcono icono="puntos" dice="Descanso, peso de la barra y notas" lado={44} onPress={() => verEjercicioDelEntreno(linea.id)} />
        <Toque dice="Cómo se hace" onPress={() => verTecnica(ejercicio)} style={[estilos.duda, { borderColor: foto.datos.ajustes.tema === 'claro' ? '#8D968A' : '#7F8995' }]}>
          <Texto papel="fuerte" maxFontSizeMultiplier={1} style={{ fontSize: 20, lineHeight: 26 }}>?</Texto>
        </Toque>
      </View>

      <ScrollView style={{ flex: 1 }} onLayout={medir} contentContainerStyle={estilos.centro} showsVerticalScrollIndicator={false}>
        {alto > 0 ? <Aparatos key={linea.id} actual={actual} ancho={width} alto={alto - altoDeCasillas - HUECO_DEL_CENTRO} /> : null}
        <Casillas actual={actual} alElegir={(i) => setElegida({ linea: linea.id, serie: i })} />
      </ScrollView>

      <View onLayout={medirPie} style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: margen.bottom + 16, gap: 10 }}>
        {enLinea ? <DescansoEnLinea alAbrir={alAgrandar} /> : null}
        <Boton texto={boton.texto} tono={enLinea ? 'normal' : 'principal'} grande onPress={boton.alTocar} />
      </View>
    </>
  );
}

function DeAntes({ actual }: { actual: LineaActual }) {
  const { ultima, linea, indice, ejercicio } = actual;
  if (linea.notas) return <Texto papel="nota" color="suave" numberOfLines={2} style={{ fontSize: 15 }}>{linea.notas}</Texto>;
  if (!ultima) return <Texto papel="nota" color="suave" style={{ fontSize: 15 }}>Es la primera vez que lo haces</Texto>;
  /* La misma serie de la última vez: la tercera se compara con la tercera. */
  const n = linea.series.slice(0, indice).filter((s) => s.tipo !== 'calentamiento').length;
  const antes = ultima.series[Math.min(n, ultima.series.length - 1)];
  return (
    <Texto papel="nota" color="suave" numberOfLines={1} style={{ fontSize: 15 }}>
      La última vez, {textoDeSerie(antes, ejercicio.medida)}
    </Texto>
  );
}

function Casillas({ actual, alElegir }: { actual: LineaActual; alElegir: (serie: number) => void }) {
  const c = useColores();
  const foto = useFoto();
  const { linea, indice, ejercicio, entreno, ultima, cambiar } = actual;
  return (
    <View style={estilos.casillas}>
      {linea.series.map((s, i) => {
        const esta = i === indice;
        const { valores } = valoresDe(foto, entreno, linea, i, ultima);
        const tinta = s.hecha ? 'tintaAcento' : esta ? 'texto' : 'suave';
        return (
          <View key={i} style={estilos.hueco}>
            <Toque
              dice={`${rotuloDeSerie(linea, i)}, ${textoDeSerie(s.hecha ? s : valores, ejercicio.medida)}${s.hecha ? ', hecha' : ''}`}
              accessibilityState={{ selected: esta }}
              accessibilityHint={esta ? 'Tocar para cambiar el tipo o borrarla' : undefined}
              onLongPress={() => verSerie(linea.id, i)}
              onPress={() => {
                toque();
                if (esta) verSerie(linea.id, i);
                else alElegir(i);
              }}
              style={[
                estilos.casilla,
                { backgroundColor: s.hecha ? c.acento : c.panel, borderColor: esta ? c.texto : s.hecha ? c.acento : c.linea },
              ]}
            >
              <Texto papel="notaFuerte" color={tinta} numberOfLines={1} maxFontSizeMultiplier={1} style={{ fontSize: 13, lineHeight: 17 }}>
                {rotuloDeSerie(linea, i)}{s.rpe ? ` · ${s.rpe}` : ''}
              </Texto>
              <Texto papel="datoCorto" color={tinta} numberOfLines={1} maxFontSizeMultiplier={1} style={{ fontSize: 20 }}>
                {serieCorta(s.hecha ? s : valores, ejercicio.medida)}
              </Texto>
            </Toque>
          </View>
        );
      })}
      <View style={estilos.hueco}>
        <Toque
          dice="Añadir una serie"
          onPress={() => {
            toque();
            cambiar(anadirSerie);
          }}
          style={[estilos.casilla, { borderColor: c.linea, borderStyle: 'dashed' }]}
        >
          <Icono nombre="mas" color={c.suave} grosor={2.6} />
        </Toque>
      </View>
    </View>
  );
}

/** El descanso cuando se ha preferido seguir viendo el entreno. */
function DescansoEnLinea({ alAbrir }: { alAbrir: () => void }) {
  const c = useColores();
  const { descanso } = useFoto().sesion;
  const ahora = useAhora(250);
  if (!descanso) return null;
  const queda = Math.ceil((descanso.fin - ahora) / 1000);
  const parte = Math.min(1, Math.max(0, (ahora - descanso.comienzo) / Math.max(1, descanso.fin - descanso.comienzo)));
  return (
    <View style={[estilos.enLinea, { backgroundColor: c.panelAlto }]}>
      <View style={[StyleSheet.absoluteFill, { right: undefined, width: `${parte * 100}%`, backgroundColor: c.acentoApagado }]} />
      <Toque dice={queda > 0 ? `Descanso, quedan ${queda} segundos. Ver en grande` : 'Descanso terminado'} onPress={alAbrir} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: '100%', paddingLeft: 18 }}>
        <Texto papel="fuerte" maxFontSizeMultiplier={1.1}>Descanso</Texto>
        <Texto papel="cifra" style={{ fontSize: 32 }}>{queda > 0 ? cuentaAtras(queda) : '¡Ya!'}</Texto>
      </Toque>
      <Toque onPress={() => estado.descansar(null)} style={[estilos.saltar, { backgroundColor: c.fondo }]}>
        <Texto papel="fuerte" maxFontSizeMultiplier={1.1}>{queda > 0 ? 'Saltar' : 'Vale'}</Texto>
      </Toque>
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 56, paddingLeft: 6, paddingRight: 20 },
  tira: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, paddingHorizontal: 20 },
  titulo: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 12, minHeight: 74 },
  duda: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  centro: { flexGrow: 1, justifyContent: 'space-between', gap: HUECO_DEL_CENTRO },
  casillas: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, rowGap: HUECO_DE_CASILLAS },
  hueco: { width: '25%', paddingHorizontal: 4 },
  casilla: { height: ALTO_DE_CASILLA, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  enLinea: { height: 60, borderRadius: 14, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', paddingRight: 7 },
  saltar: { height: 46, borderRadius: 10, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
});
