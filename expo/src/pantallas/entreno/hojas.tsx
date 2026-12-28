/** Lo que asoma desde abajo durante un entreno. */

import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { lugaresUsados, serieCuenta, type EjercicioDelEntreno } from '@comun/motor/entreno';
import { formatoDuracion } from '@comun/motor/fechas';
import { Icono } from '@/diseno/iconos';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { estado, useFoto, useUltimaVez } from '@/estado/usar';
import { aparatoDe, CARGAS } from '@/motor/aparato';
import { BARRAS, PLACAS } from '@/motor/discos';
import { kilos } from '@/motor/numeros';
import {
  anadirEjercicios,
  cambiarLinea,
  cambiarSerie,
  moverLinea,
  quitarLinea,
  quitarSerie,
  rotuloDeSerie,
  TIPOS_DE_SERIE,
} from '@/motor/sesion';
import { textoDeSerie } from '@/motor/textos';
import { Hoja } from '@/navegacion/Capas';
import { navegacion } from '@/navegacion/pila';
import { Boton, BotonDeIcono, Campo, Ficha, guardarLoEscrito, Toque } from '@/piezas/controles';
import { confirmar, pedirNumero } from '@/piezas/pedir';
import { Opciones } from '../ejercicios/Crear';
import { elegirEjercicios } from '../ejercicios/Elegir';
import { cambiarMaterial, valoresDe } from './usarEntreno';

export const ESFUERZOS = [6, 7, 8, 9, 10] as const;
export const DESCANSOS = [60, 90, 120, 180, 240] as const;

/** El ejercicio puede haberse quitado mientras la hoja está abierta. */
function useLinea(lineaId: string): EjercicioDelEntreno | undefined {
  return useFoto().enCurso?.ejercicios.find((l) => l.id === lineaId);
}

const cambiarEnCurso = (cambio: Parameters<typeof estado.cambiarEntreno>[1]) => {
  const { enCurso } = estado.leer();
  if (enCurso) estado.cambiarEntreno(enCurso.id, cambio);
};

/** Pone o quita el esfuerzo de una serie. */
export const ponerEsfuerzo = (lineaId: string, serie: number, rpe: number | undefined) =>
  cambiarEnCurso((e) => cambiarLinea(e, lineaId, (l) => cambiarSerie(l, serie, { rpe })));

export function anadirAlEntreno(alAnadir?: () => void) {
  elegirEjercicios((elegidos) => {
    const antes = estado.leer().enCurso?.ejercicios.length ?? 0;
    cambiarEnCurso((e) => anadirEjercicios(e, elegidos, estado.leer().datos.ajustes.descansoPorDefecto));
    const primero = estado.leer().enCurso?.ejercicios[antes];
    if (primero) estado.irA(primero.id);
    alAnadir?.();
  });
}

// ─────────────────────── Una serie ───────────────────────

