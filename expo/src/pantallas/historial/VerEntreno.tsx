/** Un entreno de los de antes, serie a serie. */

import { Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { duracionEnSegundos, serieCuenta } from '@comun/motor/entreno';
import { duracionLarga, fechaRelativa, horaDe } from '@comun/motor/fechas';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { estado, useFoto } from '@/estado/usar';
import { nombreCorto, resumenDeEntreno, rutinaDelNombre, textoDeSerie } from '@/motor/textos';
import { Hoja, Pagina } from '@/navegacion/Capas';
import { navegacion } from '@/navegacion/pila';
import { decir } from '@/piezas/avisos';
import { Boton, BotonDeIcono, Campo, Toque } from '@/piezas/controles';
import { BarraDeVolumen } from '@/piezas/hierro';
import { confirmar, Datos } from '@/piezas/pedir';
import { abrirFicha } from '../ejercicios/Ficha';
import { Lugares } from '../entreno/hojas';
import { datosDeEntreno, placasDeEntreno } from '../entreno/Terminar';
import { guardarComoRutina } from '../rutinas/GuardarComoRutina';

export const verEntrenoHecho = (id: string) => navegacion.abrirPagina(`hecho ${id}`, <VerEntreno id={id} />);

const TIPO = { calentamiento: 'calentar', fallo: 'al fallo', descendente: 'descendente', normal: '' } as const;

function VerEntreno({ id }: { id: string }) {
  const c = useColores();
  const { width } = useWindowDimensions();
  const { hechos, catalogo, porId } = useFoto();
  const e = hechos.find((x) => x.id === id);
  if (!e) return null;
  return (
    <Pagina
      titulo={`${fechaRelativa(e.fecha)}, a las ${horaDe(e.comienzo)}`}
      acciones={
        <>
          <BotonDeIcono icono="compartir" dice="Compartir" onPress={() => void Share.share({ message: resumenDeEntreno(e, porId) }).catch(() => {})} />
          <BotonDeIcono icono="puntos" dice="Más opciones" onPress={() => verOpciones(id)} />
        </>
      }
    >
      <Texto papel="pagina" accessibilityRole="header">{nombreCorto(e)}</Texto>
      <Texto color="suave">
        {[duracionLarga(duracionEnSegundos(e)), e.lugar, rutinaDelNombre(e)].filter(Boolean).join(' · ')}
      </Texto>
      <View style={{ marginHorizontal: -20, marginTop: 14, marginBottom: -30 }}>
        <BarraDeVolumen placas={placasDeEntreno(e, porId)} ancho={width} />
      </View>
      <View style={{ paddingVertical: 14 }}><Datos datos={datosDeEntreno(e, catalogo)} /></View>
      {e.notas ? <Texto color="suave" style={{ paddingBottom: 12 }}>{e.notas}</Texto> : null}
      {e.ejercicios.map((l) => {
        const ejercicio = porId.get(l.ejercicioId);
        const hechas = l.series.filter((s) => s.hecha);
        return (
          <View key={l.id} style={[estilos.ejercicio, { borderColor: c.linea }]}>
            <Toque disabled={!ejercicio} onPress={() => abrirFicha(l.ejercicioId)} style={{ opacity: 1 }}>
              <Texto papel="fuerte">{ejercicio?.nombre ?? 'Ejercicio borrado'}</Texto>
            </Toque>
            {hechas.length === 0 ? <Texto papel="nota" color="suave">Sin series marcadas</Texto> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 6 }}>
              {hechas.map((s, i) => (
                <View key={i}>
                  <Texto papel="dato" color={serieCuenta(s) ? 'texto' : 'suave'}>{textoDeSerie(s, ejercicio?.medida ?? 'peso-reps')}</Texto>
                  {s.rpe || TIPO[s.tipo] ? (
                    <Texto papel="nota" color="suave">{[TIPO[s.tipo], s.rpe ? `esfuerzo ${s.rpe}` : ''].filter(Boolean).join(', ')}</Texto>
                  ) : null}
                </View>
              ))}
            </View>
            {l.notas ? <Texto papel="nota" color="suave">{l.notas}</Texto> : null}
          </View>
        );
      })}
      <Boton texto="Guardar como rutina" icono="lista" style={{ marginTop: 22 }} onPress={() => guardarComoRutina(e)} />
    </Pagina>
  );
}

function HojaDeOpciones({ id }: { id: string }) {
  const { hechos } = useFoto();
  const e = hechos.find((x) => x.id === id);
  if (!e) return null;
  const poner = (cambio: Partial<typeof e>) => estado.cambiarEntreno(id, (x) => ({ ...x, ...cambio }));
  return (
    <Hoja
      titulo="Este entreno"
      pie={
        <Boton
          texto="Borrar entreno"
          tono="peligro"
          icono="papelera"
          onPress={() =>
            confirmar({
              titulo: 'Borrar entreno',
              texto: 'Desaparece del historial y de las estadísticas. No se puede deshacer.',
              si: 'Borrar entreno',
              alConfirmar: () => {
                navegacion.cerrarHoja();
                navegacion.cerrarPagina();
                estado.borrarEntreno(id);
                decir('Entreno borrado');
              },
            })
          }
        />
      }
    >
      <View style={{ gap: 20 }}>
        <Campo etiqueta="Nombre" valor={e.nombre} maxLength={80} alGuardar={(t) => poner({ nombre: t.trim() || 'Entreno libre' })} />
        <Lugares valor={e.lugar} alElegir={(lugar) => poner({ lugar })} />
        <Campo etiqueta="Notas" valor={e.notas ?? ''} multiline alGuardar={(t) => poner({ notas: t.trim() || undefined })} />
      </View>
    </Hoja>
  );
}

const verOpciones = (id: string) => navegacion.abrirHoja('opciones del entreno', <HojaDeOpciones id={id} />);

const estilos = StyleSheet.create({
  ejercicio: { borderTopWidth: 1, paddingVertical: 14, gap: 6 },
});
