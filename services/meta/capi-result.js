// Só repete recusas explícitas. Resposta ilegível/timeout permanece incerta.
export async function capiResult(response){
 const d=await response.json();
 const accepted=response.ok&&!d.error&&Number(d.events_received)===1;
 return {accepted,code:Number(d.error?.code)||null,retryable:!accepted&&!!d.error&&(d.error.is_transient===true||response.status===429),httpStatus:response.status};
}
