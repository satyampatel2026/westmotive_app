import { API_BASE_URL } from '../config/api';

export type Point = {latitude:number;longitude:number;accuracy?:number;receivedAt:string};
export type Tracked = {
  vehicle_id:number; vehicle_number:string; vehicle_type?:string;
  trackingStatus:'online'|'offline'|'no_location'; lastLocation:Point|null;
};
export type Snapshot = {rows:Tracked[];offset:number;freshness:number};
export class TrackingError extends Error {
  constructor(message:string,readonly status:number){super(message);}
}

export function validPoint(p:Point|null): p is Point {
  return !!p && Number.isFinite(p.latitude) && Math.abs(p.latitude)<=90 &&
    Number.isFinite(p.longitude) && Math.abs(p.longitude)<=180;
}
export function stateOf(v:Tracked,s:Snapshot,now:number) {
  if(!validPoint(v.lastLocation)) return 'No location';
  const age=now-s.offset-Date.parse(v.lastLocation.receivedAt);
  return v.trackingStatus==='online' && age>=0 && age<=s.freshness ? 'Live':'Last known';
}
export function mapsUrl(p:Point) {
  if(!validPoint(p)) throw Error('Invalid coordinates.');
  return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.latitude+','+p.longitude);
}
function idOf(id:number) {
  if(!Number.isSafeInteger(id)||id<=0) throw Error('Invalid vehicle.');
  return String(id);
}

async function request(path:string,signal?:AbortSignal,method='GET') {
  const ctrl=new AbortController();
  const cancel=()=>ctrl.abort();
  if(signal?.aborted) cancel();
  signal?.addEventListener('abort',cancel);
  const timer=setTimeout(cancel,10000);
  try {
    const response=await fetch(API_BASE_URL+path,{
      method,credentials:'include',signal:ctrl.signal,headers:{'Cache-Control':'no-cache'},
    });
    const json=await response.json().catch(()=>null);
    if(!response.ok||json?.success!==true) throw new TrackingError(json?.message||'Tracking unavailable.',response.status);
    return json;
  } catch(error) {
    if(ctrl.signal.aborted && !signal?.aborted) throw Error('Tracking timed out.');
    throw error;
  } finally { clearTimeout(timer);signal?.removeEventListener('abort',cancel); }
}
const path='/api/tracking/client/vehicles';

export async function getFleet(signal:AbortSignal):Promise<Snapshot> {
  const result=await request(path,signal);
  const server=new Date(result.serverTime).getTime();
  if(!Array.isArray(result.data)||!Number.isFinite(server)) throw Error('Invalid tracking response.');
  return {rows:result.data,offset:Date.now()-server,freshness:45000};
}

export async function getHistory(id:number,signal:AbortSignal):Promise<{points:Point[];truncated:boolean}> {
  const result=await request(path+'/'+idOf(id)+'/history',signal);
  if(!Array.isArray(result.data)) throw Error('Invalid location history.');
  return {points:result.data.filter(validPoint).reverse(),truncated:result.truncated===true};
}

export async function createLink(id:number):Promise<{url:string;expires:string}> {
  const {data}=await request('/api/client/vehicles/'+idOf(id)+'/tracking-link',undefined,'POST');
  const url=new URL(data.trackingUrl);
  if(url.protocol!=='https:' || ['localhost','127.0.0.1','[::1]'].includes(url.hostname) ||
    url.username || url.password || !url.pathname.includes('/track/') || !url.hash.startsWith('#token=')) {
    throw Error('Set CLIENT_FRONTEND_URL on the tracking server to a public HTTPS client website before sharing.');
  }
  return {url:data.trackingUrl,expires:data.expiresAt};
}
