const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export async function installationStatus(env,user,advance=false) {
  if(env.CUSTOMER_INSTALLATIONS?.[user.id])return {ready:true,handle:env.CUSTOMER_INSTALLATIONS[user.id]};
  if(!env.PROVISIONER||!uuid.test(user.id||''))return {ready:false,stage:'configuration'};
  const response=await env.PROVISIONER.fetch(new Request('https://provision.internal/'+(advance?'ensure':'resolve'),{
    method:advance?'POST':'GET',headers:{'X-Verdefy-Customer':user.id}}));
  const state=await response.json();
  return state.ready===true&&/^[a-f0-9]{32}$/.test(state.handle||'')?{ready:true,handle:state.handle}:
    {ready:false,stage:typeof state.stage==='string'?state.stage:'unavailable'};
}

export async function withInstallation(env,user) {
  if(env.CUSTOMER_INSTALLATIONS?.[user.id])return env;
  const state=await installationStatus(env,user,env.SHARED_CUSTOMERS === "enabled");
  return state.ready?{...env,CUSTOMER_INSTALLATIONS:{...env.CUSTOMER_INSTALLATIONS,[user.id]:state.handle}}:env;
}

