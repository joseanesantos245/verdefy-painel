const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
export function accessToken(request){return request.headers.get('Cf-Access-Jwt-Assertion')||(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('CF_Authorization='))?.slice(17)||'';}
export async function verifyAccess(request,env){
  try{
    const token=accessToken(request);
    if(!token||token.length>16000||!/^[-a-z0-9]+\.cloudflareaccess\.com$/.test(env.CF_ACCESS_TEAM_DOMAIN||'')||!env.CF_ACCESS_AUD)return false;
    const p=token.split('.');if(p.length!==3)return false;
    const decode=s=>JSON.parse(new TextDecoder().decode(bytes(s))),h=decode(p[0]),c=decode(p[1]),now=Date.now()/1000,issuer='https://'+env.CF_ACCESS_TEAM_DOMAIN;
    if(h.alg!=='RS256'||!h.kid||c.iss!==issuer||!Array.isArray(c.aud)||!c.aud.includes(env.CF_ACCESS_AUD)||!Number.isFinite(c.exp)||c.exp<=now||!Number.isFinite(c.iat)||c.iat>now+60||(c.nbf&&c.nbf>now)||typeof c.email!=='string'||c.email.toLowerCase()!==env.ADMIN_EMAIL?.toLowerCase())return false;
    const response=await fetch(issuer+'/cdn-cgi/access/certs',{signal:AbortSignal.timeout(7000)});if(!response.ok)return false;
    const jwk=(await response.json()).keys?.find(k=>k.kid===h.kid&&k.kty==='RSA');if(!jwk)return false;
    const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,bytes(p[2]),new TextEncoder().encode(p[0]+'.'+p[1]));
  }catch{return false;}
}
