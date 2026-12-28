/** Empezar a entrenar, y todo lo que ya se ha entrenado. */

import { useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import type { Ejercicio } from '@comun/datos/ejercicios';
import { duracionEnSegundos, resumenDeCardio, seriesHechas, volumenDeEntreno, type Entreno } from '@comun/motor/entreno';
import { duracionLarga, fechaDeClave, fechaRelativa } from '@comun/motor/fechas';
import { Icono } from '@/diseno/iconos';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { estado, useFoto } from '@/estado/usar';
import { cifra, contar, kilos, volumen } from '@/motor/numeros';
import { nombreCorto, rutinaDelNombre } from '@/motor/textos';
import { loQueToca, type Plan } from '@/motor/plan';
import { Boton, Fila, Toque } from '@/piezas/controles';
import { abrirEntreno } from './entreno/Entreno';
import { verEntrenoHecho } from './historial/VerEntreno';
import { Titulo, useAbajo } from './Pantalla';
import { empezarDia, planEnTexto } from './rutinas/Rutina';

const libre = () => {
  estado.empezar();
  abrirEntreno();
};

export function Entrenar() {
  const abajo = useAbajo();
  const { hechos, datos, enCurso } = useFoto();
  const plan = useMemo(() => loQueToca(datos.rutinas, hechos), [datos.rutinas, hechos]);
  return (
    <View style={{ flex: 1 }}>
      <Titulo titulo="Entrenar" />
      <FlatList
        data={hechos}
        keyExtractor={(e) => e.id}
        initialNumToRender={10}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: abajo + 28 }}
        ListHeaderComponent={
          <View style={{ gap: 24, paddingBottom: 6 }}>
            {enCurso ? <EnMarcha entreno={enCurso} /> : (
              <>
                {plan ? <Toca plan={plan} /> : null}
                <Boton texto="Entreno libre" tono={plan ? 'normal' : 'principal'} grande onPress={libre} />
                <OtrosDias plan={plan} />
              </>
            )}
            <Texto papel="apartado">{hechos.length > 0 ? `Historial, ${contar(hechos.length, 'entreno', 'entrenos')}` : 'Historial'}</Texto>
          </View>
        }
        ListEmptyComponent={<Texto color="suave">Aquí se quedan los entrenos que termines, para volver a mirarlos.</Texto>}
        renderItem={({ item, index }) => <Hecho e={item} mesNuevo={index === 0 || item.fecha.slice(0, 7) !== hechos[index - 1].fecha.slice(0, 7)} />}
      />
    </View>
  );
}

function EnMarcha({ entreno }: { entreno: Entreno }) {
  const c = useColores();
  const hechas = entreno.ejercicios.flatMap((l) => l.series).filter((s) => s.hecha).length;
  return (
    <View style={[estilos.tarjeta, { backgroundColor: c.panel }]}>
      <View>
        <Texto papel="notaFuerte" color="acentoTexto">En marcha</Texto>
        <Texto papel="titulo" numberOfLines={2}>{nombreCorto(entreno)}</Texto>
        {rutinaDelNombre(entreno) ? <Texto color="suave" numberOfLines={1}>{rutinaDelNombre(entreno)}</Texto> : null}
        <Texto color="suave">{contar(hechas, 'serie hecha', 'series hechas', 'Ninguna serie hecha todavía')}</Texto>
      </View>
      <Boton texto="Seguir" tono="principal" grande onPress={abrirEntreno} />
    </View>
  );
}

function Toca({ plan }: { plan: Plan }) {
  const c = useColores();
  const { porId } = useFoto();
  const { rutina, dia } = plan;
  return (
    <View style={[estilos.tarjeta, { backgroundColor: c.panel }]}>
      <View>
        <Texto papel="notaFuerte" color="acentoTexto">Hoy toca</Texto>
        <Texto papel="titulo" numberOfLines={2}>{dia.nombre}</Texto>
        <Texto color="suave" numberOfLines={1}>{rutina.nombre}</Texto>
      </View>
      <View style={{ gap: 7 }}>
        {dia.ejercicios.slice(0, 7).map((p, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
            <Texto style={{ flex: 1 }} numberOfLines={1}>{porId.get(p.ejercicioId)?.nombre ?? 'Ejercicio borrado'}</Texto>
            <Texto color="suave">{planEnTexto(p)}</Texto>
          </View>
        ))}
        {dia.ejercicios.length > 7 ? <Texto color="suave">Y {dia.ejercicios.length - 7} más</Texto> : null}
      </View>
      <Boton texto="Empezar" tono="principal" grande onPress={() => empezarDia(rutina, dia)} />
    </View>
  );
}

