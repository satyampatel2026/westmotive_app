import { CLIENT_API } from '../config/api';

export type DriverForm = {
  name: string;
  mobile: string;
  licence_number: string;
  licence_expiry: string;
};

export type Driver = DriverForm & {
  driver_id: number;
  status: 'active' | 'inactive';
};

export type DriverChange =
  | { kind: 'save'; id?: number; form: DriverForm }
  | { kind: 'status'; id: number; status: Driver['status'] };

export function todayInIndia() {
  return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
}

export function validateDriver(form: DriverForm) {
  const name = form.name.trim();
  const mobile = form.mobile.trim();
  const licence_number = form.licence_number.trim().toUpperCase();
  const licence_expiry = form.licence_expiry.trim();
  if (name.length < 3 || name.length > 100) throw Error('Enter a name of 3 to 100 characters.');
  if (!/^[6-9][0-9]{9}$/.test(mobile)) throw Error('Enter a 10-digit mobile starting with 6, 7, 8 or 9.');
  if (!/^[A-Z0-9 -]{5,30}$/.test(licence_number)) throw Error('Licence must have 5–30 letters, numbers, spaces or hyphens.');
  const date = new Date(licence_expiry + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(licence_expiry) || !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== licence_expiry || licence_expiry < todayInIndia()) {
    throw Error('Enter a valid expiry date, today or later, in YYYY-MM-DD format.');
  }
  return { name, mobile, licence_number, licence_expiry };
}

export class SessionExpired extends Error {}

async function request(path: string, method: string, body?: object, signal?: AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort);
  const timer = setTimeout(abort, 15000);
  try {
    const response = await fetch(CLIENT_API + '/drivers' + path, {
      method, credentials: 'include', signal: controller.signal,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 401) throw new SessionExpired('Please sign in again.');
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.success !== true) throw Error(result?.message || 'Driver request failed.');
    return result.data;
  } catch (error) {
    if (controller.signal.aborted && !signal?.aborted) throw Error('Request timed out. Refresh the list before retrying.');
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

export async function getDrivers(signal: AbortSignal): Promise<Driver[]> {
  const list = await request('', 'GET', undefined, signal);
  if (!Array.isArray(list)) throw Error('Unexpected driver list.');
  return list;
}

export async function changeDriver(change: DriverChange) {
  if (change.kind === 'status') {
    await request('/' + change.id + '/status', 'PATCH', { status: change.status });
  } else {
    const form = validateDriver(change.form);
    if (change.id === undefined) await request('', 'POST', form);
    else await request('/' + change.id, 'PUT', form);
  }
}
