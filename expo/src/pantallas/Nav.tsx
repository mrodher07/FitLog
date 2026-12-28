/** Lo de abajo: las pestañas y, si hay un entreno en marcha, por dónde va. */

import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { segundosEntre } from '@comun/motor/fechas';
import { Icono, type NombreDeIcono } from '@/diseno/iconos';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { useFoto } from '@/estado/usar';
import { nombreCorto } from '@/motor/textos';
import { useSitio } from '@/navegacion/Capas';
import { navegacion, type Pestana } from '@/navegacion/pila';
import { Toque } from '@/piezas/controles';
import { cuentaAtras, useAhora } from '@/piezas/tiempo';
import { abrirEntreno } from './entreno/Entreno';

export const ALTO_DE_NAV = 66;
export const ALTO_DE_MARCHA = 64;

const PESTANAS: { cual: Pestana; nombre: string; icono: NombreDeIcono }[] = [
  { cual: 'semana', nombre: 'Semana', icono: 'barra' },
  { cual: 'entrenar', nombre: 'Entrenar', icono: 'reloj' },
  { cual: 'ejercicios', nombre: 'Ejercicios', icono: 'buscar' },
  { cual: 'rutinas', nombre: 'Rutinas', icono: 'lista' },
  { cual: 'progreso', nombre: 'Progreso', icono: 'progreso' },
];

export function Nav() {
  const c = useColores();
  const margen = useSafeAreaInsets();
  const { pestana } = useSitio();
  const { enCurso } = useFoto();
  return (
    <View collapsable={false} style={[estilos.nav, { backgroundColor: c.panel, paddingBottom: margen.bottom }]}>
      {enCurso ? <EnMarcha /> : <View style={{ height: 1, backgroundColor: c.linea }} />}
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', height: ALTO_DE_NAV, paddingHorizontal: 4 }}>
        {PESTANAS.map((p) => {
          const aqui = p.cual === pestana;
          return (
            <Toque
              key={p.cual}
              accessibilityRole="tab"
              accessibilityState={{ selected: aqui }}
              onPress={() => navegacion.irA(p.cual)}
              style={estilos.pestana}
            >
              <Icono nombre={p.icono} color={aqui ? c.acentoTexto : c.suave} />
              <Texto papel={aqui ? 'notaFuerte' : 'nota'} color={aqui ? 'acentoTexto' : 'suave'} maxFontSizeMultiplier={1.1} numberOfLines={1} style={{ fontSize: 13, lineHeight: 16 }}>
                {p.nombre}
              </Texto>
            </Toque>
          );
        })}
      </View>
    </View>
  );
}

function EnMarcha() {
  const c = useColores();
  const { enCurso, sesion } = useFoto();
  const { descanso } = sesion;
  const ahora = useAhora(descanso ? 500 : 15_000);
  if (!enCurso) return null;
  const queda = descanso ? Math.ceil((descanso.fin - ahora) / 1000) : null;
  const minutos = Math.floor(segundosEntre(enCurso.comienzo, null) / 60);
  return (
    <Toque dice={`${nombreCorto(enCurso)}, en marcha. Volver al entreno`} onPress={abrirEntreno} style={[estilos.marcha, { backgroundColor: c.acento }]}>
      <View style={{ flex: 1 }}>
        <Texto papel="fuerte" color="tintaAcento" numberOfLines={1} maxFontSizeMultiplier={1.1}>{nombreCorto(enCurso)}</Texto>
        <Texto papel="nota" color="tintaAcento" numberOfLines={1} maxFontSizeMultiplier={1.1}>
          {queda === null ? `En marcha, ${minutos} min` : queda > 0 ? 'Descansando' : 'Descanso terminado'}
        </Texto>
      </View>
      {queda !== null ? (
        <Texto papel="cifra" color="tintaAcento" maxFontSizeMultiplier={1} style={{ fontSize: 32 }}>{queda > 0 ? cuentaAtras(queda) : '¡Ya!'}</Texto>
      ) : null}
      <Icono nombre="arriba" color={c.tintaAcento} grosor={2.6} />
    </Toque>
  );
}

const estilos = StyleSheet.create({
  nav: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  pestana: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  marcha: { height: ALTO_DE_MARCHA, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 },
});
