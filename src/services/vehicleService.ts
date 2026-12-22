import { CLIENT_API } from '../config/api';
import type { Vehicle, VehicleChange, RcFile } from '../types/vehicle';

export const categories = ['Car', 'Bus', 'Van', 'Truck'];
export const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

function isDate(value: string) {
  const d = new Date(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(d.getTime()) &&
    d.toISOString().slice(0, 10) === value;
}

export function validateRc(file: RcFile) {
  if (!['image/jpeg', 'application/pdf'].includes(file.type)) throw Error('Select a JPEG or PDF.');
  if (file.size !== undefined && (file.size <= 0 || file.size > 200 * 1024)) {
    throw Error('Select a non-empty RC up to 200 KB.');
  }
}

export class VehicleSessionError extends Error {}

async function request(path: string, method: string, body?: FormData | string, signal?: AbortSignal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel);
  const timer = setTimeout(cancel, 30000);
  try {
    const response = await fetch(CLIENT_API + '/vehicles' + path, {
      method, credentials: 'include', signal: controller.signal, body,
      headers: typeof body === 'string' ? { 'Content-Type': 'application/json' } : undefined,
    });
    if (response.status === 401) throw new VehicleSessionError('Please sign in again.');
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.success !== true) throw Error(result?.message || 'Vehicle request failed.');
    return result;
  } catch (error) {
    if (controller.signal.aborted && !signal?.aborted) throw Error('Request timed out. Refresh before retrying.');
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

export async function getVehicles(signal?: AbortSignal): Promise<Vehicle[]> {
  const result = await request('', 'GET', undefined, signal);
  if (!Array.isArray(result.data)) throw Error('Invalid vehicle list.');
  return result.data;
}

export async function changeVehicle(change: VehicleChange) {
  if (change.action === 'status') {
    await request('/' + change.id + '/status', 'PATCH', JSON.stringify({ status: change.status }));
    return;
  }
  const { original, form, file } = change;
  const number = form.vehicle_number.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z0-9]{4,20}$/.test(number)) throw Error('Enter 4–20 letters or digits for the registration number.');
  if (!categories.includes(form.vehicle_type)) throw Error('Choose a vehicle type.');
  if (form.brand.trim().length > 100 || form.model.trim().length > 100) throw Error('Brand and model must each fit in 100 characters.');
  const start = form.registration_date.trim();
  const end = form.expiry_date.trim();
  if (!isDate(start) || start > today()) throw Error('Registration must be today or earlier (YYYY-MM-DD).');
  if (!isDate(end) || end <= start || end < today()) throw Error('Expiry must follow registration and cannot be in the past.');
  if (!file && !original?.has_rc) throw Error('Attach the RC before submitting.');
  const body = new FormData();
  body.append('vehicle_number', number);
  body.append('vehicle_type', form.vehicle_type);
  body.append('brand', form.brand.trim());
  body.append('model', form.model.trim());
  body.append('registration_date', start);
  body.append('expiry_date', end);
  if (file) {
    validateRc(file);
    body.append('rc_document', { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
  }
  await request(original ? '/' + original.vehicle_id : '', original ? 'PUT' : 'POST', body);
}
