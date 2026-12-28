// Cloudflare Worker entry point.
import { handle, scheduled } from './app.js';

export default {
  async fetch(request, env, ctx) {
    return handle(request, env, ctx);
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(scheduled(env).then((r) => console.log('scheduled run', JSON.stringify(r))));
  }
};
