import legacy from './src/worker.js';
export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (!path.startsWith('/api/central-meta/')) return new Response('Not found', {status:404});
    if (request.method !== 'GET' && !(request.method === 'POST' && path === '/api/central-meta/campaign-update')) return Response.json({message:'Conexão somente para consulta.'},{status:405});
    return legacy.fetch(request, env, ctx);
  }
};
