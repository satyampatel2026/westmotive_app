import { CLIENT_API } from '../config/api';

export const priorities = ['low','normal','high','urgent'] as const;
export type Booking = {
  vehicle_id:number; service_id:number; priority:typeof priorities[number];
  preferred_date:string; problem_description:string;
};
export type Ticket = Booking & {
  request_id:number; request_code:string; service_name:string; vehicle_number:string;
  status:string; rejection_reason:string|null; paidOrderId:string|null;
  acceptedQuoteId:number|null; pendingQuoteId:number|null;
};
type Options = {
  vehicles:{vehicle_id:number;vehicle_number:string;vehicle_type:string}[];
  services:{service_id:number;service_name:string}[];
};
type Quote = {
  quote:{id:number;workDetails:string;status:'pending'|'accepted'}|null;
  preview:{serviceAmount:number;platformFee:number;subtotal:number}|null;
};
export type Change =
  | {kind:'create'; form:Booking}
  | {kind:'cancel'; ticket:Ticket}
  | {kind:'accept'|'decline'; id:number; quoteId:number; subtotal:number};

export const today = () => new Date(Date.now()+330*60000).toISOString().slice(0,10);

export function validate(input:Booking) {
  if (![input.vehicle_id,input.service_id].every(n=>Number.isSafeInteger(n)&&n>0)) {
    throw Error('Select a vehicle and service.');
  }
  const problem_description = input.problem_description.trim();
  if (problem_description.length < 10 || problem_description.length > 2000) {
    throw Error('Describe the issue in 10 to 2,000 characters.');
  }
  if (!priorities.includes(input.priority)) throw Error('Choose a priority.');
  const preferred_date = input.preferred_date.trim();
  const d = new Date(preferred_date+'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(preferred_date) || !Number.isFinite(d.getTime()) ||
      d.toISOString().slice(0,10)!==preferred_date || preferred_date<today()) {
    throw Error('Choose today or a later date in YYYY-MM-DD format.');
  }
  return {...input, problem_description, preferred_date};
}

export class ServiceError extends Error {
  constructor(message:string,readonly status:number) { super(message); }
}
async function request(path: string, method: string, body?: object, signal?: AbortSignal) {
  const ctrl = new AbortController();
  const cancel = () => ctrl.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel);
  const timer = setTimeout(cancel, 15000);
  try {
    const response = await fetch(CLIENT_API + '/service-requests' + path, {
      method, credentials:'include', signal:ctrl.signal,
      headers:body ? {'Content-Type':'application/json'} : undefined,
      body:body ? JSON.stringify(body) : undefined,
    });
    const json = await response.json().catch(() => null);
    if (!response.ok || json?.success !== true) {
      throw new ServiceError(json?.message || 'Service request failed.', response.status);
    }
    return json;
  } catch (error) {
    if (ctrl.signal.aborted && !signal?.aborted) throw Error('Timed out. Refresh requests before retrying.');
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}


export async function getTickets(signal:AbortSignal):Promise<Ticket[]> {
  const {data} = await request('','GET',undefined,signal);
  if (!Array.isArray(data)) throw Error('Invalid service list.');
  return data;
}

export async function getOptions(signal:AbortSignal):Promise<Options> {
  const {data} = await request('/options','GET',undefined,signal);
  if (!Array.isArray(data?.vehicles)||!Array.isArray(data?.services)) throw Error('Invalid options.');
  return data;
}

export async function getQuote(id:number,signal:AbortSignal):Promise<Quote> {
  const result = await request('/'+id+'/quote','GET',undefined,signal);
  const p = result.preview;
  if (result.quote && (!p || ![p.serviceAmount,p.platformFee,p.subtotal].every(Number.isFinite) ||
      p.subtotal<=0 || !Number.isSafeInteger(result.quote.id))) throw Error('Price unavailable. Try again.');
  return result;
}

export async function changeService(change:Change):Promise<string> {
  if (change.kind==='create') {
    const result = await request('','POST',validate(change.form));
    return result.data?.request_code || 'Request submitted';
  }
  if (change.kind==='cancel') {
    if (change.ticket.status!=='pending') throw Error('Only pending requests can be cancelled.');
    await request('/'+change.ticket.request_id+'/cancel','PATCH');
    return 'Request cancelled';
  }
  if (!Number.isFinite(change.subtotal)||change.subtotal<=0) throw Error('Reload the quote.');
  await request('/'+change.id+'/quotes/'+change.quoteId+'/decision','PATCH',{
    decision:change.kind, shownSubtotal:change.subtotal,
  });
  return change.kind==='accept' ? 'Quote accepted. Payment is separate.' : 'Quote declined. Request returned to pending.';
}
