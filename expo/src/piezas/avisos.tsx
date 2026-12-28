/** Lo que la aplicación dice sin preguntar nada: sale, se lee y se va solo. */

import { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { Toque } from './controles';

interface Aviso {
  texto: string;
  /** Para deshacer o para ir a ver lo que se acaba de hacer. */
  accion?: { nombre: string; alTocar: () => void };
}

let actual: Aviso | null = null;
let espera: ReturnType<typeof setTimeout> | undefined;
const oyentes = new Set<() => void>();
const avisarATodos = () => {
  for (const avisar of oyentes) avisar();
};
const suscribir = (avisar: () => void) => {
  oyentes.add(avisar);
  return () => void oyentes.delete(avisar);
};
const poner = (aviso: Aviso | null) => {
  actual = aviso;
  avisarATodos();
};

export function decir(texto: string, accion?: Aviso['accion']) {
  clearTimeout(espera);
  poner({ texto, accion });
  /* Lo que cuesta leerlo: una frase larga necesita más tiempo que «Copia guardada». */
  espera = setTimeout(() => poner(null), Math.max(accion ? 6000 : 3500, texto.length * 70));
}

/** Lo que ocupan por abajo los botones fijos de cada pantalla abierta. La última es la de delante. */
const huecos: { alto: number }[] = [];

/**
 * Lo llama la pantalla que tenga botones fijos abajo, con lo que miden. Los avisos salen justo
 * encima: tapar durante unos segundos el botón que se va a tocar es pedir que se toque lo que no es.
 */
export function useHuecoDeAvisos(alto: number) {
  const [hueco] = useState(() => ({ alto }));
  useEffect(() => {
    huecos.push(hueco);
    avisarATodos();
    return () => {
      huecos.splice(huecos.indexOf(hueco), 1);
      avisarATodos();
    };
  }, [hueco]);
  useEffect(() => {
    hueco.alto = alto;
    avisarATodos();
  }, [hueco, alto]);
}

export function Avisos({ abajo }: { abajo: number }) {
  const c = useColores();
  const aviso = useSyncExternalStore(suscribir, () => actual, () => actual);
  const leerHueco = () => huecos[huecos.length - 1]?.alto ?? abajo;
  const hueco = useSyncExternalStore(suscribir, leerHueco, leerHueco);
  if (!aviso) return null;
  return (
    <View pointerEvents="box-none" style={[estilos.capa, { bottom: hueco + 12 }]}>
      <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={[estilos.aviso, { backgroundColor: c.texto }]}>
        <Texto papel="notaFuerte" style={{ color: c.fondo, flex: 1, fontSize: 15, lineHeight: 20 }}>{aviso.texto}</Texto>
        {aviso.accion ? (
          <Toque
            hitSlop={12}
            onPress={() => {
              poner(null);
              aviso.accion?.alTocar();
            }}
          >
            <Texto papel="notaFuerte" style={{ color: c.oscuro ? '#456100' : '#A9DC12', fontSize: 15, lineHeight: 20 }}>
              {aviso.accion.nombre}
            </Texto>
          </Toque>
        ) : null}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  capa: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  aviso: { flexDirection: 'row', alignItems: 'center', gap: 16, maxWidth: 520, width: '100%', minHeight: 50, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 14 },
});