function HojaDeSerie({ lineaId, serie: indice }: { lineaId: string; serie: number }) {
  const c = useColores();
  const foto = useFoto();
  const linea = useLinea(lineaId);
  const ultima = useUltimaVez(linea?.ejercicioId);
  const serie = linea?.series[indice];
  if (!linea || !serie || !foto.enCurso) return null;
  const { ejercicio, valores } = valoresDe(foto, foto.enCurso, linea, indice, ultima);
  const cambiar = (cambio: Parameters<typeof cambiarSerie>[2]) =>
    cambiarEnCurso((e) => cambiarLinea(e, lineaId, (l) => cambiarSerie(l, indice, cambio)));
  const esCardio = ejercicio.grupo === 'Cardio';

  return (
    <Hoja
      titulo={rotuloDeSerie(linea, indice)}
      nota={textoDeSerie(serie.hecha ? serie : valores, ejercicio.medida)}
      pie={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {serie.hecha ? (
            <Boton
              texto="Quitar la marca"
              style={{ flex: 1 }}
              onPress={() => {
                cambiar({ hecha: false });
                navegacion.cerrarHoja();
              }}
            />
          ) : null}
          <Boton
            texto="Borrar serie"
            tono="peligro"
            style={{ flex: 1 }}
            disabled={linea.series.length <= 1}
            onPress={() => {
              cambiarEnCurso((e) => cambiarLinea(e, lineaId, (l) => quitarSerie(l, indice)));
              navegacion.cerrarHoja();
            }}
          />
        </View>
      }
    >
      <View style={{ gap: 20 }}>
        {esCardio ? null : (
          <View style={{ gap: 9 }}>
            <Texto papel="notaFuerte" color="suave">Esfuerzo</Texto>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {ESFUERZOS.map((n) => (
                <Ficha key={n} texto={`${n}`} puesta={serie.rpe === n} style={{ flex: 1, minHeight: 48, paddingHorizontal: 0 }} onPress={() => cambiar({ rpe: serie.rpe === n ? undefined : n })} />
              ))}
            </View>
            <Texto papel="nota" color="suave">10 es que no salía ni una más. 8, que te quedaban dos.</Texto>
          </View>
        )}
        <View>
          <Texto papel="notaFuerte" color="suave" style={{ paddingBottom: 4 }}>Qué tipo de serie es</Texto>
          {TIPOS_DE_SERIE.map((t) => {
            const puesto = serie.tipo === t.tipo;
            return (
              <Toque
                key={t.tipo}
                accessibilityRole="radio"
                accessibilityState={{ selected: puesto }}
                onPress={() => cambiar({ tipo: t.tipo })}
                style={[estilos.tipo, { borderColor: c.linea }]}
              >
                <View style={[estilos.redondel, { borderColor: puesto ? c.acentoTexto : c.lineaFuerte }]}>
                  {puesto ? <View style={[estilos.punto, { backgroundColor: c.acentoTexto }]} /> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Texto>{t.nombre}</Texto>
                  <Texto papel="nota" color="suave">{t.explica}</Texto>
                </View>
              </Toque>
            );
          })}
        </View>
      </View>
    </Hoja>
  );
}

export const verSerie = (lineaId: string, serie: number) =>
  navegacion.abrirHoja('serie', <HojaDeSerie lineaId={lineaId} serie={serie} />);

// ─────────────────────── Un ejercicio ───────────────────────

export function Descansos({ valor, alElegir }: { valor: number; alElegir: (segundos: number) => void }) {
  const deLista = (DESCANSOS as readonly number[]).includes(valor);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {DESCANSOS.map((s) => (
        <Ficha key={s} texto={formatoDuracion(s)} puesta={valor === s} onPress={() => alElegir(s)} />
      ))}
      <Ficha
        texto={deLista ? 'Otro' : formatoDuracion(valor)}
        puesta={!deLista}
        onPress={() => pedirNumero({ titulo: 'Descanso', unidad: 'segundos', valor, maximo: 1800, alGuardar: (n) => n && alElegir(Math.round(n)) })}
      />
    </View>
  );
}