/** Los demás días de las rutinas, por si hoy apetece otra cosa. */
function OtrosDias({ plan }: { plan: Plan | null }) {
  const c = useColores();
  const { datos } = useFoto();
  const dias = datos.rutinas.flatMap((rutina) =>
    rutina.dias.filter((d) => d.ejercicios.length > 0 && d.id !== plan?.dia.id).map((dia) => ({ rutina, dia })),
  );
  if (dias.length === 0) return null;
  return (
    <View>
      <Texto papel="apartado">O empieza otro día</Texto>
      {dias.map(({ rutina, dia }, i) => (
        <Fila
          key={`${rutina.id}-${dia.id}`}
          titulo={dia.nombre}
          nota={`${rutina.nombre} · ${contar(dia.ejercicios.length, 'ejercicio', 'ejercicios', 'sin ejercicios')}`}
          derecha={<Icono nombre="adelante" color={c.suave} lado={20} />}
          sinLinea={i === dias.length - 1}
          onPress={() => empezarDia(rutina, dia)}
        />
      ))}
    </View>
  );
}

/** El número que resume un entreno: los kilos si los hubo, y si fue de cardio, lo recorrido. */
function loMasSonado(e: Entreno, catalogo: readonly Ejercicio[]): [string, string] {
  const kg = volumenDeEntreno(e);
  const series = contar(seriesHechas(e), 'serie', 'series', 'Sin series');
  if (kg > 0) {
    const v = volumen(kg);
    return [`${v.numero} ${v.unidad}`, series];
  }
  const cardio = resumenDeCardio([e], catalogo);
  if (cardio.kilometros > 0) return [`${kilos(Math.round(cardio.kilometros * 10) / 10)} km`, `${cifra(cardio.minutos)} min`];
  if (cardio.hayAlgo) return [`${cifra(cardio.minutos)} min`, 'de cardio'];
  return [series, ''];
}

const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

function Hecho({ e, mesNuevo }: { e: Entreno; mesNuevo: boolean }) {
  const c = useColores();
  const { catalogo } = useFoto();
  const [dato, nota] = loMasSonado(e, catalogo);
  const fecha = fechaDeClave(e.fecha);
  const esteAno = fecha.getFullYear() === new Date().getFullYear();
  return (
    <View>
      {mesNuevo ? (
        <Texto papel="notaFuerte" color="suave" style={{ paddingTop: 14, paddingBottom: 2 }}>
          {MES[fecha.getMonth()]}{esteAno ? '' : ` de ${fecha.getFullYear()}`}
        </Texto>
      ) : null}
      <Toque onPress={() => verEntrenoHecho(e.id)} style={[estilos.hecho, { borderColor: c.linea }]}>
        <View style={{ width: 38, alignItems: 'center' }}>
          <Texto papel="cifra" maxFontSizeMultiplier={1} style={{ fontSize: 30, lineHeight: 33 }}>{fecha.getDate()}</Texto>
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <Texto numberOfLines={1}>{nombreCorto(e)}</Texto>
          <Texto papel="nota" color="suave" numberOfLines={1}>
            {fechaRelativa(e.fecha).toLowerCase().replace(/^\d.*/, '') || diaCorto(fecha)} · {duracionLarga(duracionEnSegundos(e))}{e.lugar ? ` · ${e.lugar}` : ''}
          </Texto>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Texto papel="datoCorto">{dato}</Texto>
          {nota ? <Texto papel="nota" color="suave">{nota}</Texto> : null}
        </View>
      </Toque>
    </View>
  );
}

const DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const diaCorto = (f: Date) => DIA[f.getDay()];

const estilos = StyleSheet.create({
  tarjeta: { borderRadius: 18, padding: 18, gap: 16 },
  hecho: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, paddingVertical: 8, borderBottomWidth: 1 },
});
