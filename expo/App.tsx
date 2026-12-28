/** La aplicación entera: abre los datos, pone los colores y reparte la pantalla. */

import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { setBackgroundColorAsync } from 'expo-system-ui';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Appearance, AppState, View } from 'react-native';
import { initialWindowMetrics, SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CLARO, OSCURO } from '@/diseno/colores';
import { ARCHIVOS_DE_LETRA } from '@/diseno/letras';
import { Tema } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { useAvisoDeDescanso } from '@/estado/avisoDeDescanso';
import { estado, useFoto } from '@/estado/usar';
import { ContextoDeVersion } from '@/estado/version';
import { sigueEntrenando } from '@/motor/sesion';
import { Capas, useSitio } from '@/navegacion/Capas';
import { Ejercicios } from '@/pantallas/ejercicios/Ejercicios';
import { Entrenar } from '@/pantallas/Entrenar';
import { abrirEntreno } from '@/pantallas/entreno/Entreno';
import { ALTO_DE_MARCHA, ALTO_DE_NAV, Nav } from '@/pantallas/Nav';
import { Abajo } from '@/pantallas/Pantalla';
import { Progreso } from '@/pantallas/progreso/Progreso';
import { Red } from '@/pantallas/Red';
import { Rutinas } from '@/pantallas/rutinas/Rutinas';
import { Semana } from '@/pantallas/semana/Semana';
import { Avisos, decir } from '@/piezas/avisos';
import { Boton, guardarLoEscrito } from '@/piezas/controles';
import { useHoy } from '@/piezas/tiempo';
import { useVersion } from '@/sistema/actualizaciones';
import { haCaido } from '@/sistema/caidas';

void SplashScreen.preventAutoHideAsync().catch(() => {});

const PESTANAS = { semana: Semana, entrenar: Entrenar, ejercicios: Ejercicios, rutinas: Rutinas, progreso: Progreso };

/** Todo al disco, también lo que se esté escribiendo en un campo sin haber salido de él. */
const guardarTodo = () => {
  guardarLoEscrito();
  return estado.guardarYa();
};

export default function App() {
  const { cargando, datos } = useFoto();
  const [fallo, setFallo] = useState(false);
  const [letras, falloDeLetras] = useFonts(ARCHIVOS_DE_LETRA);
  const oscuro = datos.ajustes.tema === 'oscuro';
  const { fondo } = oscuro ? OSCURO : CLARO;

  const abrir = useCallback(() => {
    setFallo(false);
    estado.abrir().catch(() => setFallo(true));
  }, []);
  useEffect(abrir, [abrir]);

  /* Al irse al fondo, Android puede llevarse la aplicación en cualquier momento: se guarda ya. */
  useEffect(() => {
    const escucha = AppState.addEventListener('change', (e) => {
      if (e !== 'active') void guardarTodo();
    });
    return () => escucha.remove();
  }, []);

  const lista = (letras || falloDeLetras !== null) && (!cargando || fallo);
  useEffect(() => {
    if (lista) void SplashScreen.hideAsync().catch(() => {});
  }, [lista]);
  useEffect(() => {
    if (cargando) return;
    /* Para que las barras del sistema vayan a juego. En el navegador de pruebas no existe. */
    Appearance.setColorScheme?.(oscuro ? 'dark' : 'light');
    void setBackgroundColorAsync(fondo).catch(() => {});
  }, [cargando, oscuro, fondo]);

  if (!lista || haCaido()) return null;
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <Tema oscuro={oscuro}>
        <StatusBar style={oscuro ? 'light' : 'dark'} />
        <View style={{ flex: 1, backgroundColor: fondo }}>
          {fallo ? <NoAbre alReintentar={abrir} /> : <Red><Dentro /></Red>}
        </View>
      </Tema>
    </SafeAreaProvider>
  );
}

function Dentro() {
  const { enCurso } = useFoto();
  const { pestana } = useSitio();
  const margen = useSafeAreaInsets();
  const version = useVersion(guardarTodo, enCurso !== null);
  useAvisoDeDescanso();
  /* Con el día nuevo se pinta todo otra vez: lo que era de «hoy» pasa a ser de «ayer». */
  useHoy();
  useLayoutEffect(() => {
    if (sigueEntrenando(estado.leer().enCurso)) abrirEntreno();
  }, []);

  const { estado: como, aplicar } = version;
  useEffect(() => {
    if (como === 'lista' && !estado.leer().enCurso) decir('Hay una versión nueva', { nombre: 'Ponerla', alTocar: () => void aplicar() });
  }, [como, aplicar]);

  const Pestana = PESTANAS[pestana];
  const abajo = ALTO_DE_NAV + margen.bottom + (enCurso ? ALTO_DE_MARCHA : 0);
  return (
    <ContextoDeVersion value={version}>
      <Abajo value={abajo}>
        <Capas>
          <Pestana key={pestana} />
          <Nav />
        </Capas>
        <Avisos abajo={abajo} />
      </Abajo>
    </ContextoDeVersion>
  );
}

/** Si los datos no se pueden leer no se sigue: seguir sería empezar a escribir encima de ellos. */
function NoAbre({ alReintentar }: { alReintentar: () => void }) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 28, gap: 16 }}>
      <Texto papel="pagina">No consigo abrir tus datos</Texto>
      <Texto color="suave">Siguen en el móvil: no he tocado nada. Prueba otra vez, y si no, reinicia el móvil.</Texto>
      <Boton texto="Probar otra vez" tono="principal" grande onPress={alReintentar} />
    </View>
  );
}
