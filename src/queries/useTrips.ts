import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { changeTrip, getOptions, getTrips, TripError } from '../services/tripService';
import { sessionKey } from './client';

const trips = ['private', 'trips'] as const;
export function useTrips(formOpen: boolean) {
  const client = useQueryClient();
  function check(error: unknown) {
    if (error instanceof TripError && error.status === 401) {
      client.setQueryData(sessionKey, false);
      client.removeQueries({queryKey:['private']});
    }
  }
  async function load<T>(fn: (s:AbortSignal) => Promise<T>, signal: AbortSignal) {
    try { return await fn(signal); }
    catch (error) {
      if (!signal.aborted) check(error);
      throw error;
    }
  }
  const list = useQuery({
    queryKey:trips, queryFn:({signal}) => load(getTrips,signal), staleTime:0, retry:false,
  });
  const options = useQuery({
    queryKey:[...trips,'options'], queryFn:({signal}) => load(getOptions,signal),
    enabled:formOpen, staleTime:0, retry:false,
  });
  const save = useMutation({
    mutationFn:changeTrip, retry:false,
    onSuccess:() => client.invalidateQueries({queryKey:trips}),
    onError:(error: Error) => {
      check(error);
      if (error instanceof TripError && error.status === 409) {
        void client.invalidateQueries({queryKey:trips});
      }
    },
  });
  return { list, options, save };
}
