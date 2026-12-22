import { useEffect,useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useMutation,useQuery,useQueryClient } from '@tanstack/react-query';
import { createLink,getFleet,getHistory,TrackingError } from '../services/tracking';
import { sessionKey } from './client';

export function useTracking(selected:number|null) {
  const client=useQueryClient();
  const focused=useIsFocused();
  const [foreground,setForeground]=useState(AppState.currentState==='active');
  const [now,setNow]=useState(Date.now);
  const active=focused && foreground;
  useEffect(()=>{
    const sub=AppState.addEventListener('change',state=>setForeground(state==='active'));
    return ()=>sub.remove();
  },[]);
  useEffect(()=>{
    if(!active)return;
    setNow(Date.now());
    const timer=setInterval(()=>setNow(Date.now()),1000);
    return ()=>clearInterval(timer);
  },[active]);
  function check(error:unknown) {
    if(error instanceof TrackingError && error.status===401) {
      client.setQueryData(sessionKey,false);
      client.removeQueries({queryKey:['private']});
    }
  }
  async function load<T>(fn:(signal:AbortSignal)=>Promise<T>,signal:AbortSignal) {
    try {return await fn(signal);}
    catch(e){if(!signal.aborted)check(e);throw e;}
  }
  const fleet=useQuery({
    queryKey:['private','tracking'],queryFn:({signal})=>load(getFleet,signal),
    enabled:active && selected===null,refetchInterval:5000,staleTime:0,retry:false,gcTime:0,
  });
  const history=useQuery({
    queryKey:['private','history',selected],queryFn:({signal})=>load(s=>getHistory(selected!,s),signal),
    enabled:active && selected!==null,retry:false,staleTime:0,gcTime:0,
  });
  const link=useMutation({mutationFn:createLink,onError:(e:Error)=>check(e),retry:false,gcTime:0});
  return {fleet,history,link,now};
}
