// Domínios exatos autorizados pelo proprietário; nunca aceita wildcard/substrings.
export async function trackerOrigins(db,pixel){
 let extra=[];
 try{extra=(await db.prepare('SELECT origin FROM tracking_pixel_origins WHERE pixel_id=?').bind(pixel.id).all()).results||[];}
 catch(e){if(!/no such table.*tracking_pixel_origins/i.test(String(e.message)))throw e;}
 return [...new Set([pixel.origin,...extra.map(r=>r.origin)])];
}
export async function allowedTrackerOrigin(db,pixel,origin){return (await trackerOrigins(db,pixel)).includes(origin);}
