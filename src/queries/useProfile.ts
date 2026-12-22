import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AccountError, getProfile, updateProfile, uploadPhoto, resetStep, type Profile } from '../services/profileService';
import { sessionKey } from './client';

const key = ['private','profile'] as const;

export function useProfile() {
  const client = useQueryClient();
  function check(error:Error) {
    if (error instanceof AccountError && [401,403].includes(error.status)) {
      client.setQueryData(sessionKey,false);
      client.removeQueries({queryKey:['private']});
    }
  }
  const profile = useQuery({
    queryKey:key, retry:false,
    queryFn:async ({signal})=>{
      try { return await getProfile(signal); }
      catch (error) {
        if (!signal.aborted && error instanceof Error) check(error);
        throw error;
      }
    },
  });
  const save = useMutation({
    mutationFn:updateProfile, retry:false, gcTime:0, onError:check,
    onSuccess:async updated=>{
      await client.cancelQueries({queryKey:key});
      client.setQueryData<Profile>(key,old=>old?.client_id===updated.client_id ? updated : old);
    },
  });
  const photo = useMutation({
    mutationFn:uploadPhoto, retry:false, gcTime:0, onError:check,
    onSuccess:async url=>{
      await client.cancelQueries({queryKey:key});
      client.setQueryData<Profile>(key,old=>old && old.client_id===profile.data?.client_id ? {...old,photo_url:url} : old);
    },
  });
  return {profile,save,photo};
}

export function useResetPassword() {
  const client = useQueryClient();
  return useMutation({
    mutationFn:resetStep, retry:false, gcTime:0,
    onSuccess:async (_,action)=>{
      if (action.step!=='reset') return;
      await client.cancelQueries({queryKey:sessionKey});
      client.setQueryData(sessionKey,false);
      client.removeQueries({queryKey:['private']});
    },
  });
}
