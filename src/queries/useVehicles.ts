import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { changeVehicle, getVehicles, VehicleSessionError } from '../services/vehicleService';
import { queryClient, sessionKey, vehicleKey } from './client';

function checkSession(error: unknown) {
  if (error instanceof VehicleSessionError) {
    queryClient.setQueryData(sessionKey, false);
    queryClient.removeQueries({queryKey: ['private']});
  }
}

export function useVehicles() {
  return useQuery({
    queryKey: vehicleKey,
    queryFn: async ({signal}) => {
      try { return await getVehicles(signal); }
      catch (error) {
        if (!signal.aborted) checkSession(error);
        throw error;
      }
    },
    retry: (attempt, error) => !(error instanceof VehicleSessionError) && attempt < 1,
  });
}

export function useVehicleChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: changeVehicle,
    gcTime: 0,
    retry: false,
    onError: (error: Error) => checkSession(error),
    onSuccess: () => client.invalidateQueries({queryKey: vehicleKey}),
  });
}