function HojaDeEjercicio({ lineaId }: { lineaId: string }) {
  const { porId, datos } = useFoto();
  const linea = useLinea(lineaId);
  const ejercicio = linea && porId.get(linea.ejercicioId);
  if (!linea || !ejercicio) return null;
  const cambiar = (cambio: (l: EjercicioDelEntreno) => EjercicioDelEntreno) =>
    cambiarEnCurso((e) => cambiarLinea(e, lineaId, cambio));
  const conPeso = ejercicio.medida === 'peso-reps' || ejercicio.medida === 'peso-tiempo';
  const peso = linea.series.find((s) => s.peso)?.peso;
  const aparato = aparatoDe(ejercicio, datos.ajustes.material[ejercicio.id], peso);
  const hechas = linea.series.filter((s) => s.hecha).length;

  return (
    <Hoja
      titulo={ejercicio.nombre}
      pie={
        <Boton
          texto="Quitar del entreno"
          tono="peligro"
          icono="papelera"
          onPress={() => {
            const quitar = () => {
              cambiarEnCurso((e) => quitarLinea(e, lineaId));
              navegacion.cerrarHoja();
            };
            if (hechas === 0) quitar();
            else {
              confirmar({
                titulo: 'Quitar del entreno',
                texto: `Se pierden ${hechas === 1 ? 'la serie que ya has apuntado' : `las ${hechas} series que ya has apuntado`}.`,
                si: 'Quitar ejercicio',
                alConfirmar: quitar,
              });
            }
          }}
        />
      }
    >
      <View style={{ gap: 22 }}>
        <View style={{ gap: 9 }}>
          <Texto papel="notaFuerte" color="suave">Descanso entre series</Texto>
          <Descansos valor={linea.descanso} alElegir={(descanso) => cambiar((l) => ({ ...l, descanso }))} />
        </View>
        {conPeso ? (
          <Opciones
            titulo="Cómo se carga aquí"
            opciones={CARGAS.map((x) => ({ valor: x.carga, nombre: x.nombre }))}
            valor={aparato.carga}
            alElegir={(carga) => cambiarMaterial(ejercicio.id, { carga })}
          />
        ) : null}
        {conPeso && (aparato.carga === 'dos-lados' || aparato.carga === 'un-lado') ? (
          <View style={{ gap: 9 }}>
            <Texto papel="notaFuerte" color="suave">Lo que pesa vacío</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {BARRAS.map((b) => (
                <Ficha key={b} texto={b === 0 ? 'No lo cuento' : `${b} kg`} puesta={aparato.barra === b} onPress={() => cambiarMaterial(ejercicio.id, { barra: b })} />
              ))}
              <Ficha
                texto={(BARRAS as readonly number[]).includes(aparato.barra) ? 'Otro' : `${kilos(aparato.barra)} kg`}
                puesta={!(BARRAS as readonly number[]).includes(aparato.barra)}
                onPress={() => pedirNumero({ titulo: 'Lo que pesa vacío', unidad: 'kg', valor: aparato.barra, conDecimales: true, maximo: 200, alGuardar: (n) => cambiarMaterial(ejercicio.id, { barra: n ?? 0 }) })}
              />
            </View>
          </View>
        ) : null}
        {conPeso && aparato.carga === 'placas' ? (
          <View style={{ gap: 9 }}>
            <Texto papel="notaFuerte" color="suave">Lo que pesa cada placa</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {PLACAS.map((p) => (
                <Ficha key={p} texto={`${p} kg`} puesta={aparato.placa === p} onPress={() => cambiarMaterial(ejercicio.id, { placa: p })} />
              ))}
              <Ficha
                texto={(PLACAS as readonly number[]).includes(aparato.placa) ? 'Otro' : `${kilos(aparato.placa)} kg`}
                puesta={!(PLACAS as readonly number[]).includes(aparato.placa)}
                onPress={() => pedirNumero({ titulo: 'Lo que pesa cada placa', unidad: 'kg', valor: aparato.placa, conDecimales: true, maximo: 100, alGuardar: (n) => n && cambiarMaterial(ejercicio.id, { placa: n }) })}
              />
            </View>
          </View>
        ) : null}
        <Campo
          etiqueta="Notas"
          valor={linea.notas ?? ''}
          multiline
          placeholder="Altura del banco, agarre, lo que quieras recordar"
          alGuardar={(notas) => cambiar((l) => ({ ...l, notas: notas.trim() || undefined }))}
        />
      </View>
    </Hoja>
  );
}

export const verEjercicioDelEntreno = (lineaId: string) =>
  navegacion.abrirHoja('ejercicio del entreno', <HojaDeEjercicio lineaId={lineaId} />);

// ─────────────────────── La lista de ejercicios ───────────────────────

function HojaDeLista() {
  const c = useColores();
  const { enCurso, porId, sesion } = useFoto();
  if (!enCurso) return null;
  return (
    <Hoja
      titulo="Tu entreno"
      pie={<Boton texto="Añadir ejercicio" icono="mas" onPress={() => anadirAlEntreno()} />}
    >
      {enCurso.ejercicios.map((l, i) => {
        const hechas = l.series.filter((s) => s.hecha).length;
        const entero = hechas === l.series.length;
        const actual = l.id === sesion.lineaId;
        const nombre = porId.get(l.ejercicioId)?.nombre ?? 'Ejercicio borrado';
        return (
          <View key={l.id} style={[estilos.enLista, { borderColor: c.linea }]}>
            <Toque
              accessibilityState={{ selected: actual }}
              onPress={() => {
                estado.irA(l.id);
                navegacion.cerrarHoja();
              }}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 }}
            >
              <View style={[estilos.redondel, { width: 30, height: 30, borderRadius: 15, borderColor: entero ? c.acento : actual ? c.texto : c.lineaFuerte, backgroundColor: entero ? c.acento : undefined }]}>
                {entero ? <Icono nombre="hecho" color={c.tintaAcento} lado={18} grosor={3} /> : (
                  <Texto papel="notaFuerte" maxFontSizeMultiplier={1}>{i + 1}</Texto>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Texto papel={actual ? 'fuerte' : 'cuerpo'} numberOfLines={2}>{nombre}</Texto>
                <Texto papel="nota" color="suave">{hechas} de {l.series.length} {l.series.length === 1 ? 'serie' : 'series'}</Texto>
              </View>
            </Toque>
            <BotonDeIcono icono="arriba" dice={`Subir ${nombre}`} color="suave" lado={42} disabled={i === 0} onPress={() => cambiarEnCurso((e) => moverLinea(e, l.id, -1))} />
            <BotonDeIcono icono="abajo" dice={`Bajar ${nombre}`} color="suave" lado={42} disabled={i === enCurso.ejercicios.length - 1} onPress={() => cambiarEnCurso((e) => moverLinea(e, l.id, 1))} />
          </View>
        );
      })}
    </Hoja>
  );
}

