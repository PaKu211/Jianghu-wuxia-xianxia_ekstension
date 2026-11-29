// @ts-check
/** Serialize asynchronous writes without retaining the preceding result.
 * Each caller receives its own success/failure; a failed write cannot poison
 * later operations. The queue itself makes no promise of storage atomicity. */
export class SerialQueue {
  /** @type {Promise<void>} */
  #tail=Promise.resolve();
  /** @template T @param {()=>T|PromiseLike<T>} task @returns {Promise<T>} */
  run(task){
    const result=this.#tail.then(()=>task());
    this.#tail=result.then(()=>{},()=>{});
    return result;
  }
}
