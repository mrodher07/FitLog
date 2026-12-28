/** La portada: la semana entera en una barra, y lo que toca hoy. */

import { useMemo, useState } from 'react';
import { ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { entrenosSinCopia, tocaRecordarCopia } from '@comun/motor/copias';
import { estaEnCurso } from '@comun/motor/entreno';
import { formatoFecha, inicialDelDia, lunesDe, sumarDias } from '@comun/motor/fechas';
import { Icono } from '@/diseno/iconos';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { estado, useFoto } from '@/estado/usar';
import { DISCOS } from '@/motor/discos';
import { cifra, contar, kilos, volumen } from '@/motor/numeros';
import { loQueToca } from '@/motor/plan';
import { semanaDe, subidasDe, type Subida } from '@/motor/semana';
import { useVersionActual } from '@/estado/version';
import { abrirDescarga } from '@/sistema/actualizaciones';
import { avisoDeCopia, comparado, enFrase, rangoDeSemana, resumenParaCompartir, textoDeSubida } from '@/motor/textos';
import { navegacion } from '@/navegacion/pila';
import { useHuecoDeAvisos } from '@/piezas/avisos';
import { Boton, BotonDeIcono, Toque } from '@/piezas/controles';
import { BarraDeVolumen, DiscoDeFrente, type PlacaDeBarra } from '@/piezas/hierro';
import { Datos } from '@/piezas/pedir';
import { useHoy } from '@/piezas/tiempo';
import { abrirAjustes } from '../ajustes/Ajustes';
import { guardarCopia } from '../ajustes/copias';
import { abrirFicha } from '../ejercicios/Ficha';
import { abrirEntreno } from '../entreno/Entreno';
import { verEntrenoHecho } from '../historial/VerEntreno';
import { Titulo, useAbajo } from '../Pantalla';
import { empezarDia } from '../rutinas/Rutina';

const SUBIDAS_A_LA_VISTA = 4;
/** El botón de empezar, con su aire. */
const ALTO_DE_LLAMADA = 78;

export function Semana() {
  const c = useColores();
  const { width } = useWindowDimensions();
  const abajo = useAbajo();
  const { hechos, catalogo, porId, datos, enCurso, traidos, falloAlGuardar } = useFoto();
  const version = useVersionActual();
  useHuecoDeAvisos(enCurso ? abajo : abajo + ALTO_DE_LLAMADA);
  const [atras, setAtras] = useState(0);
  const [todas, setTodas] = useState(false);
  const deHoy = useHoy();
  const lunes = sumarDias(lunesDe(deHoy), -7 * atras);

  const semana = useMemo(() => semanaDe(hechos, catalogo, porId, lunes), [hechos, catalogo, porId, lunes]);
  /* La semana en curso se compara con la pasada **a estas alturas**, hora incluida. Con la pasada
     entera, de lunes a jueves saldría siempre «menos», que además de desanimar no es verdad. */
  const anterior = useMemo(() => {
    const hasta = lunes === lunesDe(deHoy) ? new Date(Date.now() - 7 * 86_400_000).toISOString() : null;
    return semanaDe(hasta ? hechos.filter((e) => e.comienzo <= hasta) : hechos, catalogo, porId, sumarDias(lunes, -7));
  }, [hechos, catalogo, porId, lunes, deHoy]);
  const subidas = useMemo(() => subidasDe(semana, hechos), [semana, hechos]);
  const plan = useMemo(() => loQueToca(datos.rutinas, hechos), [datos.rutinas, hechos]);

  const { ajustes } = datos;
  const sinCopia = entrenosSinCopia(datos.entrenos.filter((e) => !estaEnCurso(e)), ajustes.ultimaCopia);
  const estaSemana = atras === 0;
  const yaHoy = semana.dias.some((d) => d.fecha === deHoy && d.entrenos.length > 0);
  const primerLunes = hechos.length > 0 ? lunesDe(hechos[hechos.length - 1].fecha) : lunes;
  const nombreDe = (id: string) => porId.get(id)?.nombre ?? 'Ejercicio';

  const colores = DISCOS.slice(0, 5);
  let n = 0;
  const placas: PlacaDeBarra[] = semana.dias.map((d) => {
    const conHierro = d.entrenos.length > 0 && !d.soloCardio;
    const disco = colores[[1, 0, 3, 2, 4][n % 5]];
    if (conHierro) n += 1;
    const toca = estaSemana && d.fecha === deHoy && !yaHoy && (plan !== null || enCurso !== null);
    return {
      clave: d.fecha,
      volumen: d.volumen,
      color: d.soloCardio ? '#F0BF2A' : disco.color,
      tinta: disco.tinta,
      forma: conHierro ? 'disco' : d.soloCardio ? 'aro' : toca ? 'hueco' : 'nada',
      pie: inicialDelDia(d.fecha),
      subpie: toca ? 'hoy' : d.rotulo,
      resaltado: d.entrenos.length > 0 || (estaSemana && d.fecha === deHoy),
      dice: `${formatoFecha(d.fecha)}: ${d.entrenos.length === 0 ? 'nada' : `${d.rotulo}, ${cifra(d.volumen)} kilos`}`,
      alTocar: d.entrenos.length > 0 ? () => verEntrenoHecho(d.entrenos[0].id) : undefined,
    };
  });

  const v = volumen(semana.volumen);
  const conAntes = anterior.entrenos.length > 0;
  const numeros = [
    {
      numero: v.numero,
      nombre: `${v.unidad} movidos`,
      nota: conAntes ? comparado(semana.volumen, anterior.volumen) : ' ',
      bueno: conAntes && semana.volumen > anterior.volumen,
    },
    {
      numero: cifra(semana.series),
      nombre: semana.series === 1 ? 'serie' : 'series',
      nota: conAntes ? comparado(semana.series, anterior.series) : ' ',
      bueno: conAntes && semana.series > anterior.series,
    },
    semana.cardio.hayAlgo || anterior.cardio.hayAlgo
      ? {
          numero: cifra(semana.cardio.minutos),
          nombre: 'min de cardio',
          nota: conAntes ? comparado(semana.cardio.minutos, anterior.cardio.minutos) : ' ',
          bueno: conAntes && semana.cardio.minutos > anterior.cardio.minutos,
        }
      : {
          numero: cifra(semana.entrenos.length),
          nombre: semana.entrenos.length === 1 ? 'entreno' : 'entrenos',
          nota: conAntes ? comparado(semana.entrenos.length, anterior.entrenos.length) : ' ',
          bueno: conAntes && semana.entrenos.length > anterior.entrenos.length,
        },
  ];
  const compara = !conAntes ? null : estaSemana ? 'que la semana pasada a estas alturas' : 'que la semana anterior';

  return (
    <View style={{ flex: 1 }}>
      <Titulo
        encima={estaSemana && ajustes.nombre ? `Hola, ${ajustes.nombre}` : undefined}
        titulo={estaSemana ? 'Esta semana' : atras === 1 ? 'La semana pasada' : `Hace ${atras} semanas`}
        nota={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: hechos.length > 0 ? -5 : 0 }}>
            {hechos.length > 0 ? (
              <Toque dice="Semana anterior" hitSlop={{ top: 8, bottom: 14, left: 14, right: 10 }} disabled={lunes <= primerLunes} onPress={() => setAtras(atras + 1)}>
                <Icono nombre="volver" color={c.suave} lado={20} grosor={2.4} />
              </Toque>
            ) : null}
            <Texto papel="nota" color="suave" numberOfLines={1} style={{ fontSize: 15, flexShrink: 1 }}>{rangoDeSemana(lunes)}</Texto>
            {estaSemana ? null : (
              <Toque dice="Semana siguiente" hitSlop={{ top: 8, bottom: 14, left: 10, right: 14 }} onPress={() => setAtras(atras - 1)}>
                <Icono nombre="adelante" color={c.suave} lado={20} grosor={2.4} />
              </Toque>
            )}
          </View>
        }
        acciones={
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {semana.entrenos.length > 0 ? (
              <BotonDeIcono
                icono="compartir"
                dice="Compartir la semana"
                fondo
                onPress={() => void Share.share({ message: resumenParaCompartir(semana, subidas, nombreDe) }).catch(() => {})}
              />
            ) : null}
            <BotonDeIcono icono="ajustes" dice="Ajustes" fondo onPress={abrirAjustes} />
          </View>
        }
      />
      <ScrollView contentContainerStyle={{ paddingBottom: abajo + (enCurso ? 24 : 104), gap: 20 }}>
        {falloAlGuardar ? (
          <Nota tono="peligro" texto="El móvil no me deja guardar, seguramente por falta de espacio. Libera algo antes de seguir apuntando." />
        ) : null}
        {traidos !== null ? (
          <Nota
            texto={traidos > 0
              ? `He traído ${contar(traidos, 'entreno', 'entrenos')} de la aplicación anterior, con tus rutinas y tus ajustes.`
              : 'He traído tus ajustes de la aplicación anterior.'}
            boton="Vale"
            alTocar={() => estado.olvidarTraidos()}
          />
        ) : null}
        {estaSemana && tocaRecordarCopia(sinCopia, ajustes.ultimaCopia) ? (
          <Nota texto={avisoDeCopia(sinCopia, ajustes.ultimaCopia)} boton="Guardar una copia" alTocar={() => void guardarCopia()} />
        ) : null}

        {version.estado === 'instalar' ? (
          <Nota
            texto="Hay una versión nueva que hay que instalar a mano. Pasa pocas veces, y tus datos se quedan."
            boton="Descargar"
            alTocar={() => void abrirDescarga()}
          />
        ) : null}

        <View style={{ paddingTop: 6 }}>
          <BarraDeVolumen placas={placas} ancho={width} />
        </View>

        {hechos.length === 0 ? (
          <View style={{ paddingHorizontal: 20, gap: 8 }}>
            <Texto papel="titulo">Aquí irá tu semana</Texto>
            <Texto color="suave">
              Cada día que entrenes pone un disco en la barra, más grande cuanto más muevas. Empieza un entreno y apunta la primera serie.
            </Texto>
          </View>
        ) : (
          <View style={{ paddingHorizontal: 20, gap: 8 }}>
            <Datos datos={numeros} />
            {compara ? <Texto papel="nota" color="suave">{compara}</Texto> : null}
          </View>
        )}

        {subidas.length > 0 ? (
          <View style={{ paddingHorizontal: 20 }}>
            <Texto papel="apartado">Lo que has subido</Texto>
            {(todas ? subidas : subidas.slice(0, SUBIDAS_A_LA_VISTA)).map((s, i) => (
              <Toque
                key={s.ejercicioId}
                onPress={() => abrirFicha(s.ejercicioId)}
                style={[estilos.subida, { borderColor: c.linea, borderTopWidth: i > 0 ? 1 : 0 }]}
              >
                <FichaDeSubida s={s} />
                <Texto style={{ flex: 1 }} numberOfLines={2}>{nombreDe(s.ejercicioId)}</Texto>
                <Texto papel="dato">{s.ahora.peso ? `${kilos(s.ahora.peso)} × ${s.ahora.reps}` : `${s.ahora.reps} rep`}</Texto>
              </Toque>
            ))}
            {subidas.length > SUBIDAS_A_LA_VISTA && !todas ? (
              <Boton texto={`Ver las ${subidas.length}`} tono="suelto" onPress={() => setTodas(true)} />
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      {enCurso ? null : (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: abajo }}>
          <Desvanecido />
          <Boton
            style={{ marginHorizontal: 20, marginBottom: 14 }}
            texto={plan ? `Empezar ${enFrase(plan.dia.nombre)}` : 'Empezar a entrenar'}
            tono="principal"
            grande
            onPress={() => {
              if (plan) empezarDia(plan.rutina, plan.dia);
              else if (datos.rutinas.length > 0) navegacion.irA('entrenar');
              else {
                estado.empezar();
                abrirEntreno();
              }
            }}
          />
        </View>
      )}
    </View>
  );
}

/** Para que la lista se pierda por debajo del botón en vez de cortarse de golpe. */
function Desvanecido() {
  const { fondo } = useColores();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" style={{ position: 'absolute', top: -26 }}>
        <Defs>
          <LinearGradient id="bajada" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={fondo} stopOpacity={0} />
            <Stop offset="0.32" stopColor={fondo} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#bajada)" />
      </Svg>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 20, bottom: 0, backgroundColor: fondo }} />
    </View>
  );
}