export const verLista = () => navegacion.abrirHoja('lista del entreno', <HojaDeLista />);

// ─────────────────────── El entreno entero ───────────────────────

const SITIOS = ['Gimnasio', 'Casa', 'Aire libre'];

/** Dónde se ha entrenado. Tocar el que está puesto lo quita. */
export function Lugares({ valor, alElegir }: { valor: string | undefined; alElegir: (lugar: string | undefined) => void }) {
  const { hechos } = useFoto();
  const sitios = useMemo(() => {
    const todos = [...SITIOS, ...lugaresUsados(hechos), ...(valor ? [valor] : [])];
    return todos.filter((s, i) => todos.findIndex((x) => x.toLowerCase() === s.toLowerCase()) === i);
  }, [hechos, valor]);
  return (
    <View style={{ gap: 9 }}>
      <Texto papel="notaFuerte" color="suave">Dónde</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {sitios.map((s) => {
          const puesto = valor?.toLowerCase() === s.toLowerCase();
          return (
            <Ficha
              key={s}
              texto={s}
              puesta={puesto}
              onPress={() => {
                /* Vale lo último que se ha hecho: si no, al cerrar ganaría lo que quedara escrito abajo. */
                guardarLoEscrito();
                alElegir(puesto ? undefined : s);
              }}
            />
          );
        })}
      </View>
      <Campo valor="" vaciarAlGuardar placeholder="Otro sitio" accessibilityLabel="Otro sitio" maxLength={40} alGuardar={(t) => t.trim() && alElegir(t.trim())} />
    </View>
  );
}

function HojaDeEntreno() {
  const { enCurso } = useFoto();
  if (!enCurso) return null;
  const poner = (cambio: Partial<typeof enCurso>) => estado.cambiarEntreno(enCurso.id, (e) => ({ ...e, ...cambio }));
  const hechas = enCurso.ejercicios.flatMap((l) => l.series).filter(serieCuenta).length;
  return (
    <Hoja
      titulo="Este entreno"
      pie={
        <Boton
          texto="Descartar entreno"
          tono="peligro"
          icono="papelera"
          onPress={() => descartar(enCurso.id, hechas)}
        />
      }
    >
      <View style={{ gap: 20 }}>
        <Campo etiqueta="Nombre" valor={enCurso.nombre} maxLength={80} alGuardar={(t) => poner({ nombre: t.trim() || 'Entreno libre' })} />
        <Lugares valor={enCurso.lugar} alElegir={(lugar) => poner({ lugar })} />
        <Campo etiqueta="Notas" valor={enCurso.notas ?? ''} multiline placeholder="Cómo te has encontrado, qué cambiar la próxima vez" alGuardar={(t) => poner({ notas: t.trim() || undefined })} />
      </View>
    </Hoja>
  );
}

export const verEntreno = () => navegacion.abrirHoja('entreno', <HojaDeEntreno />);

export function descartar(id: string, hechas: number) {
  confirmar({
    titulo: 'Descartar entreno',
    texto: hechas === 0
      ? 'No has marcado ninguna serie, así que no se pierde nada.'
      : `Se ${hechas === 1 ? 'borra la serie que has' : `borran las ${hechas} series que has`} apuntado. No se puede deshacer.`,
    si: 'Descartar',
    no: 'Seguir entrenando',
    alConfirmar: () => {
      navegacion.irA('entrenar');
      estado.borrarEntreno(id);
    },
  });
}

const estilos = StyleSheet.create({
  tipo: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 62, paddingVertical: 8, borderBottomWidth: 1 },
  redondel: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  punto: { width: 12, height: 12, borderRadius: 6 },
  enLista: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
});
