/** Cómo se comporta la aplicación, y dónde están los datos. */

import { nativeApplicationVersion } from 'expo-application';
import { useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { EJERCICIOS } from '@comun/datos/ejercicios';
import { entrenosSinCopia } from '@comun/motor/copias';
import { claveDia, fechaRelativa, type ClaveDia } from '@comun/motor/fechas';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { estado, useFoto } from '@/estado/usar';
import { useVersionActual } from '@/estado/version';
import { cifra, contar } from '@/motor/numeros';
import { textoDeUltimaCopia } from '@/motor/textos';
import { Pagina } from '@/navegacion/Capas';
import { navegacion } from '@/navegacion/pila';
import { decir } from '@/piezas/avisos';
import { Boton, Campo, Interruptor, Selector } from '@/piezas/controles';
import { confirmar } from '@/piezas/pedir';
import { abrirDescarga } from '@/sistema/actualizaciones';
import { pedirPermiso } from '@/sistema/avisos';
import { Descansos } from '../entreno/hojas';
import { enviarCopia, guardarCopia, restaurarCopia } from './copias';

export const abrirAjustes = () => navegacion.abrirPagina('ajustes', <Ajustes />);

function Apartado({ titulo, children }: { titulo: string; children: ReactNode }) {
  const c = useColores();
  return (
    <View style={[estilos.apartado, { borderColor: c.linea }]}>
      <Texto papel="titulo" accessibilityRole="header" style={{ fontSize: 25, lineHeight: 30 }}>{titulo}</Texto>
      {children}
    </View>
  );
}

function Ajustes() {
  const { datos } = useFoto();
  const { ajustes } = datos;
  const sinCopia = entrenosSinCopia(datos.entrenos, ajustes.ultimaCopia);
  return (
    <Pagina titulo="Ajustes">
      <View style={{ gap: 26 }}>
        <View style={{ gap: 18 }}>
          <Campo
            etiqueta="Tu nombre"
            valor={ajustes.nombre}
            placeholder="Para el saludo, nada más"
            maxLength={30}
            alGuardar={(t) => estado.cambiarAjustes({ nombre: t.trim() })}
          />
          <View style={{ gap: 8 }}>
            <Texto papel="notaFuerte" color="suave">Colores</Texto>
            <Selector
              opciones={[{ valor: 'oscuro', nombre: 'Oscuro' }, { valor: 'claro', nombre: 'Claro' }]}
              valor={ajustes.tema}
              alElegir={(tema) => estado.cambiarAjustes({ tema })}
            />
          </View>
        </View>

        <Apartado titulo="Descanso">
          <View style={{ gap: 9, paddingBottom: 6 }}>
            <Texto papel="nota" color="suave">Lo que se pone en los ejercicios nuevos. Cada uno puede llevar el suyo.</Texto>
            <Descansos valor={ajustes.descansoPorDefecto} alElegir={(descansoPorDefecto) => estado.cambiarAjustes({ descansoPorDefecto })} />
          </View>
          <Interruptor
            titulo="A pantalla completa"
            nota="Para leerlo desde el banco. Si no, sale en una tira debajo de las series."
            puesto={ajustes.descansoEnGrande}
            alCambiar={(descansoEnGrande) => estado.cambiarAjustes({ descansoEnGrande })}
          />
          <Interruptor
            titulo="Vibrar al acabar"
            puesto={ajustes.avisoDescanso}
            alCambiar={(avisoDescanso) => estado.cambiarAjustes({ avisoDescanso })}
          />
          <Interruptor
            titulo="Avisar con la pantalla apagada"
            nota="Suena como un aviso del móvil aunque tengas otra aplicación delante."
            puesto={ajustes.avisoConPantallaApagada}
            alCambiar={async (puesto) => {
              if (puesto && !(await pedirPermiso())) {
                decir('Android no me deja avisar. Dame permiso en los ajustes del móvil, en Notificaciones.');
                return;
              }
              estado.cambiarAjustes({ avisoConPantallaApagada: puesto });
            }}
          />
        </Apartado>

        <Apartado titulo="Tus datos">
          <Texto color="suave">
            Todo está en este móvil y en ningún sitio más: no hay cuenta ni servidor. Si lo pierdes o cambias de móvil, lo que te queda es la última copia.
          </Texto>
          <View style={{ gap: 2 }}>
            <Texto papel="fuerte">Última copia: {textoDeUltimaCopia(ajustes.ultimaCopia).toLowerCase()}</Texto>
            <Texto papel="nota" color="suave">
              {sinCopia > 0 ? `${contar(sinCopia, 'entreno', 'entrenos')} sin copiar desde entonces` : 'No hay nada nuevo que copiar'}
            </Texto>
          </View>
          <Boton texto="Guardar una copia" icono="guardar" onPress={() => void guardarCopia()} />
          <Boton texto="Enviarla por otra aplicación" icono="compartir" onPress={() => void enviarCopia()} />
          <Boton texto="Restaurar una copia" icono="copiar" onPress={() => void restaurarCopia()} />
          <Texto papel="nota" color="suave">
            {[
              contar(datos.entrenos.length, 'entreno', 'entrenos', 'ningún entreno'),
              contar(datos.rutinas.length, 'rutina', 'rutinas', 'ninguna rutina'),
              contar(datos.medidas.length, 'medida', 'medidas', 'ninguna medida'),
            ].join(', ')} y {contar(datos.ejercicios.length, 'ejercicio tuyo', 'ejercicios tuyos', 'ningún ejercicio tuyo')}.
            El catálogo trae {cifra(EJERCICIOS.length)}.
          </Texto>
        </Apartado>

        <LaVersion />

        <Boton
          texto="Empezar de cero"
          tono="peligro"
          icono="papelera"
          onPress={() =>
            confirmar({
              titulo: 'Empezar de cero',
              texto: 'Se borran los entrenos, las rutinas, las medidas, los ejercicios que hayas creado y los ajustes. Si no tienes una copia, no hay forma de recuperarlo.',
              si: 'Borrarlo todo',
              alConfirmar: () => {
                void estado.empezarDeCero().then(() => decir('Todo borrado'));
                navegacion.irA('semana');
              },
            })
          }
        />
      </View>
    </Pagina>
  );
}

const ESTADO_DE_VERSION = {
  apagada: 'Esta todavía no se actualiza sola. Cuando haya una que sí, te aviso aquí.',
  'al-dia': 'Tienes la última.',
  buscando: 'Buscando…',
  bajando: 'Bajando la nueva…',
  lista: 'Hay una nueva bajada. Se pone al volver a abrir la aplicación, o ahora si quieres.',
  instalar: 'Hay una versión que hay que instalar a mano: cambia la parte de Android. Tus datos se quedan.',
  /* La aplicación anterior no usaba internet y ésta sí. Android 10 no se da por enterado del
     permiso nuevo hasta que se reinicia el móvil. */
  error: Platform.OS === 'android' && Platform.Version === 29
    ? 'No he podido mirar si hay una nueva. Si la acabas de instalar, reinicia el móvil una vez: Android 10 no le da internet hasta entonces.'
    : 'No he podido mirar si hay una nueva. Puede que no haya cobertura.',
};

/** «de hoy», «de ayer», «del martes», «del 14 de diciembre». */
function deCuando(dia: ClaveDia): string {
  const cuando = fechaRelativa(dia).toLowerCase();
  return /^(hoy|ayer)$/.test(cuando) ? `de ${cuando}` : `del ${cuando}`;
}

function LaVersion() {
  const version = useVersionActual();
  const { enCurso } = useFoto();
  const [mirando, setMirando] = useState(false);
  const { estado: como } = version;
  return (
    <Apartado titulo="Versión">
      <View style={{ gap: 2 }}>
        <Texto papel="fuerte">
          {nativeApplicationVersion ?? '1.0.0'}{version.de ? `, ${deCuando(claveDia(version.de))}` : ''}
        </Texto>
        <Texto papel="nota" color="suave" accessibilityLiveRegion="polite">{ESTADO_DE_VERSION[como]}</Texto>
      </View>
      {como === 'lista' ? (
        <Boton texto={enCurso ? 'Ponerla al terminar el entreno' : 'Ponerla ahora'} tono="principal" disabled={enCurso !== null} onPress={() => void version.aplicar()} />
      ) : como === 'instalar' ? (
        <Boton texto="Descargar" icono="descargar" tono="principal" onPress={() => void abrirDescarga()} />
      ) : como === 'apagada' ? null : (
        <Boton
          texto="Buscar actualización"
          disabled={mirando || como === 'buscando' || como === 'bajando'}
          onPress={() => {
            setMirando(true);
            void version.buscar().finally(() => setMirando(false));
          }}
        />
      )}
    </Apartado>
  );
}

const estilos = StyleSheet.create({ apartado: { gap: 12, borderTopWidth: 1, paddingTop: 22 } });
