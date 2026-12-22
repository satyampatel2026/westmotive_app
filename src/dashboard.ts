import type { Vehicle } from './types/vehicle';
import type { Trip } from './services/tripService';
import type { Ticket } from './services/serviceRequests';
import { displayTime, indiaTime } from './services/tripService';

type Event = {
  key:string; title:string; detail:string; time:string; destination:'trips'|'services';
};

export function fleetSummary(vehicles:Vehicle[]|undefined, now:number) {
  const today = indiaTime(now).slice(0,10);
  const ready = vehicles?.filter(v=>v.status==='active' && v.approval_status==='verified' &&
    !!v.expiry_date && v.expiry_date>=today).length;
  return {ready,total:vehicles?.length,percent:vehicles?.length ? Math.round(100*(ready??0)/vehicles.length) : 0};
}

export function recentEvents(trips:Trip[], tickets:(Ticket & {updated_at?:string;created_at?:string})[],now:number) {
  const events:Event[] = [];
  for(const trip of trips) {
    const route = trip.start_location+' → '+trip.end_location;
    if (trip.actual_end || trip.actual_start) {
      events.push({key:'t'+trip.trip_id,title:trip.vehicle_number+' · '+(trip.actual_end?'Trip completed':'Trip started'),
        detail:route,time:displayTime(trip.actual_end || trip.actual_start!),destination:'trips'});
    }
  }
  for(const r of tickets) {
    const stamp = r.updated_at || r.created_at;
    if (stamp) events.push({key:'s'+r.request_id,title:r.vehicle_number+' · '+r.service_name,
      detail:r.request_code+' · '+r.status.replace(/_/g,' '),time:displayTime(stamp),destination:'services'});
  }
  const current = indiaTime(now);
  const recent = events.filter(e=>e.time!=='—' && e.time<=current)
    .sort((a,b)=>b.time.localeCompare(a.time)).slice(0,4);
  const next = trips.filter(t=>t.status==='scheduled')
    .map(t=>({trip:t,time:displayTime(t.scheduled_start)}))
    .filter(t=>t.time!=='—' && t.time>=current)
    .sort((a,b)=>a.time.localeCompare(b.time))[0];
  return {recent,next};
}
