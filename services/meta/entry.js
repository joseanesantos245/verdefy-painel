import legacy from './src/worker.js';
export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (!path.startsWith('/api/central-meta/')) return new Response('Not found', {status:404});
    const adRules=path==='/api/central-meta/ad-rules'||path.startsWith('/api/central-meta/ad-rules/');
    if (request.method !== 'GET' && !(request.method === 'POST' && path === '/api/central-meta/campaign-update') && !(adRules && ['POST','PUT','DELETE'].includes(request.method))) return Response.json({message:'Conexão somente para consulta.'},{status:405});
    return legacy.fetch(request, env, ctx);
  }
};
