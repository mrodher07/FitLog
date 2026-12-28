/**
 * Las versiones nuevas llegan solas.
 *
 * Al abrir, la aplicación mira si hay una versión nueva y la baja por detrás, sin hacer esperar a
 * nadie. Lo que no hace es ponérsela en mitad de algo: cambiar la aplicación debajo de los pies a
 * quien está apuntando una serie es la forma más rápida de perder la confianza. Se pone sola
 * cuando no molesta —al volver tras un buen rato, sin entreno en marcha— y si no, espera a que se
 * toque el aviso o a la próxima vez que se abra.
 *
 * Esto cubre todo lo que es aplicación: pantallas, textos, cálculos, ejercicios. Lo que no puede
 * cambiar es la parte de Android de debajo —permisos, módulos—: para eso hace falta instalar otra
 * vez, y `hayQueInstalar` lo avisa.
 */

import { nativeBuildVersion } from 'expo-application';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';

/** Cuánto tiene que llevar en segundo plano para ponerse la versión nueva sin preguntar. */
const RATO_LARGO = 30 * 60_000;
/** No se mira más de una vez cada tanto, por mucho que se entre y se salga. */
const ENTRE_MIRADAS = 60 * 60_000;

/** Lo que publica GitHub al lado del instalador: su número y para qué parte de Android es. */
const FICHA = 'https://github.com/mrodher07/FitLog/releases/download/expo/version.json';
export const PAGINA_DE_DESCARGA = 'https://github.com/mrodher07/FitLog/releases/tag/expo';

export type EstadoDeVersion = 'apagada' | 'al-dia' | 'buscando' | 'bajando' | 'lista' | 'instalar' | 'error';

export interface Version {
  estado: EstadoDeVersion;
  /** Cuándo se publicó la que se está usando. */
  de: Date | null;
  buscar: () => Promise<void>;
  aplicar: () => Promise<void>;
}

/**
 * Si la parte de Android que hay instalada ya no es la que reciben las versiones nuevas. No basta
 * con que haya un instalador más nuevo: si por debajo es el mismo, las novedades llegan solas y
 * pedir que se instale sería dar trabajo por nada.
 */
async function hayQueInstalar(): Promise<boolean> {
  if (__DEV__) return false;
  try {
    const respuesta = await fetch(FICHA, { cache: 'no-store' });
    if (!respuesta.ok) return false;
    const { numero, base } = (await respuesta.json()) as { numero?: number; base?: string };
    const masNuevo = (numero ?? 0) > Number(nativeBuildVersion ?? Infinity);
    return masNuevo && (!Updates.runtimeVersion || base !== Updates.runtimeVersion);
  } catch {
    /* Sin cobertura no se sabe, y no saberlo no es motivo para dar la lata. */
    return false;
  }
}

/**
 * Si la versión que hay bajada merece ponerse. Con una rota, Expo vuelve solo a la anterior, pero en
 * cada arranque la da otra vez por lista, y ofrecer algo que al tocarlo no hace nada es peor que
 * callarse. Quien se acuerda de las que no llegaron a arrancar es `checkForUpdateAsync`, así que se
 * le pregunta antes de decir nada.
 */
function useSirve(bajada: string | undefined): boolean {
  const [juicio, setJuicio] = useState<{ de: string; sirve: boolean } | null>(null);
  useEffect(() => {
    if (!bajada) return;
    let sigue = true;
    const decidir = (sirve: boolean) => sigue && setJuicio({ de: bajada, sirve });
    Updates.checkForUpdateAsync().then(
      (r) => decidir(r.isAvailable || r.reason !== Updates.UpdateCheckResultNotAvailableReason.UPDATE_PREVIOUSLY_FAILED),
      () => decidir(true),
    );
    return () => {
      sigue = false;
    };
  }, [bajada]);
  return juicio?.de === bajada && juicio?.sirve === true;
}

/**
 * Con cada instalador se publica también su actualización, y es lo primero que se encuentra la
 * aplicación recién instalada. Es la misma que ya trae: se la queda para la próxima vez que se abra,
 * pero anunciarla como nueva sería mentira. De qué cambio sale cada una lo apunta
 * `publicar/preparar.mjs`.
 */
