/** Un ejercicio: qué tal se te da y cómo se hace. */

import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { historialDe, recordsDe, serieCuenta } from '@comun/motor/entreno';
import { diasEntre, formatoFecha } from '@comun/motor/fechas';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { estado, useFoto } from '@/estado/usar';
import { cifra, kilos } from '@/motor/numeros';
import { anadirEjercicios } from '@/motor/sesion';
import { textoDeSerie } from '@/motor/textos';
import { Pagina } from '@/navegacion/Capas';
import { navegacion } from '@/navegacion/pila';
import { decir } from '@/piezas/avisos';
import { Boton, BotonDeIcono, Toque } from '@/piezas/controles';
import { Linea } from '@/piezas/graficos';
import { confirmar, Datos } from '@/piezas/pedir';
import { abrirEntreno } from '../entreno/Entreno';
import { verEntrenoHecho } from '../historial/VerEntreno';
import { enMayuscula } from './Lista';
import { Tecnica } from './Tecnica';

export const abrirFicha = (id: string) => navegacion.abrirPagina(`ficha ${id}`, <Ficha id={id} />);

const SESIONES = 20;

function Ficha({ id }: { id: string }) {
  const c = useColores();
  const { porId, hechos, enCurso, datos } = useFoto();
  const ejercicio = porId.get(id);
  const { records, puntos, sesiones } = useMemo(() => {
    const historial = historialDe(hechos, id);
    return {
      records: recordsDe(hechos, id),
      puntos: historial.flatMap((h, i) =>
        h.mejor.estimado
          ? [{ clave: `${i}`, valor: h.mejor.estimado, titulo: `${kilos(h.mejor.peso)} × ${h.mejor.reps}, el ${formatoFecha(h.fecha)}`, dia: diasEntre(historial[0].fecha, h.fecha) }]
          : [],
      ),
      sesiones: hechos
        .flatMap((e) => {
          const series = e.ejercicios.filter((l) => l.ejercicioId === id).flatMap((l) => l.series).filter(serieCuenta);
          return series.length > 0 ? [{ id: e.id, fecha: e.fecha, series }] : [];
        })
        .slice(0, SESIONES),
    };
  }, [hechos, id]);
  if (!ejercicio) return null;

  const numeros = [
    ...(records.mejorPeso ? [{ numero: kilos(records.mejorPeso.peso), nombre: 'kg, tu récord', nota: `× ${records.mejorPeso.reps}` }] : []),
    ...(records.mejorEstimado?.estimado ? [{ numero: kilos(records.mejorEstimado.estimado), nombre: 'kg de máximo', nota: 'calculado' }] : []),
    { numero: cifra(records.vecesEntrenado), nombre: records.vecesEntrenado === 1 ? 'vez' : 'veces', nota: records.ultimaVez ? formatoFecha(records.ultimaVez) : ' ' },
  ];

  return (
    <Pagina
      titulo="Ejercicio"
      acciones={
        ejercicio.propio ? (
          <BotonDeIcono
            icono="papelera"
            dice="Borrar este ejercicio"
            onPress={() =>
              confirmar({
                titulo: `Borrar ${ejercicio.nombre}`,
                texto: 'Se quita del catálogo. Los entrenos en los que lo hiciste siguen contando.',
                si: 'Borrar ejercicio',
                alConfirmar: () => {
                  navegacion.cerrarPagina();
                  estado.borrarEjercicio(id);
                  decir('Ejercicio borrado');
                },
              })
            }
          />
        ) : null
      }
    >
      <View style={{ gap: 26 }}>
        <View style={{ gap: 2 }}>
          <Texto papel="pagina" accessibilityRole="header" style={{ lineHeight: 38 }}>{ejercicio.nombre}</Texto>
          <Texto color="suave">
            {ejercicio.grupo} · {ejercicio.equipo}{ejercicio.unilateral ? ' · un lado cada vez' : ''}
          </Texto>
          {ejercicio.secundarios.length > 0 ? (
            <Texto color="suave">También trabaja {ejercicio.secundarios.map((s) => s.toLowerCase()).join(' y ')}</Texto>
          ) : null}
        </View>

        {enCurso ? (
          <Boton
            texto="Añadir al entreno"
            tono="principal"
            grande
            onPress={() => {
              estado.cambiarEntreno(enCurso.id, (e) => anadirEjercicios(e, [ejercicio], datos.ajustes.descansoPorDefecto));
              const nueva = estado.leer().enCurso?.ejercicios.at(-1);
              if (nueva) estado.irA(nueva.id);
              navegacion.cerrarPagina();
              abrirEntreno();
            }}
          />
        ) : null}

        {records.vecesEntrenado > 0 ? <Datos datos={numeros} /> : <Texto color="suave">Todavía no lo has hecho. Cuando lo apuntes en un entreno, aquí saldrán tus marcas.</Texto>}

        {puntos.length > 1 ? (
          <View style={{ gap: 8 }}>
            <Texto papel="apartado">Máximo calculado</Texto>
            <Linea puntos={puntos} formato={(n) => `${kilos(n)} kg`} />
            <Texto papel="nota" color="suave">
              Lo que podrías levantar una sola vez, según tu mejor serie de cada día. Sirve para comparar 8 repeticiones con 5.
            </Texto>
          </View>
        ) : null}

        <View style={{ gap: 12 }}>
          <Texto papel="titulo" style={{ fontSize: 25, lineHeight: 30 }}>Cómo se hace</Texto>
          <Tecnica ejercicio={ejercicio} />
        </View>

        {sesiones.length > 0 ? (
          <View>
            <Texto papel="apartado">{sesiones.length === SESIONES ? `Las últimas ${SESIONES} veces` : 'Cada vez que lo has hecho'}</Texto>
            {sesiones.map((s) => (
              <Toque key={s.id} onPress={() => verEntrenoHecho(s.id)} style={[estilos.sesion, { borderColor: c.linea }]}>
                <Texto papel="nota" color="suave">{enMayuscula(formatoFecha(s.fecha))}</Texto>
                <Texto style={{ lineHeight: 23 }}>{s.series.map((x) => textoDeSerie(x, ejercicio.medida)).join('   ')}</Texto>
              </Toque>
            ))}
          </View>
        ) : null}
      </View>
    </Pagina>
  );
}

const estilos = StyleSheet.create({ sesion: { paddingVertical: 11, gap: 2, borderBottomWidth: 1 } });
