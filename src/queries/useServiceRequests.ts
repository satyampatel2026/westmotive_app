import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getTickets, getOptions, getQuote, changeService, ServiceError } from '../services/serviceRequests';
import { sessionKey } from './client';

const key = ['private','service-requests'] as const;

export function useServiceRequests(booking:boolean, requestId:number|null) {
  const client = useQueryClient();
  function check(error:unknown) {
    if (error instanceof ServiceError && error.status===401) {
      client.setQueryData(sessionKey,false);
      client.removeQueries({queryKey:['private']});
    }
  }
  async function load<T>(fn:(signal:AbortSignal)=>Promise<T>,signal:AbortSignal) {
    try { return await fn(signal); }
    catch (error) {
      if (!signal.aborted) check(error);
      throw error;
    }
  }
  const list = useQuery({
    queryKey:key, queryFn:({signal})=>load(getTickets,signal), staleTime:0, retry:false,
  });
  const options = useQuery({
    queryKey:[...key,'options'], queryFn:({signal})=>load(getOptions,signal),
    enabled:booking, staleTime:0, retry:false,
  });
  const quote = useQuery({
    queryKey:[...key,'quote',requestId], enabled:requestId!==null,
    queryFn:({signal})=>load(s=>getQuote(requestId!,s),signal),
    gcTime:0, staleTime:0, retry:false,
  });
  const save = useMutation({
    mutationFn:changeService, retry:false, gcTime:0,
    onSuccess:()=>client.invalidateQueries({queryKey:key,exact:true}),
    onError:(error:Error)=>{
      check(error);
      if (error instanceof ServiceError && [400,404,409].includes(error.status)) {
        void client.invalidateQueries({queryKey:key});
      }
    },
  });
  return {list,options,quote,save};
}
