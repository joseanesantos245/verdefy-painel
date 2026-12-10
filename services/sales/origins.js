// Domínios exatos autorizados pelo proprietário; nunca aceita wildcard/substrings.
export async function trackerOrigins(db,pixel){
 let extra=[];
 try{extra=(await db.prepare('SELECT origin FROM tracking_pixel_origins WHERE pixel_id=?').bind(pixel.id).all()).results||[];}
 catch(e){if(!/no such table.*tracking_pixel_origins/i.test(String(e.message)))throw e;}
 return [...new Set([pixel.origin,...extra.map(r=>r.origin)].filter(Boolean))];
}
// Pixel do cadastro simples (tabela tracking_pixel_auto): os primeiros sites HTTPS que enviarem visitas viram os
// domínios dele, até AUTO_LIMIT. Todas as páginas do domínio valem (/oferta, /checkout...). Pixels com domínio
// digitado à mão continuam só com os domínios cadastrados.
export const AUTO_LIMIT=3;
export function claimableOrigin(origin){try{const u=new URL(origin);return u.protocol==='https:'&&u.origin===origin&&!/^(localhost|127\.|\[::1\])/.test(u.hostname)&&!u.hostname.endsWith('.localhost');}catch{return false;}}
async function isAuto(db,id){try{return Boolean(await db.prepare('SELECT 1 AS x FROM tracking_pixel_auto WHERE pixel_id=?').bind(id).first());}catch(e){if(/no such table/i.test(String(e?.message||e)))return false;throw e;}}
export async function allowedTrackerOrigin(db,pixel,origin){
 const known=await trackerOrigins(db,pixel);if(known.includes(origin))return true;
 if(!claimableOrigin(origin)||known.length>=AUTO_LIMIT||!(pixel.origin===''||await isAuto(db,pixel.id)))return false;
 if(!pixel.origin){await db.prepare("UPDATE tracking_pixels SET origin=? WHERE id=? AND origin=''").bind(origin,pixel.id).run();pixel.origin=(await db.prepare('SELECT origin FROM tracking_pixels WHERE id=?').bind(pixel.id).first())?.origin||'';}
 else await db.prepare('INSERT INTO tracking_pixel_origins(pixel_id,origin) SELECT ?,? WHERE (SELECT count(*) FROM tracking_pixel_origins WHERE pixel_id=?)<?').bind(pixel.id,origin,pixel.id,AUTO_LIMIT-1).run();
 return (await trackerOrigins(db,pixel)).includes(origin);
}
