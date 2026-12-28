/**
 * Qué cuenta para saber si una actualización sirve para el instalador que hay puesto en el móvil.
 *
 * De todo esto sale una huella. Mientras no cambie, las versiones nuevas llegan solas; si cambia,
 * hay que instalar otra vez. Por eso se quita lo que no toca nada de Android —los guiones de
 * `package.json` y de qué cambio sale la versión, que es distinto en cada una— y se añade lo que sí y
 * la herramienta no ve: el icono de los avisos.
 *
 * @type {import('expo/fingerprint').Config}
 */
module.exports = {
  sourceSkips: [
    /* Los que ya vienen puestos de serie… */
    'PackageJsonAndroidAndIosScriptsIfNotContainRun',
    'ExpoConfigVersions',
    'ExpoConfigRuntimeVersionIfString',
    'EasJson',
    'Easignore',
    'AutolinkingConfigPaths',
    /* …y los nuestros. */
    'PackageJsonScriptsAll',
    'ExpoConfigExtraSection',
  ],
  extraSources: [{ type: 'file', filePath: 'assets/aviso.png', reasons: ['el icono de los avisos'] }],
};
