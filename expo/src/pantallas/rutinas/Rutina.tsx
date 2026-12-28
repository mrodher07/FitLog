/** Una rutina: sus días y lo que toca en cada uno. Se cambia tocándola; no hay que guardar. */

import { StyleSheet, View } from 'react-native';
import { formatoDuracion } from '@comun/motor/fechas';
import { nuevoId } from '@comun/motor/ids';
import type { DiaDeRutina, PlantillaEjercicio, Rutina } from '@comun/motor/rutinas';
import { Icono } from '@/diseno/iconos';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { estado, useFoto } from '@/estado/usar';
import { modoDe } from '@/motor/aparato';
import { kilos } from '@/motor/numeros';
import { Hoja, Pagina } from '@/navegacion/Capas';
import { navegacion } from '@/navegacion/pila';
import { decir } from '@/piezas/avisos';
import { Boton, BotonDeIcono, Campo, Fila, guardarLoEscrito, Toque } from '@/piezas/controles';
import { confirmar, pedirNumero } from '@/piezas/pedir';
import { elegirEjercicios } from '../ejercicios/Elegir';
import { MasMenos } from '../entreno/Aparatos';
import { abrirEntreno } from '../entreno/Entreno';
import { Descansos } from '../entreno/hojas';

export const abrirRutina = (id: string) => navegacion.abrirPagina(`rutina ${id}`, <PantallaRutina id={id} />);

const buscar = (id: string) => estado.leer().datos.rutinas.find((r) => r.id === id);
const cambiarRutina = (id: string, cambio: (r: Rutina) => Rutina) => {
  const r = buscar(id);
  if (r) estado.guardarRutina(cambio(r));
};
const cambiarDia = (id: string, diaId: string, cambio: (d: DiaDeRutina) => DiaDeRutina) =>
  cambiarRutina(id, (r) => ({ ...r, dias: r.dias.map((d) => (d.id === diaId ? cambio(d) : d)) }));

/** Empieza un día de una rutina, o lleva al entreno que ya hubiera en marcha. */
export function empezarDia(rutina: Rutina, dia: DiaDeRutina) {
  if (estado.leer().enCurso) decir('Ya tienes un entreno en marcha');
  else estado.empezar({ rutina, dia });
  abrirEntreno();
}

/** «3 × 8-10 · 80 kg». */
export function planEnTexto(p: PlantillaEjercicio): string {
  return `${p.series} × ${p.reps || '—'}${p.peso ? ` · ${kilos(p.peso)} kg` : ''}`;
}

