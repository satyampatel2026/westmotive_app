import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { changeDriver, getDrivers, SessionExpired } from '../services/driverService';
import { sessionKey } from './client';

const driverKey = ['private', 'drivers'] as const;

export function useDrivers() {
  const client = useQueryClient();
  function handleError(error: unknown) {
    if (error instanceof SessionExpired) {
      client.setQueryData(sessionKey, false);
      client.removeQueries({ queryKey: ['private'] });
    }
  }
  const list = useQuery({
    queryKey: driverKey,
    queryFn: async ({ signal }) => {
      try {
        return await getDrivers(signal);
      } catch (error) {
        if (!signal.aborted) handleError(error);
        throw error;
      }
    },
    retry: (attempt, error) => !(error instanceof SessionExpired) && attempt < 1,
  });

  const save = useMutation({
    mutationFn: changeDriver,
    onError: (error: Error) => handleError(error),
    onSuccess: () => client.invalidateQueries({ queryKey: driverKey }),
  });

  return { list, save };
}

