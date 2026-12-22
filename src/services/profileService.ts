import { CLIENT_API } from '../config/api';

export type Details = {name:string; mobile:string; gender:string; personal_address:string};
export type Profile = {
  client_id:number; name:string; mobile:string; email:string; gender:string|null;
  personal_address:string|null; photo_url:string|null; company_name:string|null;
  business_type:string|null; business_verification_status:string|null; business_rejection_reason:string|null;
};
export type Photo = {uri:string; name:string; type:string; size?:number};
export type ResetAction =
  | {step:'send'; email:string}
  | {step:'verify'; email:string; otp:string}
  | {step:'reset'; resetToken:string; newPassword:string};

export class AccountError extends Error {
  constructor(message:string, readonly status:number) { super(message); }
}

async function request(path:string, method:string, body?:FormData | object, signal?:AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort);
  const timer = setTimeout(abort, 20000);
  try {
    const data = body instanceof FormData ? body : body ? JSON.stringify(body) : undefined;
    const response = await fetch(CLIENT_API + path, {
      method, credentials:'include', signal:controller.signal, body:data,
      headers:typeof data==='string' ? {'Content-Type':'application/json'} : undefined,
    });
    const json = await response.json().catch(()=>null);
    if (!response.ok || json?.success !== true) {
      throw new AccountError(json?.message || 'Account request failed.',response.status);
    }
    return json;
  } catch (error) {
    if (controller.signal.aborted && !signal?.aborted) throw Error('Request timed out. Check your connection.');
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort',abort);
  }
}

// Keep only fields shown by this screen in the query cache.
function readProfile(data:Profile):Profile {
  if (!data?.client_id || !data.email) throw Error('Incomplete profile response.');
  const {client_id,name,mobile,email,gender,personal_address,photo_url,company_name,
    business_type,business_verification_status,business_rejection_reason} = data;
  return {client_id,name,mobile,email,gender,personal_address,photo_url,company_name,
    business_type,business_verification_status,business_rejection_reason};
}

export async function getProfile(signal:AbortSignal) {
  return readProfile((await request('/profile','GET',undefined,signal)).data);
}

export async function updateProfile(input:Details) {
  const name = input.name.trim();
  const mobile = input.mobile.trim();
  const address = input.personal_address.trim();
  if (name.length<3 || name.length>100) throw Error('Name must be 3–100 characters.');
  if (!/^[6-9][0-9]{9}$/.test(mobile)) throw Error('Enter a valid 10-digit mobile number.');
  if (address.length>1000) throw Error('Address must be 1,000 characters or less.');
  if (!['','male','female','other'].includes(input.gender)) throw Error('Choose a valid gender.');
  const body = new FormData();
  body.append('name',name);
  body.append('mobile',mobile);
  body.append('personal_address',address);
  body.append('gender',input.gender);
  return readProfile((await request('/profile','PUT',body)).data);
}

export async function uploadPhoto(photo:Photo):Promise<string> {
  if (!['image/jpeg','image/png'].includes(photo.type)) throw Error('Select a JPEG or PNG image.');
  if (photo.size!==undefined && (photo.size<=0 || photo.size>51200)) throw Error('Select a photo up to 50 KB.');
  const body = new FormData();
  body.append('photo',{uri:photo.uri,name:photo.name,type:photo.type} as unknown as Blob);
  const result = await request('/profile/photo','POST',body);
  if (!result.data?.photo_url) throw Error('Photo URL missing. Refresh profile.');
  return result.data.photo_url;
}

export async function resetStep(action:ResetAction):Promise<string> {
  if (action.step==='send') {
    await request('/forgot-password','POST',{email:action.email});
    return '';
  }
  if (action.step==='verify') {
    if (!/^\d{6}$/.test(action.otp)) throw Error('Enter the six-digit code.');
    const result = await request('/verify-otp','POST',{email:action.email,otp:action.otp});
    if (!/^[a-f0-9]{64}$/.test(result.resetToken)) throw Error('Request a new code.');
    return result.resetToken;
  }
  const {resetToken,newPassword} = action;
  if (newPassword.length<8 || encodeURIComponent(newPassword).replace(/%[0-9A-F]{2}/g,'x').length>72) {
    throw Error('Password must be at least 8 characters and at most 72 bytes.');
  }
  await request('/reset-password','POST',{resetToken,newPassword});
  return '';
}
