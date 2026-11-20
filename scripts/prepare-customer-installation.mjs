import { readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: {
  owner: { type: 'string' }, database: { type: 'string' }, 'database-name': { type: 'string' },
  portal: { type: 'string' }, 'portal-config': { type: 'string' },
} });
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const origin = new URL(values.portal || 'https://invalid.invalid');
if (!uuid.test(values.owner || '') || !uuid.test(values.database || '') ||
    !/^verdefy-customer-[a-z0-9-]+$/.test(values['database-name'] || '') ||
    !values.portal || origin.protocol !== 'https:' || origin.origin !== values.portal)
  throw Error('Informe --owner UUID --database UUID --database-name verdefy-customer-NOME --portal https://DOMINIO.');

const portalTemplate = new URL('../services/customer-auth/wrangler.jsonc', import.meta.url);
const portalOutput = new URL('../services/customer-auth/wrangler.customers.local.json', import.meta.url);
const installationTemplate = new URL('../services/customer-installation/wrangler.example.jsonc', import.meta.url);
const json = async path => JSON.parse(await readFile(path, 'utf8'));
const portal = values['portal-config'] ? await json(values['portal-config']) :
  await json(portalOutput).catch(error => error.code === 'ENOENT' ? json(portalTemplate) : Promise.reject(error));
if (portal.name !== 'verdefy-auth' || portal.main !== 'worker.js' ||
    (portal.vars?.CUSTOMER_ORIGIN && portal.vars.CUSTOMER_ORIGIN !== origin.origin) ||
    portal.vars?.AUTH_PUBLISHABLE_KEY)
  throw Error('Use uma configuração do portal sem credenciais e com o mesmo domínio.');

const owners = portal.vars?.CUSTOMER_INSTALLATIONS ?? {};
const handle = owners[values.owner] ?? randomUUID().replaceAll('-', '');
if (!/^[a-f0-9]{32}$/.test(handle)) throw Error('Identificador de instalação inválido.');
const binding = 'INSTALLATION_' + handle, service = 'verdefy-customer-' + handle;
const config = await json(installationTemplate);
config.name = service;
config.vars = { CUSTOMER_OWNER: values.owner, PORTAL_ORIGIN: origin.origin, PUBLIC_RECEIVER: origin.origin + '/r/' + handle };
config.d1_databases = [{ binding: 'DB', database_id: values.database, database_name: values['database-name'] }];
const workerOutput = new URL('../services/customer-installation/wrangler.' + handle + '.local.json', import.meta.url);
const previous = await json(workerOutput).catch(error => error.code === 'ENOENT' ? null : Promise.reject(error));
if (previous && previous.d1_databases[0].database_id !== values.database)
  throw Error('A instalação já possui outro D1. Revise a migração antes de substituir o banco.');
portal.vars = { ...portal.vars, CUSTOMER_INSTALLATIONS: { ...owners, [values.owner]: handle } };
portal.services = [...(portal.services || []).filter(row => row.binding !== binding), { binding, service }];
const save = (path, value) => writeFile(path, JSON.stringify(value, null, 2) + '\n');
await save(workerOutput, config);
await save(portalOutput, portal);
console.log('Configurações locais preparadas.');
console.log('Instalação: services/customer-installation/wrangler.' + handle + '.local.json');
console.log('Portal: services/customer-auth/wrangler.customers.local.json');