/** Lo que ha subido, con el disco que se ha puesto de más. */
function FichaDeSubida({ s }: { s: Subida }) {
  const c = useColores();
  if (s.kilos > 0) {
    const disco = [...DISCOS].reverse().find((d) => s.kilos <= d.kg) ?? DISCOS[0];
    return <DiscoDeFrente color={disco.color} tinta={disco.tinta} texto={`+${kilos(s.kilos)}`} lado={44} />;
  }
  return (
    <View style={[estilos.reps, { borderColor: c.suave }]}>
      <Texto papel="notaFuerte" centrado maxFontSizeMultiplier={1} style={{ fontSize: 13, lineHeight: 14 }}>
        {textoDeSubida(s).replace(' ', '\n')}
      </Texto>
    </View>
  );
}

function Nota({ texto, boton, alTocar, tono }: { texto: string; boton?: string; alTocar?: () => void; tono?: 'peligro' }) {
  const c = useColores();
  return (
    <View accessibilityRole="alert" style={[estilos.nota, { backgroundColor: tono ? c.peligroFondo : c.panel }]}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Icono nombre={tono ? 'cerrar' : 'guardar'} color={tono ? c.peligro : c.aviso} lado={22} />
        <Texto papel="nota" style={{ flex: 1, fontSize: 15, lineHeight: 21 }}>{texto}</Texto>
      </View>
      {boton ? <Boton texto={boton} onPress={alTocar} style={{ minHeight: 44 }} /> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  subida: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 8 },
  reps: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  nota: { marginHorizontal: 20, borderRadius: 16, padding: 16, gap: 14 },
});