function esLaMisma(bajada: Updates.Manifest | undefined): boolean {
  const version: unknown = Constants.expoConfig?.extra?.version;
  return version !== undefined && bajada !== undefined && 'extra' in bajada && bajada.extra?.expoClient?.extra?.version === version;
}

/**
 * @param antesDeCambiar Se espera a que termine antes de reiniciar: aquí se vuelca lo pendiente.
 * @param ocupado Si hay un entreno en marcha. Entonces no se cambia nada solo.
 */
export function useVersion(antesDeCambiar: () => Promise<void>, ocupado: boolean): Version {
  const { currentlyRunning, downloadedUpdate, isUpdatePending, isChecking, isDownloading, checkError, downloadError } =
    Updates.useUpdates();
  const bajada = isUpdatePending ? downloadedUpdate?.updateId : undefined;
  const sirve = useSirve(bajada);
  /* La orden de volver a la que trae el instalador no tiene número, y ésa siempre vale. */
  const lista = isUpdatePending && (bajada === undefined || (sirve && !esLaMisma(downloadedUpdate?.manifest)));
  const [instalar, setInstalar] = useState(false);
  const ultimaMirada = useRef(Date.now());
  const alFondo = useRef<number | null>(null);

  const aplicar = useCallback(async () => {
    await antesDeCambiar();
    await Updates.reloadAsync();
  }, [antesDeCambiar]);

  const buscar = useCallback(async () => {
    ultimaMirada.current = Date.now();
    if (!Updates.isEnabled) {
      setInstalar(await hayQueInstalar());
      return;
    }
    try {
      const { isAvailable } = await Updates.checkForUpdateAsync();
      if (isAvailable) await Updates.fetchUpdateAsync();
      else setInstalar(await hayQueInstalar());
    } catch {
      /* Queda en `checkError` o `downloadError`, que es de donde lo lee la pantalla. */
    }
  }, []);

  /* Al abrir ya mira Expo por su cuenta; aquí sólo se comprueba lo que Expo no puede saber. */
  useEffect(() => {
    void hayQueInstalar().then(setInstalar);
  }, []);

  useEffect(() => {
    const escucha = AppState.addEventListener('change', (estado) => {
      if (estado === 'background') {
        alFondo.current = Date.now();
      } else if (estado === 'active') {
        const fuera = alFondo.current === null ? 0 : Date.now() - alFondo.current;
        alFondo.current = null;
        if (lista && !ocupado && fuera >= RATO_LARGO) void aplicar();
        else if (!lista && Date.now() - ultimaMirada.current >= ENTRE_MIRADAS) void buscar();
      }
    });
    return () => escucha.remove();
  }, [lista, ocupado, aplicar, buscar]);

  let estado: EstadoDeVersion = 'al-dia';
  if (!Updates.isEnabled) estado = instalar ? 'instalar' : 'apagada';
  else if (lista) estado = 'lista';
  else if (isDownloading) estado = 'bajando';
  else if (isChecking) estado = 'buscando';
  else if (instalar) estado = 'instalar';
  else if (checkError || downloadError) estado = 'error';

  return { estado, de: currentlyRunning.createdAt ?? null, buscar, aplicar };
}

export const abrirDescarga = () => Linking.openURL(PAGINA_DE_DESCARGA);

/** Empieza de cero, como si se cerrara y se volviera a abrir. Si hay una versión bajada, entra ésa. */
export const reiniciar = () => Updates.reloadAsync();

/**
 * Para cuando una pantalla falla y no se puede seguir: si hay una versión más nueva se la pone en el
 * momento, sin avisar antes. Devuelve si la había; en ese caso la aplicación ya se está reiniciando.
 */
export async function ponerArreglo(): Promise<boolean> {
  if (!Updates.isEnabled) return false;
  const { isAvailable } = await Updates.checkForUpdateAsync();
  if (!isAvailable) return false;
  await Updates.fetchUpdateAsync();
  await reiniciar();
  return true;
}
