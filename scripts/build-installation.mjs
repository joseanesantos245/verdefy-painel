import {build} from 'esbuild';
import {writeFile} from 'node:fs/promises';
const result=await build({entryPoints:['services/customer-installation/worker.js'],bundle:true,write:false,
  format:'esm',platform:'browser',target:'es2022',minify:true,legalComments:'inline'});
await writeFile('services/customer-provisioner/runtime.generated.js','export default '+JSON.stringify(result.outputFiles[0].text)+';\n');
console.log('Runtime individual compilado.');
