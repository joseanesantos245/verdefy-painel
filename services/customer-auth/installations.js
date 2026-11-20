const installId = /^[a-f0-9]{32}$/;
const userId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

function binding(env, id) {
  return installId.test(id || '') ? env['INSTALLATION_' + id] : null;
}

export async function installationRequest(env, user, path, payload, session) {
  if (!userId.test(user.id)) return null;
  const id = env.CUSTOMER_INSTALLATIONS?.[user.id];
  const installation = binding(env, id);
  if (!installation && !env.PROVISIONER) return null;
  const target=installation||env.PROVISIONER;
  return target.fetch(new Request((installation?'https://installation.internal':'https://provision.internal/private') + path, {
    method: payload === undefined ? 'GET' : 'POST',
    headers: { 'X-Verdefy-Customer': user.id, 'Content-Type': 'application/json', Origin:'https://installation.internal', ...(session ? { 'X-Verdefy-Session': session } : {}) },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  }));
}

export function publicInstallation(request, env, url) {
  const route = /^\/r\/([a-f0-9]{32})(\/tracker\.js|\/v1\/(?:events|sales|connection|asaas\/[a-f0-9-]{36}))$/.exec(url.pathname);
  if (!route || url.origin !== env.CUSTOMER_ORIGIN) return null;
  const installation = binding(env, route[1]);
  if (!installation && !env.PROVISIONER) return null;
  const headers = new Headers();
  for (const name of ['Authorization', 'Content-Type', 'Origin', 'User-Agent', 'CF-Connecting-IP', 'asaas-access-token']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  return (installation||env.PROVISIONER).fetch(new Request(installation?new URL(route[2] + url.search, env.CUSTOMER_ORIGIN):
    new URL('/public/'+route[1]+route[2]+url.search,'https://provision.internal'), {
    method: request.method, headers, body: request.body, duplex: 'half', redirect: 'manual',
  }));
}
