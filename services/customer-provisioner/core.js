const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const handleFormat = /^[a-f0-9]{32}$/;
const reply = (body, status = 200) => Response.json(body, {status, headers:{'Cache-Control':'no-store'}});
const pending = (stage, status = 202) => reply({ready:false, stage}, status);
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');

export async function installationSecrets(origin) {
  const pair = await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const key = await crypto.subtle.exportKey('jwk',pair.privateKey);
  const publicKey = b64(new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey)));
  return {VAPID_PUBLIC_KEY:publicKey,
    WEB_PUSH_VAPID:JSON.stringify({subject:origin,publicKey,privateKey:key.d}),
    META_TOKEN_ENCRYPTION_KEY:Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('')};
}

export async function initialize(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS installations(owner TEXT PRIMARY KEY,handle TEXT NOT NULL UNIQUE,
      database_id TEXT,stage TEXT NOT NULL DEFAULT 'database',retry_at INTEGER NOT NULL DEFAULT 0,updated_at INTEGER NOT NULL)`),
    db.prepare('CREATE TABLE IF NOT EXISTS provision_lock(id INTEGER PRIMARY KEY CHECK(id=1),token TEXT NOT NULL,until_at INTEGER NOT NULL)'),
  ]);
}

function cloudflare(env, transport) {
  return async (path, method='GET', body) => {
    const form = body instanceof FormData;
    const response = await transport('https://api.cloudflare.com/client/v4/accounts/'+env.CF_ACCOUNT_ID+path,{
      method,headers:{Authorization:'Bearer '+env.CF_API_TOKEN,...(form?{}:{'Content-Type':'application/json'})},
      body:body===undefined?undefined:form?body:JSON.stringify(body),redirect:'manual',signal:AbortSignal.timeout(15000)});
    const data = await response.json().catch(()=>({}));
    if(!response.ok || !data.success) throw Error('CLOUDFLARE_'+response.status);
    return data.result;
  };
}

async function acquire(db) {
  const token=crypto.randomUUID(),now=Date.now();
  const row=await db.prepare(`INSERT INTO provision_lock(id,token,until_at) VALUES(1,?,?)
    ON CONFLICT(id) DO UPDATE SET token=excluded.token,until_at=excluded.until_at
    WHERE provision_lock.until_at<=? RETURNING token`).bind(token,now+120000,now).first();
  return row?.token===token?token:null;
}

async function step(env,row,source,api) {
  const script='verdefy-customer-'+row.handle,path='/workers/scripts/'+script;
  if(row.stage==='database') {
    const name='verdefy-customer-'+row.owner.replaceAll('-','');
    const list=await api('/d1/database?name='+encodeURIComponent(name));
    const exact=list.filter(d=>d.name===name);
    if(exact.length>1)throw Error('DUPLICATE_DATABASE');
    const database=exact[0]||await api('/d1/database','POST',{name});
    if(!uuid.test(database.uuid||''))throw Error('INVALID_DATABASE');
    await env.REGISTRY.prepare("UPDATE installations SET database_id=?,stage='worker',updated_at=? WHERE owner=?")
      .bind(database.uuid,Date.now(),row.owner).run();
  } else if(row.stage==='worker') {
    // Recover a timed-out upload without rotating the installation's keys.
    let settings;
    try { settings=await api(path+'/settings'); } catch(e) { if(e.message!=='CLOUDFLARE_404')throw e; }
    if(settings) {
      const owner=settings.bindings.find(b=>b.name==='CUSTOMER_OWNER');
      const database=settings.bindings.find(b=>b.name==='DB');
      if(owner?.text!==row.owner || database?.id!==row.database_id)throw Error('RESOURCE_MISMATCH');
    } else {
      const secrets=await installationSecrets(env.PORTAL_ORIGIN);
      const vars={CUSTOMER_OWNER:row.owner,PORTAL_ORIGIN:env.PORTAL_ORIGIN,
        PUBLIC_RECEIVER:env.PORTAL_ORIGIN+'/r/'+row.handle,...secrets};
      for(const key of ['META_APP_ID','META_LOGIN_CONFIG_ID','META_APP_SECRET'])if(env[key])vars[key]=env[key];
      const bindings=[{name:'DB',type:'d1',id:row.database_id},...Object.entries(vars).map(([name,text])=>
        ({name,text,type:['WEB_PUSH_VAPID','META_TOKEN_ENCRYPTION_KEY','META_APP_SECRET'].includes(name)?'secret_text':'plain_text'}))];
      const form=new FormData();
      form.append('metadata',new Blob([JSON.stringify({main_module:'worker.js',compatibility_date:'2026-11-20',bindings,
        observability:{enabled:true,redact_query_string:true,logs:{enabled:true,invocation_logs:false},traces:{enabled:false}},
        annotations:{'workers/message':'Automatic isolated customer installation'}})],{type:'application/json'}));
      form.append('worker.js',new Blob([source],{type:'application/javascript+module'}),'worker.js');
      await api(path,'PUT',form);
    }
    await env.REGISTRY.prepare("UPDATE installations SET stage='triggers',updated_at=? WHERE owner=?").bind(Date.now(),row.owner).run();
  } else if(row.stage==='triggers') {
    await api(path+'/subdomain','POST',{enabled:false,previews_enabled:false});
    await api(path+'/schedules','PUT',[{cron:'* * * * *'}]);
    await env.REGISTRY.prepare("UPDATE installations SET stage='binding',updated_at=? WHERE owner=?").bind(Date.now(),row.owner).run();
  } else if(row.stage==='binding') {
    const router='/workers/scripts/'+env.PROVISIONER_NAME;
    const settings=await api(router+'/settings');
    const name='INSTALLATION_'+row.handle;
    const existing=settings.bindings.find(b=>b.name===name);
    if(existing && (existing.type!=='service'||existing.service!==script))throw Error('RESOURCE_MISMATCH');
    if(!existing) {
      // Inherit every existing binding, including secrets and other customers.
      const bindings=settings.bindings.map(b=>({name:b.name,type:'inherit'}));
      bindings.push({name,type:'service',service:script});
      const form=new FormData();form.append('settings',new Blob([JSON.stringify({bindings})],{type:'application/json'}));
      await api(router+'/settings','PATCH',form);
    }
    await env.REGISTRY.prepare("UPDATE installations SET stage='ready',updated_at=? WHERE owner=?").bind(Date.now(),row.owner).run();
  }
}

export async function provisioner(request,env,source,transport=fetch) {
  const url=new URL(request.url);
  if(url.origin!=='https://provision.internal')return reply({message:'Acesso restrito.'},401);
  if(!env.REGISTRY)return pending('configuration',503);
  await initialize(env.REGISTRY);
  const owner=request.headers.get('X-Verdefy-Customer');
  if(url.pathname.startsWith('/public/')) {
    const match=/^\/public\/([a-f0-9]{32})(\/tracker\.js|\/v1\/(?:events|sales|connection|asaas\/[a-f0-9-]{36}))$/.exec(url.pathname);
    if(!match)return reply({message:'Rota inválida.'},404);
    const row=await env.REGISTRY.prepare("SELECT * FROM installations WHERE handle=? AND stage='ready'").bind(match[1]).first();
    const binding=row&&env['INSTALLATION_'+row.handle];
    if(!binding)return reply({message:'Instalação indisponível.'},404);
    const headers=new Headers();
    for(const key of ['Authorization','Content-Type','Origin','User-Agent','CF-Connecting-IP','asaas-access-token']) {
      const value=request.headers.get(key);if(value)headers.set(key,value);
    }
    return binding.fetch(new Request(env.PORTAL_ORIGIN+match[2]+url.search,{method:request.method,headers,body:request.body,duplex:'half'}));
  }
  if(!uuid.test(owner||''))return reply({message:'Sessão inválida.'},401);
  let row=await env.REGISTRY.prepare('SELECT * FROM installations WHERE owner=?').bind(owner).first();
  if(url.pathname.startsWith('/private/')) {
    const binding=row?.stage==='ready'&&env['INSTALLATION_'+row.handle];
    if(!binding)return pending('preparing',503);
    return binding.fetch(new Request('https://installation.internal/'+url.pathname.slice(9)+url.search,{
      method:request.method,headers:{'X-Verdefy-Customer':owner,'Content-Type':'application/json',Origin:'https://installation.internal',
        ...(request.headers.has('X-Verdefy-Session')?{'X-Verdefy-Session':request.headers.get('X-Verdefy-Session')}:{})},
      body:request.body,duplex:'half'}));
  }
  if(url.pathname==='/resolve'&&request.method==='GET')return row?.stage==='ready'&&env['INSTALLATION_'+row.handle]
    ?reply({ready:true,handle:row.handle}):pending(row?.stage||'not-started');
  if(url.pathname!=='/ensure'||request.method!=='POST')return reply({message:'Rota inválida.'},404);
  if(row?.stage==='ready')return env['INSTALLATION_'+row.handle]?reply({ready:true,handle:row.handle}):pending('propagating');
  if(!env.CF_API_TOKEN||!env.CF_ACCOUNT_ID||!env.PROVISIONER_NAME)return pending('configuration',503);
  const lock=await acquire(env.REGISTRY);if(!lock)return pending('busy');
  try {
    row=await env.REGISTRY.prepare('SELECT * FROM installations WHERE owner=?').bind(owner).first();
    if(!row) {
      const count=await env.REGISTRY.prepare('SELECT count(*) AS total FROM installations').first();
      if(count.total>=Number(env.MAX_INSTALLATIONS||5))return pending('capacity',503);
      await env.REGISTRY.prepare('INSERT INTO installations(owner,handle,updated_at) VALUES(?,?,?)')
        .bind(owner,crypto.randomUUID().replaceAll('-',''),Date.now()).run();
      row=await env.REGISTRY.prepare('SELECT * FROM installations WHERE owner=?').bind(owner).first();
    }
    if(row.retry_at>Date.now())return pending('retry');
    if(row.stage!=='ready')await step(env,row,source,cloudflare(env,transport));
    const latest=await env.REGISTRY.prepare('SELECT * FROM installations WHERE owner=?').bind(owner).first();
    return latest.stage==='ready'&&env['INSTALLATION_'+latest.handle]?reply({ready:true,handle:latest.handle}):pending(latest.stage);
  } catch {
    await env.REGISTRY.prepare('UPDATE installations SET retry_at=?,updated_at=? WHERE owner=?').bind(Date.now()+30000,Date.now(),owner).run();
    return pending('retry',503);
  } finally {
    await env.REGISTRY.prepare('DELETE FROM provision_lock WHERE id=1 AND token=?').bind(lock).run();
  }
}
