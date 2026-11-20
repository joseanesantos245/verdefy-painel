import {initialize} from '../customer-provisioner/core.js';
import installation from '../customer-installation/worker.js';

// The installation only uses this subset of D1. Batches must roll back together.
function database(storage) {
  function prepare(query, args = []) {
    function execute() {
      const cursor = storage.sql.exec(query, ...args);
      const results = cursor.toArray();
      const changes = storage.sql.exec('SELECT changes() AS n').one().n;
      return {results, success:true, meta:{changes}};
    }
    return {bind:(...values)=>prepare(query, values), run:execute, all:execute,
      first:()=>execute().results[0] ?? null};
  }
  return {prepare, batch:statements=>storage.transactionSync(()=>statements.map(s=>s.run()))};
}

export class CustomerSpace {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.db = database(ctx.storage);
  }
  async settings() {
    const identity = await this.ctx.storage.get('identity');
    return {...this.env, ...identity, DB:this.db};
  }
  async fetch(request) {
    const owner = request.headers.get('X-Space-Owner');
    const receiver = request.headers.get('X-Space-Receiver');
    if (!owner || !receiver) return new Response(null,{status:403});
    const identity = await this.ctx.storage.get('identity');
    if (identity && (identity.CUSTOMER_OWNER !== owner || identity.PUBLIC_RECEIVER !== receiver))
      return new Response(null,{status:403});
    if (!identity) await this.ctx.storage.put('identity',{CUSTOMER_OWNER:owner,PUBLIC_RECEIVER:receiver});
    if (await this.ctx.storage.getAlarm() === null) await this.ctx.storage.setAlarm(Date.now()+60000);
    return installation.fetch(request,await this.settings(),this.ctx);
  }
  async alarm() {
    await this.ctx.storage.setAlarm(Date.now()+60000);
    await installation.scheduled({},await this.settings(),this.ctx);
  }
}

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const reply = (value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
export default {
  async fetch(request,env) {
    const url = new URL(request.url);
    if (url.origin !== 'https://provision.internal') return reply({},403);
    const publicRoute = /^\/public\/([a-f0-9]{32})(\/tracker\.js|\/v1\/(?:sales|events|connection|asaas\/[a-f0-9-]{36}))$/.exec(url.pathname);
    const owner = request.headers.get('X-Verdefy-Customer');
    if (!publicRoute && !uuid.test(owner || '')) return reply({},401);
    const lookup = publicRoute ? 'handle' : 'owner';
    const key = publicRoute ? publicRoute[1] : owner;
    const registry = env.REGISTRY;
    await registry.prepare('CREATE TABLE IF NOT EXISTS shared_spaces(owner TEXT PRIMARY KEY,handle TEXT UNIQUE NOT NULL)').run();
    const select = registry.prepare('SELECT owner,handle FROM shared_spaces WHERE '+lookup+'=?').bind(key);
    let row = await select.first();
    if (!row) {
      await initialize(registry);
      const legacy = await registry.prepare('SELECT owner FROM installations WHERE '+lookup+'=?').bind(key).first();
      if (legacy) return env.LEGACY.fetch(request);
      if (publicRoute) return reply({},404);
      if (url.pathname !== '/ensure' || request.method !== 'POST') return reply({ready:false,stage:'not-started'},202);
      await registry.prepare('INSERT INTO shared_spaces(owner,handle) VALUES(?,?) ON CONFLICT(owner) DO NOTHING')
        .bind(owner,crypto.randomUUID().replaceAll('-','')).run();
      row = await select.first();
    }
    if (!publicRoute && (url.pathname === '/ensure' && request.method === 'POST' || url.pathname === '/resolve' && request.method === 'GET'))
      return reply({ready:true,handle:row.handle});
    if (!publicRoute && !url.pathname.startsWith('/private/')) return reply({},404);
    const destination = publicRoute ? env.PORTAL_ORIGIN+publicRoute[2] : 'https://installation.internal/'+url.pathname.slice(9);
    const forwarded = new Request(destination+url.search,request);
    forwarded.headers.set('X-Space-Owner',row.owner);
    forwarded.headers.set('X-Space-Receiver',env.PORTAL_ORIGIN+'/r/'+row.handle);
    return env.SPACES.get(env.SPACES.idFromName(row.owner)).fetch(forwarded);
  }
};

