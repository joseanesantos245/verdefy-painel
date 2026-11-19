// Referência da ponte inline da loja; depende dos helpers canônicos. Não é importada pelo painel.
export async function centralBridge(request,env,url){
  if(env.STORE_MODE!=='live')return json({message:'Conector inativo.'},503);
  if(!['GET','POST'].includes(request.method))return json({message:'Método inválido.'},405);
  if(!env.CENTRAL_ACCESS_AUD||!await verifyAccess(request,{...env,CF_ACCESS_AUD:env.CENTRAL_ACCESS_AUD,CF_ACCESS_TEAM_DOMAIN:env.CENTRAL_TEAM_DOMAIN}))return json({message:'Não autorizado.'},401);
  const action=url.pathname.match(/^\/api\/internal\/central\/actions\/orders\/([\w-]{1,80})(\/(route|attempt|email))?$/);
  if(action){
    if(action[3]==='email'&&request.method==='POST'){
      const row=await env.PAYMENTS_DB.prepare('SELECT * FROM orders WHERE id=?').bind(action[1]).first();if(!row)return json({message:'Pedido não encontrado.'},404);if(row.payment_status!=='PAID')return json({message:'Rastreio disponível após confirmação do pagamento.'},409);
      const d=await decryptEmail(env,row.details),event=await env.PAYMENTS_DB.prepare('SELECT note FROM order_events WHERE order_id=? ORDER BY occurred_at DESC LIMIT 1').bind(row.id).first();
      const title=['Aguardando pagamento','Pedido confirmado','Pedido em preparação','Pedido coletado','Pedido em transporte','Pedido entregue'][row.stage],key='manual-status/'+row.id+'/'+row.updated_at;
      const emailStatus=await queueEmailMessage(env,key,buildDeliveryEmail(row,d,title,event?.note||'Confira o acompanhamento do seu pedido.'));return json({ok:true,emailStatus});
    }
    if(action[3]&&!['route','attempt'].includes(action[3])||!action[3]&&request.method!=='GET'||action[3]&&request.method!=='POST')return json({message:'Operação inválida.'},405);
    const target=new URL('/api/admin/orders/'+action[1]+(action[2]||''),url);return adminRoutes(new Request(target,request),{...env,CENTRAL_VERIFIED:true},target);
  }
  if(request.method!=='GET')return json({message:'Somente leitura nesta rota.'},405);
  if(url.pathname==='/api/internal/central/products')return json({products:[{id:PRODUCT,kind:'main'},...Object.values(ORDER_BUMPS).map(b=>({id:b.id,kind:'bump'})),...(env.REDELIVERY_PRODUCT_ID?[{id:env.REDELIVERY_PRODUCT_ID,kind:'redelivery'}]:[])]});
  if(url.pathname==='/api/internal/central/umbrella-products'){
    const products=[];for(let page=1;page<=50;page++){const d=await upstream(env,'/user/products?limit=100&page='+page),rows=Array.isArray(d)?d:d.data||d.items||d.products;if(!Array.isArray(rows))return json({message:'Formato do catálogo Umbrella indisponível.'},502);products.push(...rows.map(p=>({id:String(p.id),name:String(p.title||p.name||p.id),status:p.status,unitPrice:p.unitPrice})));if(rows.length<100||Number(d.pages)>0&&page>=Number(d.pages))return json({products:[...new Map(products.map(p=>[p.id,p])).values()]});}return json({message:'Catálogo extenso demais; consulta interrompida sem truncar.'},422);
  }
  if(url.pathname==='/api/internal/central/orders'){
    const start=Number(url.searchParams.get('start')),end=Number(url.searchParams.get('end')),offset=Number(url.searchParams.get('offset')||0);
    if(!Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(end)||end<=start||end>Date.now()+86400000||!Number.isSafeInteger(offset)||offset<0||offset>1000000)return json({message:'Período inválido.'},400);
    await orderTables(env);await deliveryTables(env);
    const tables=await env.PAYMENTS_DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='transaction_finances'").all(),hasFinance=Boolean(tables.results?.length);
    const rows=await env.PAYMENTS_DB.prepare('SELECT * FROM orders WHERE created_at>=? AND created_at<? ORDER BY created_at,id LIMIT 250 OFFSET ?').bind(start,end,offset).all();
    const orders=[];
    for(const row of rows.results||[]){const d=await decryptEmail(env,row.details);let net=null;if(hasFinance){const f=await env.PAYMENTS_DB.prepare('SELECT net_amount,gross_amount FROM transaction_finances WHERE transaction_id=?').bind(row.id).first();if(f?.gross_amount===row.amount)net=f.net_amount;}
      const bumps=[];for(const [key,b]of Object.entries(ORDER_BUMPS)){for(const item of d.items||[])if(String(item.externalRef||'').split(':')[0]===b.id)bumps.push({key,title:b.title,quantity:item.quantity,revenue:item.unitPrice*item.quantity});}
      const delivery=await deliveryState(env,row);orders.push({id:row.id,order_code:row.order_code,tracking_code:row.tracking_code,amount:row.amount,payment_status:row.payment_status,created_at:row.created_at,paid_at:row.paid_at,stage:row.stage,deliveryStatus:delivery.status,customer:{name:d.customer?.name||'',email:d.customer?.email||''},attribution:d.attribution||null,items:(d.items||[]).map(i=>({title:i.title,quantity:i.quantity,productId:String(i.externalRef||'').split(':')[0]})),bumps,netAmount:net});
    }
    let redeliveries=[];if(offset===0){const fees=await env.PAYMENTS_DB.prepare("SELECT transaction_id,order_id FROM redelivery_payments WHERE state IN ('paid','paid_review') AND paid_at>=? AND paid_at<?").bind(start,end).all();for(const f of fees.results||[]){let netAmount=null;if(hasFinance){const n=await env.PAYMENTS_DB.prepare('SELECT net_amount,gross_amount FROM transaction_finances WHERE transaction_id=?').bind(f.transaction_id).first();if(n?.gross_amount===1000)netAmount=n.net_amount;}const parent=await env.PAYMENTS_DB.prepare('SELECT details FROM orders WHERE id=?').bind(f.order_id).first(),details=parent?await decryptEmail(env,parent.details):{};redeliveries.push({id:f.transaction_id,orderId:f.order_id,amount:1000,netAmount,productId:env.REDELIVERY_PRODUCT_ID,parentProductIds:(details.items||[]).map(i=>String(i.externalRef||'').split(':')[0]),attribution:details.attribution||null});}}
    return json({orders,redeliveries,next:orders.length===250?offset+250:null});
  }
  return json({message:'Rota não encontrada.'},404);
}
