/** Share an in-flight optional feature load, cache success and allow retries on rejection.
 * No work is started until the returned loader is invoked. Native ESM may cache
 * evaluation failures; retrying the loader does not promise network recovery.
 * @template T
 * @param {()=>Promise<T>} importer
 * @returns {()=>Promise<T>}
 */
export function lazyModule(importer){
  /** @type {Promise<T>|undefined} */
  let pending;
  return ()=>pending??=(Promise.resolve().then(importer).catch(error=>{pending=undefined;throw error;}));
}
