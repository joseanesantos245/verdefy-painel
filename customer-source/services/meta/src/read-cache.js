// Internal server-side read cache only. Call after authentication and connection lookup.
const allowed=new Set(['accounts','businesses','campaigns','insights','hourly']);
const json=d=>Response.json(d,{headers:{'Cache-Control':'no-store'}});
export async function metaReadCache(request,env,token,load,{store,now=Date.now}={}){
 const url=new URL(request.url),kind=url.pathname.split('/').pop(),ttl=60000;
 if(!token||request.method!=='GET'||!allowed.has(kind))return load();
 let cache=store,key;
 try{
  if(!cache&&typeof caches!=='undefined')cache=await caches.open('verdefy-meta-read-v1');
  const params=new URLSearchParams(url.search);params.delete('fresh');params.sort();
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode([env.META_APP_ID||'',env.CENTRAL_ADMIN_EMAIL||'',env.META_GRAPH_API_VERSION||'v26.0',token,url.pathname,params.toString()].join('\n')));
  key=new Request('https://verdefy-painel.pages.dev/__internal_meta_cache/'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join(''));
  if(cache&&request.headers.get('X-Verdefy-Fresh')!=='1'){
   const hit=await cache.match(key);if(hit){const saved=await hit.json();if(saved.at<=now()&&now()-saved.at<ttl&&Array.isArray(saved.data))return json({data:saved.data,cache:{hit:true,fetchedAt:saved.at,maxAgeSeconds:60}});}
  }
 }catch{cache=null;}
 const response=await load();if(!response.ok)return response;
 const data=await response.clone().json();if(!Array.isArray(data.data))return response;
 const at=now();
 if(cache&&key){try{const body=JSON.stringify({data:data.data,at});if(body.length<=2000000)await cache.put(key,new Response(body,{headers:{'Content-Type':'application/json','Cache-Control':'max-age=60'}}));}catch{/* Cache failure must not block live reads. */}}
 return json({...data,cache:{hit:false,fetchedAt:at,maxAgeSeconds:60}});
}