function PantallaRutina({ id }: { id: string }) {
  const c = useColores();
  const { datos, porId } = useFoto();
  const rutina = datos.rutinas.find((r) => r.id === id);
  if (!rutina) return null;

  const anadirEjerciciosA = (diaId: string) =>
    elegirEjercicios((elegidos) =>
      cambiarDia(id, diaId, (d) => ({
        ...d,
        ejercicios: [
          ...d.ejercicios,
          ...elegidos.map((e) => {
            const modo = modoDe(e);
            return {
              ejercicioId: e.id,
              series: modo === 'cardio' ? 1 : 3,
              reps: modo === 'cardio' ? '20 min' : modo === 'tiempo' ? '30 s' : '8-10',
              descanso: datos.ajustes.descansoPorDefecto,
            };
          }),
        ],
      })),
    );

  return (
    <Pagina
      titulo="Rutina"
      acciones={
        <>
          <BotonDeIcono
            icono="estrella"
            dice={rutina.favorita ? 'Quitar de favoritas' : 'Marcar como la que sigues'}
            color={rutina.favorita ? 'aviso' : 'suave'}
            relleno={rutina.favorita}
            onPress={() => {
              cambiarRutina(id, (r) => ({ ...r, favorita: !r.favorita }));
              if (!rutina.favorita) decir('Será la que te proponga al empezar');
            }}
          />
          <BotonDeIcono icono="puntos" dice="Más opciones" onPress={() => verOpciones(rutina)} />
        </>
      }
    >
      <Toque dice={`${rutina.nombre}. Cambiar el nombre`} onPress={() => verNombre(rutina)} style={{ paddingBottom: 18, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Texto papel="pagina" accessibilityRole="header" style={{ flexShrink: 1 }}>{rutina.nombre}</Texto>
          <Icono nombre="lapiz" color={c.suave} lado={20} />
        </View>
        {rutina.descripcion ? <Texto color="suave">{rutina.descripcion}</Texto> : null}
      </Toque>

      <View style={{ gap: 26 }}>
        {rutina.dias.map((dia) => (
          <View key={dia.id} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Toque dice={`${dia.nombre}. Cambiar este día`} onPress={() => verDia(id, dia)} style={{ flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Texto papel="titulo" numberOfLines={1} style={{ fontSize: 25, lineHeight: 30, flexShrink: 1 }}>{dia.nombre}</Texto>
                <Icono nombre="lapiz" color={c.suave} lado={16} />
              </Toque>
              {dia.ejercicios.length > 0 ? (
                <Boton texto="Empezar" tono="principal" style={{ minHeight: 42, borderRadius: 10 }} onPress={() => empezarDia(rutina, dia)} />
              ) : null}
            </View>
            {dia.ejercicios.map((p, i) => (
              <Fila
                key={`${i}-${p.ejercicioId}`}
                titulo={porId.get(p.ejercicioId)?.nombre ?? 'Ejercicio borrado'}
                nota={`Descanso ${formatoDuracion(p.descanso)}${p.notas ? ` · ${p.notas}` : ''}`}
                derecha={<Texto papel="datoCorto">{planEnTexto(p)}</Texto>}
                onPress={() => navegacion.abrirHoja('ejercicio de rutina', <HojaDePlantilla rutinaId={id} diaId={dia.id} indice={i} />)}
              />
            ))}
            <Boton
              texto={dia.ejercicios.length === 0 ? 'Elegir ejercicios' : 'Añadir ejercicio'}
              icono="mas"
              tono="suelto"
              style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }}
              onPress={() => anadirEjerciciosA(dia.id)}
            />
          </View>
        ))}
        <Boton
          texto="Añadir otro día"
          onPress={() =>
            cambiarRutina(id, (r) => ({ ...r, dias: [...r.dias, { id: nuevoId(), nombre: `Día ${r.dias.length + 1}`, ejercicios: [] }] }))
          }
        />
      </View>
    </Pagina>
  );
}

// ─────────────────────── Un ejercicio dentro de un día ───────────────────────

function HojaDePlantilla({ rutinaId, diaId, indice }: { rutinaId: string; diaId: string; indice: number }) {
  const { datos, porId } = useFoto();
  const dia = datos.rutinas.find((r) => r.id === rutinaId)?.dias.find((d) => d.id === diaId);
  const p = dia?.ejercicios[indice];
  if (!dia || !p) return null;
  const ejercicio = porId.get(p.ejercicioId);
  const poner = (cambio: Partial<PlantillaEjercicio>) =>
    cambiarDia(rutinaId, diaId, (d) => ({ ...d, ejercicios: d.ejercicios.map((x, i) => (i === indice ? { ...x, ...cambio } : x)) }));
  const mover = (pasos: 1 | -1) => {
    guardarLoEscrito();
    cambiarDia(rutinaId, diaId, (d) => {
      const ejercicios = [...d.ejercicios];
      [ejercicios[indice], ejercicios[indice + pasos]] = [ejercicios[indice + pasos], ejercicios[indice]];
      return { ...d, ejercicios };
    });
    navegacion.cerrarHoja();
  };
  const conPeso = ejercicio ? modoDe(ejercicio) === 'kilos' || modoDe(ejercicio) === 'cuerpo' : true;
  const cuanto = ejercicio && modoDe(ejercicio) === 'cardio' ? 'Cuánto' : ejercicio && modoDe(ejercicio) === 'tiempo' ? 'Cuánto aguantar' : 'Repeticiones';

  return (
    <Hoja
      titulo={ejercicio?.nombre ?? 'Ejercicio borrado'}
      accion={
        <View style={{ flexDirection: 'row' }}>
          <BotonDeIcono icono="arriba" dice="Subir" lado={42} disabled={indice === 0} onPress={() => mover(-1)} />
          <BotonDeIcono icono="abajo" dice="Bajar" lado={42} disabled={indice === dia.ejercicios.length - 1} onPress={() => mover(1)} />
        </View>
      }
      pie={
        <Boton
          texto="Quitar de la rutina"
          tono="peligro"
          icono="papelera"
          onPress={() => {
            guardarLoEscrito();
            navegacion.cerrarHoja();
            cambiarDia(rutinaId, diaId, (d) => ({ ...d, ejercicios: d.ejercicios.filter((_, i) => i !== indice) }));
          }}
        />
      }
    >
      <View style={{ gap: 22 }}>
        <MasMenos
          valor={`${p.series}`}
          unidad={p.series === 1 ? 'serie' : 'series'}
          menos="Una serie menos"
          mas="Una serie más"
          alCambiar={(n) => poner({ series: Math.max(1, Math.min(20, p.series + n)) })}
          alTocarNumero={() => pedirNumero({ titulo: 'Series', valor: p.series, maximo: 20, alGuardar: (n) => poner({ series: Math.max(1, n ?? 1) }) })}
        />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Campo etiqueta={cuanto} valor={p.reps} placeholder="8-10" maxLength={20} alGuardar={(t) => poner({ reps: t.trim() })} />
          </View>
          {conPeso ? (
            <View style={{ flex: 1, gap: 6 }}>
              <Texto papel="notaFuerte" color="suave">Peso</Texto>
              <Boton
                texto={p.peso ? `${kilos(p.peso)} kg` : 'Sin fijar'}
                onPress={() => pedirNumero({ titulo: 'Peso', unidad: 'kg', valor: p.peso, conDecimales: true, maximo: 999, alGuardar: (n) => poner({ peso: n || undefined }) })}
              />
            </View>
          ) : null}
        </View>
        <View style={{ gap: 9 }}>
          <Texto papel="notaFuerte" color="suave">Descanso entre series</Texto>
          <Descansos valor={p.descanso} alElegir={(descanso) => poner({ descanso })} />
        </View>
        <Campo etiqueta="Notas" valor={p.notas ?? ''} multiline alGuardar={(t) => poner({ notas: t.trim() || undefined })} />
      </View>
    </Hoja>
  );
}

// ─────────────────────── Nombres, copias y borrados ───────────────────────

const verNombre = (rutina: Rutina) =>
  navegacion.abrirHoja(
    'nombre de rutina',
    <Hoja titulo="Rutina" pie={<Boton texto="Listo" tono="principal" onPress={() => navegacion.cerrarHoja()} />}>
      <View style={{ gap: 18 }}>
        <Campo etiqueta="Nombre" valor={rutina.nombre} maxLength={60} alGuardar={(t) => cambiarRutina(rutina.id, (r) => ({ ...r, nombre: t.trim() || 'Rutina nueva' }))} />
        <Campo etiqueta="Descripción" valor={rutina.descripcion ?? ''} multiline placeholder="Para qué es, cada cuánto la haces" alGuardar={(t) => cambiarRutina(rutina.id, (r) => ({ ...r, descripcion: t.trim() || undefined }))} />
      </View>
    </Hoja>,
  );

function verDia(rutinaId: string, dia: DiaDeRutina) {
  const quitar = () => {
    cambiarRutina(rutinaId, (r) => ({ ...r, dias: r.dias.filter((d) => d.id !== dia.id) }));
    navegacion.cerrarHoja();
  };
  navegacion.abrirHoja(
    'dia de rutina',
    <Hoja
      titulo="Día"
      pie={
        <>
          <Boton texto="Listo" tono="principal" onPress={() => navegacion.cerrarHoja()} />
          <Boton
            texto="Borrar este día"
            tono="peligro"
            disabled={(buscar(rutinaId)?.dias.length ?? 0) <= 1}
            onPress={() =>
              dia.ejercicios.length === 0
                ? quitar()
                : confirmar({ titulo: `Borrar ${dia.nombre}`, texto: 'Los entrenos que ya hiciste con él se quedan en el historial.', si: 'Borrar día', alConfirmar: quitar })
            }
          />
        </>
      }
    >
      <Campo etiqueta="Nombre" valor={dia.nombre} maxLength={40} alGuardar={(t) => cambiarDia(rutinaId, dia.id, (d) => ({ ...d, nombre: t.trim() || 'Día' }))} />
    </Hoja>,
  );
}

const verOpciones = (rutina: Rutina) =>
  navegacion.abrirHoja(
    'opciones de rutina',
    <Hoja titulo={rutina.nombre}>
      <Boton
        texto="Duplicar"
        icono="copiar"
        onPress={() => {
          const copia = estado.duplicarRutina(buscar(rutina.id) ?? rutina);
          navegacion.cerrarHoja();
          navegacion.cerrarPagina();
          decir('Rutina duplicada', { nombre: 'Ver', alTocar: () => abrirRutina(copia.id) });
        }}
      />
      <View style={estilos.hueco} />
      <Boton
        texto="Borrar rutina"
        icono="papelera"
        tono="peligro"
        onPress={() =>
          confirmar({
            titulo: `Borrar ${rutina.nombre}`,
            texto: 'Los entrenos que ya hiciste con ella se quedan en el historial.',
            si: 'Borrar rutina',
            alConfirmar: () => {
              navegacion.irA('rutinas');
              estado.borrarRutina(rutina.id);
            },
          })
        }
      />
    </Hoja>,
  );

const estilos = StyleSheet.create({ hueco: { height: 10 } });
