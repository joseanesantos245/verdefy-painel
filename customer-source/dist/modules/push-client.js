// Keep the browser subscription and server registry in sync after expiry/removal.
export async function syncPush({registration,api,id,publicKey,allowCreate=false}){
 const sw=await registration;if(!sw)throw Error('Não foi possível registrar o aplicativo. Atualize a página.');
 let sub=await sw.pushManager.getSubscription();
 if(sub?.expirationTime&&sub.expirationTime<=Date.now()){await sub.unsubscribe();sub=null;}
 if(!sub){
  if(!allowCreate)return false;
  const key=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  sub=await sw.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
 }
 await api({action:'subscribe',id,subscription:sub.toJSON()});return true;
}
