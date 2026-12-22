import { CLIENT_API } from '../config/api';

export type Status = 'scheduled' | 'ongoing' | 'completed' | 'cancelled';
export type Booking = {
  vehicle_id: number;
  driver_id: number;
  start_location: string;
  end_location: string;
  scheduled_start: string;
  scheduled_end: string;
};
export type Trip = Booking & {
  trip_id: number; vehicle_number: string; driver_name: string;
  status: Status; actual_start: string | null; actual_end: string | null;
};
export type Options = {
  vehicles: { vehicle_id: number; vehicle_number: string; vehicle_type: string }[];
  drivers: { driver_id: number; name: string; mobile: string }[];
};
export type Next = Exclude<Status, 'scheduled'>;
export type Change = { booking: Booking } | { trip: Trip; status: Next };

const offset = 330 * 60000;
export function indiaTime(ms: number) {
  return new Date(ms + offset).toISOString().slice(0,16).replace('T',' ');
}

export function displayTime(raw: string) {
  const iso = raw.replace(' ', 'T');
  const ms = Date.parse(/(Z|[+-]\d\d:\d\d)$/i.test(iso) ? iso : iso + '+05:30');
  return Number.isFinite(ms) ? indiaTime(ms) : '—';
}

function parseTime(value: string) {
  const text = value.trim().replace('T',' ');
  const ms = Date.parse(text.replace(' ','T') + ':00+05:30');
  if (!Number.isFinite(ms) || indiaTime(ms) !== text) throw Error('Use YYYY-MM-DD HH:mm in India time.');
  return ms;
}

export function validate(b: Booking) {
  if (![b.vehicle_id,b.driver_id].every(n => Number.isSafeInteger(n) && n > 0)) {
    throw Error('Choose a vehicle and a driver.');
  }
  const start_location = b.start_location.trim();
  const end_location = b.end_location.trim();
  if ([start_location,end_location].some(s => s.length < 3 || s.length > 255)) {
    throw Error('Enter 3–255 characters for each location.');
  }
  const start = parseTime(b.scheduled_start);
  const end = parseTime(b.scheduled_end);
  if (start <= Date.now() || end <= start) throw Error('Choose a future start and a later end time.');
  return {...b, start_location, end_location, scheduled_start:indiaTime(start).replace(' ','T'),
    scheduled_end:indiaTime(end).replace(' ','T')};
}

export class TripError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

async function request(path: string, method: string, body?: object, signal?: AbortSignal) {
  const ctrl = new AbortController();
  const cancel = () => ctrl.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel);
  const timer = setTimeout(cancel, 15000);
  try {
    const response = await fetch(CLIENT_API + '/trips' + path, {
      method, credentials:'include', signal:ctrl.signal,
      headers:body ? {'Content-Type':'application/json'} : undefined,
      body:body ? JSON.stringify(body) : undefined,
    });
    const json = await response.json().catch(() => null);
    if (!response.ok || json?.success !== true) {
      throw new TripError(json?.message || 'Trip request failed.', response.status);
    }
    return json.data;
  } catch (error) {
    if (ctrl.signal.aborted && !signal?.aborted) throw Error('Timed out. Refresh trips before retrying.');
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

export async function getTrips(signal: AbortSignal): Promise<Trip[]> {
  const data = await request('', 'GET', undefined, signal);
  if (!Array.isArray(data)) throw Error('Unexpected trip list.');
  return data;
}

export async function getOptions(signal: AbortSignal): Promise<Options> {
  const data = await request('/options','GET',undefined,signal);
  if (!Array.isArray(data?.vehicles) || !Array.isArray(data?.drivers)) throw Error('Unexpected trip options.');
  return data;
}

export function availableActions(status: Status): Next[] {
  if (status === 'scheduled') return ['ongoing','cancelled'];
  return status === 'ongoing' ? ['completed'] : [];
}

export async function changeTrip(change: Change) {
  if ('booking' in change) {
    await request('', 'POST', validate(change.booking));
    return;
  }
  const {trip,status} = change;
  if (!availableActions(trip.status).includes(status)) throw Error('Refresh to check trip status.');
  await request('/' + trip.trip_id + '/status','PATCH',{status});
}
