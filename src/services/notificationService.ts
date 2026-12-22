import { CLIENT_API } from '../config/api';

export type Notice = {
  notification_id:number; title:string; message:string; notification_type:string;
  request_id:number|null; is_read:boolean; created_at:string;
};
export type Inbox = {items:Notice[]; unread:number};
export class InboxError extends Error {
  constructor(message:string,readonly status:number){super(message);}
}

async function request(path:string,method:string,signal?:AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if(signal?.aborted) abort();
  signal?.addEventListener('abort',abort);
  const timer = setTimeout(abort,12000);
  try {
    const response = await fetch(CLIENT_API+'/notifications'+path,{
      method, credentials:'include', signal:controller.signal, headers:{'Cache-Control':'no-cache'},
    });
    const json = await response.json().catch(()=>null);
    if(!response.ok || json?.success!==true) {
      throw new InboxError(json?.message || 'Could not update notifications.',response.status);
    }
    return json.data;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort',abort);
  }
}

export async function getInbox(signal:AbortSignal):Promise<Inbox> {
  const data = await request('','GET',signal);
  const unread = Number(data?.unread_count);
  if (!Array.isArray(data?.notifications) || !Number.isSafeInteger(unread) || unread<0) {
    throw Error('Invalid inbox response.');
  }
  const items = data.notifications.map((row:Notice)=>({
    ...row, is_read:Number(row.is_read)===1,
    request_id:Number(row.request_id)>0 ? Number(row.request_id) : null,
  }));
  return {items, unread};
}

export async function markRead(id:number) {
  if(!Number.isSafeInteger(id)||id<1) throw Error('Invalid notification.');
  await request('/'+id+'/read','PATCH');
}

export function afterRead(old:Inbox|undefined,id:number):Inbox|undefined {
  if(!old?.items.some(n=>n.notification_id===id && !n.is_read)) return old;
  return {
    unread:Math.max(0,old.unread-1),
    items:old.items.map(n=>n.notification_id===id?{...n,is_read:true}:n),
  };
}
