import { removePushToken } from '../services/push';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { checkClientAuth, loginClient, logoutClient,registerClient,getClientTerms} from '../services/authService';
import { sessionKey } from './client';

export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: () => checkClientAuth(),
    retry: false,
    staleTime: 0,
  });
}

export function useLogin() {
  const client = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: async ({email, password}: {email: string; password: string}) => {
      await loginClient(email, password);   
      if (!(await checkClientAuth())) throw new Error('Login cookie verify nahi hui.');
    },
    onSuccess: async () => {
      await client.cancelQueries({queryKey: sessionKey});
      client.removeQueries({queryKey: ['private']});
      client.setQueryData(sessionKey, true);
    },
  });
}

export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationKey: ['logout'],
    scope: {id: 'push-session',},
    mutationFn: async () => {
      // पहले Firebase token हटाओ
      await removePushToken();
      // फिर logout करो
      return logoutClient();
    },

    onSuccess: async () => {
      await client.cancelQueries({
        queryKey: sessionKey,
      });
      client.setQueryData(sessionKey, false);
      client.removeQueries({
        queryKey: ['private'],
      });
    },
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: registerClient,
    retry: false,
    gcTime: 0,
  });
}

export function useTerms() {
  return useQuery({
    queryKey: ['client-terms'],

    queryFn: ({ signal }) =>
      getClientTerms(signal),

    staleTime: 1000 * 60 * 5,

    retry: 1,
  });
}