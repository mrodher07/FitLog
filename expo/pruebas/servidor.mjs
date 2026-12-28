/**
 * Un servidor de actualizaciones de mentira, que contesta como el de Expo.
 *
 * Sirve para comprobar en un Android de verdad que una versión nueva llega sola, sin necesitar una
 * cuenta y sin mandar nada a nadie. Lee lo que deja `expo export` y lo ofrece con el mismo
 * protocolo (https://docs.expo.dev/technical-specs/expo-updates-1/).
 */

import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, normalize } from 'node:path';

const resumen = (datos) => createHash('sha256').update(datos).digest('base64url');
const nombreDe = (datos) => createHash('md5').update(datos).digest('hex');

export function abrirServidor(puerto) {
  /** Lo que se ofrece ahora mismo. Sin nada, contesta que no hay novedades. */
  let actual = null;
  const preguntas = [];

  const servidor = createServer((pregunta, respuesta) => {
    const ruta = new URL(pregunta.url, `http://${pregunta.headers.host}`).pathname;
    preguntas.push(ruta);
    respuesta.setHeader('expo-protocol-version', '1');
    respuesta.setHeader('expo-sfv-version', '0');
    respuesta.setHeader('cache-control', 'private, max-age=0');
    if (ruta === '/manifiesto') {
      if (!actual) return respuesta.writeHead(204).end();
      respuesta.setHeader('content-type', 'application/expo+json; charset=utf-8');
      return respuesta.end(JSON.stringify(manifiesto(actual, `http://${pregunta.headers.host}`, pregunta.headers['expo-runtime-version'])));
    }
    try {
      respuesta.end(readFileSync(join(actual.carpeta, normalize(ruta))));
    } catch {
      respuesta.writeHead(404).end();
    }
  });
  servidor.listen(puerto, '0.0.0.0');

  return {
    /** Pone a disposición lo exportado en una carpeta, como si se acabara de publicar desde ese cambio. */
    publicar(carpeta, version) {
      actual = { carpeta, version, id: randomUUID(), cuando: new Date().toISOString() };
    },
    preguntas,
    cerrar: () => servidor.close(),
  };
}

function manifiesto({ carpeta, version, id, cuando }, origen, base) {
  const { bundle, assets } = JSON.parse(readFileSync(join(carpeta, 'metadata.json'), 'utf8')).fileMetadata.android;
  const pieza = (ruta, resto) => {
    const datos = readFileSync(join(carpeta, ruta));
    return { hash: resumen(datos), key: nombreDe(datos), url: `${origen}/${ruta}`, ...resto };
  };
  return {
    id,
    createdAt: cuando,
    runtimeVersion: base,
    launchAsset: pieza(bundle, { contentType: 'application/javascript' }),
    assets: assets.map((a) => pieza(a.path, { contentType: 'application/octet-stream', fileExtension: `.${a.ext}` })),
    metadata: {},
    /* Expo manda aquí `app.json` entero. */
    extra: { expoClient: { extra: { version } } },
  };
}
