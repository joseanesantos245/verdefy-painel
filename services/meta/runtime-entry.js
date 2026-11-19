import { WorkerEntrypoint } from 'cloudflare:workers';
import { createCapi } from './capi-entry.js';
export { default } from './entry.js';

export class Capi extends WorkerEntrypoint {
  status() { return createCapi(this.env).status(); }
  sendEvent(pixel, event) { return createCapi(this.env).sendEvent(pixel, event); }
}
