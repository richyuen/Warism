// Must pass: the address of the worker's script.
import simWorker from '../worker/entry.ts?worker&url';

export const start = (): Worker => new Worker(simWorker, { type: 'module' });
