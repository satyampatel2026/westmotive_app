import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getInbox, markRead, afterRead, InboxError, type Inbox } from '../services/notificationService';
import { sessionKey } from './client';

const key = ['private','notifications'] as const;

export function useInbox() {
  const client = useQueryClient();
  const focused = useIsFocused();
  const [active,setActive] = useState(AppState.currentState==='active');
  useEffect(()=>{
    const listener=AppState.addEventListener('change',s=>setActive(s==='active'));
    return ()=>listener.remove();
  },[]);
  function check(error:unknown) {
    if(error instanceof InboxError && error.status===401) {
      client.setQueryData(sessionKey,false);
      client.removeQueries({queryKey:['private']});
    }
  }
  const inbox = useQuery({
    queryKey:key, enabled:active && focused, retry:false, staleTime:0, refetchInterval:30000,
    queryFn:async ({signal})=>{
      try {return await getInbox(signal);}
      catch(error){if(!signal.aborted)check(error);throw error;}
    },
  });
  const read = useMutation({
    mutationFn:markRead, retry:false,
    onError:(error:Error)=>check(error),
    onSuccess:async (_,id)=>{
      await client.cancelQueries({queryKey:key});
      client.setQueryData<Inbox>(key,old=>afterRead(old,id));
      void client.invalidateQueries({queryKey:key});
    },
  });
  return {inbox,read};
}
