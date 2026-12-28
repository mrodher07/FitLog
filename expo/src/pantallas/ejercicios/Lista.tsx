/** El catálogo con su buscador y sus filtros. Sirve para mirarlo y para elegir de él. */

import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import { FlatList, Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { coincide, EQUIPOS, GRUPOS, type Ejercicio, type Equipo, type Grupo } from '@comun/datos/ejercicios';
import { serieCuenta, type Entreno } from '@comun/motor/entreno';
import { Icono } from '@/diseno/iconos';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { useFoto } from '@/estado/usar';
import { contar } from '@/motor/numeros';
import { Campo, Ficha, Toque } from '@/piezas/controles';

/** Cuántas veces se ha hecho cada uno, contando una por entreno. */
export function vecesDeCada(entrenos: Entreno[]): Map<string, number> {
  const veces = new Map<string, number>();
  for (const e of entrenos) {
    const ids = new Set(e.ejercicios.filter((l) => l.series.some(serieCuenta)).map((l) => l.ejercicioId));
    for (const id of ids) veces.set(id, (veces.get(id) ?? 0) + 1);
  }
  return veces;
}

export const enMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function ListaDeEjercicios({
  elegidos,
  alTocar,
  cabecera,
  abajo,
}: {
  /** Si se está eligiendo, los que ya están marcados. */
  elegidos?: string[];
  alTocar: (ejercicio: Ejercicio) => void;
  cabecera?: ReactNode;
  /** Hueco para lo que haya encima de la lista por abajo. */
  abajo: number;
}) {
  const c = useColores();
  const { catalogo, hechos } = useFoto();
  const [busqueda, setBusqueda] = useState('');
  const [grupo, setGrupo] = useState<Grupo | null>(null);
  const [equipo, setEquipo] = useState<Equipo | null>(null);
  const [soloHechos, setSoloHechos] = useState(false);
  /* Las letras salen al momento aunque filtrar trescientos vaya un paso por detrás. */
  const buscado = useDeferredValue(busqueda);
  const veces = useMemo(() => vecesDeCada(hechos), [hechos]);

  const lista = useMemo(() => {
    const cumplen = catalogo.filter(
      (e) =>
        (!grupo || e.grupo === grupo) && (!equipo || e.equipo === equipo)
        && (!soloHechos || veces.has(e.id)) && coincide(e, buscado),
    );
    /* Lo que uno hace de verdad, primero. El resto, en el orden del catálogo. */
    return cumplen.sort((a, b) => (veces.get(b.id) ?? 0) - (veces.get(a.id) ?? 0));
  }, [catalogo, grupo, equipo, soloHechos, buscado, veces]);

  const filtros = grupo !== null || equipo !== null || soloHechos || busqueda !== '';
  return (
    <FlatList
      data={lista}
      keyExtractor={(e) => e.id}
      keyboardShouldPersistTaps="handled"
      onScrollBeginDrag={Keyboard.dismiss}
      initialNumToRender={14}
      contentContainerStyle={{ paddingBottom: abajo }}
      ListHeaderComponent={
        <View style={{ gap: 12, paddingTop: 2, paddingBottom: 6 }}>
          {cabecera}
          <View style={{ paddingHorizontal: 20 }}>
            <Campo
              valor={busqueda}
              alEscribir={setBusqueda}
              placeholder="Buscar ejercicio"
              accessibilityLabel="Buscar ejercicio"
              autoCorrect={false}
              returnKeyType="search"
              style={{ paddingLeft: 46 }}
            />
            <View pointerEvents="none" style={estilos.lupa}><Icono nombre="buscar" color={c.suave} lado={21} /></View>
          </View>
          <View style={{ gap: 8 }}>
            <Tira>
              <Ficha texto="Ya hechos" puesta={soloHechos} onPress={() => setSoloHechos(!soloHechos)} />
              {GRUPOS.map((g) => (
                <Ficha key={g} texto={g} puesta={grupo === g} onPress={() => setGrupo(grupo === g ? null : g)} />
              ))}
            </Tira>
            <Tira>
              {EQUIPOS.map((q) => (
                <Ficha key={q} texto={enMayuscula(q)} puesta={equipo === q} onPress={() => setEquipo(equipo === q ? null : q)} />
              ))}
            </Tira>
          </View>
          <View style={estilos.cuantos}>
            <Texto papel="nota" color="suave">{contar(lista.length, 'ejercicio', 'ejercicios', 'Ningún ejercicio')}</Texto>
            {filtros ? (
              <Toque
                hitSlop={12}
                onPress={() => {
                  setBusqueda('');
                  setGrupo(null);
                  setEquipo(null);
                  setSoloHechos(false);
                }}
              >
                <Texto papel="notaFuerte" color="acentoTexto">Quitar filtros</Texto>
              </Toque>
            ) : null}
          </View>
        </View>
      }
      ListEmptyComponent={
        <Texto color="suave" centrado style={{ padding: 32 }}>
          Nada con esos filtros. Prueba con menos letras, o créalo tú con el botón de arriba.
        </Texto>
      }
      renderItem={({ item }) => {
        const n = veces.get(item.id) ?? 0;
        const marcado = elegidos?.includes(item.id) ?? false;
        return (
          <Toque
            onPress={() => alTocar(item)}
            accessibilityState={elegidos ? { selected: marcado } : undefined}
            style={[estilos.ejercicio, { borderColor: c.linea }]}
          >
            <View style={{ flex: 1, gap: 1 }}>
              <Texto numberOfLines={2}>{item.nombre}</Texto>
              <Texto papel="nota" color="suave" numberOfLines={1}>
                {item.grupo} · {item.equipo}{item.unilateral ? ' · un lado cada vez' : ''}{item.propio ? ' · tuyo' : ''}
              </Texto>
            </View>
            {elegidos ? (
              <View style={[estilos.marca, { borderColor: marcado ? c.acento : c.lineaFuerte, backgroundColor: marcado ? c.acento : undefined }]}>
                {marcado ? <Icono nombre="hecho" color={c.tintaAcento} lado={18} grosor={3} /> : null}
              </View>
            ) : n > 0 ? (
              <View style={{ alignItems: 'flex-end' }}>
                <Texto papel="datoCorto">{n}</Texto>
                <Texto papel="nota" color="suave" style={{ fontSize: 12, lineHeight: 14 }}>{n === 1 ? 'vez' : 'veces'}</Texto>
              </View>
            ) : null}
          </Toque>
        );
      }}
    />
  );
}

/** Fichas en una línea que se desplaza de lado y llega hasta el borde. */
export function Tira({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}
    >
      {children}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  lupa: { position: 'absolute', left: 34, top: 0, bottom: 0, justifyContent: 'center' },
  cuantos: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 2 },
  ejercicio: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 66,
    marginHorizontal: 20,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  marca: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
