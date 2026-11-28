import {provisioner} from './core.js';
import source from './runtime.generated.js';
export default {fetch:(request,env)=>provisioner(request,env,source).catch(()=>
  Response.json({ready:false,stage:'unavailable'},{status:503,headers:{'Cache-Control':'no-store'}}))};
