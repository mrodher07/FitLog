/** Las rutinas, con la que se sigue arriba. */

import { View } from 'react-native';
import { rutinaVacia } from '@comun/motor/rutinas';
import { Icono } from '@/diseno/iconos';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { estado, useFoto } from '@/estado/usar';
import { loQueToca } from '@/motor/plan';
import { contar } from '@/motor/numeros';
import { Boton, BotonDeIcono, Toque } from '@/piezas/controles';
import { Pantalla } from '../Pantalla';
import { abrirRutina } from './Rutina';

const crear = () => {
  const rutina = rutinaVacia();
  estado.guardarRutina(rutina, true);
  abrirRutina(rutina.id);
};

export function Rutinas() {
  const c = useColores();
  const { datos, hechos } = useFoto();
  const toca = loQueToca(datos.rutinas, hechos);
  return (
    <Pantalla titulo="Rutinas" acciones={<BotonDeIcono icono="mas" dice="Crear una rutina" fondo onPress={crear} />}>
      {datos.rutinas.length === 0 ? (
        <View style={{ gap: 18, paddingTop: 24 }}>
          <Texto color="suave">
            Una rutina guarda qué ejercicios haces cada día, con sus series y su peso. Al empezar a entrenar ya lo tienes puesto.
          </Texto>
          <Boton texto="Crear la primera" tono="principal" grande onPress={crear} />
          <Texto papel="nota" color="suave">
            También puedes sacarla de un entreno que ya hayas hecho: ábrelo desde el historial y toca «Guardar como rutina».
          </Texto>
        </View>
      ) : (
        <View style={{ gap: 12, paddingTop: 8 }}>
          {datos.rutinas.map((r) => (
            <Toque key={r.id} onPress={() => abrirRutina(r.id)} style={{ backgroundColor: c.panel, borderRadius: 16, padding: 18, gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Texto papel="titulo" numberOfLines={2} style={{ flex: 1, fontSize: 25, lineHeight: 29 }}>{r.nombre}</Texto>
                {r.favorita ? <Icono nombre="estrella" color={c.aviso} relleno lado={22} /> : null}
              </View>
              {r.descripcion ? <Texto papel="nota" color="suave" numberOfLines={2}>{r.descripcion}</Texto> : null}
              <View style={{ gap: 7 }}>
                {r.dias.map((d) => {
                  const esEl = toca?.dia.id === d.id && toca.rutina.id === r.id;
                  return (
                    <View key={d.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'baseline' }}>
                      <Texto papel={esEl ? 'fuerte' : 'cuerpo'} numberOfLines={1} style={{ flex: 1 }}>{d.nombre}</Texto>
                      <Texto papel={esEl ? 'notaFuerte' : 'nota'} color={esEl ? 'acentoTexto' : 'suave'}>
                        {esEl ? 'Es el que toca' : contar(d.ejercicios.length, 'ejercicio', 'ejercicios', 'vacío')}
                      </Texto>
                    </View>
                  );
                })}
              </View>
            </Toque>
          ))}
        </View>
      )}
    </Pantalla>
  );
}
