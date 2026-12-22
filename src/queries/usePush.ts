import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { useMutation } from '@tanstack/react-query';
import { Alert } from 'react-native';

import { registerPushToken } from '../services/push';
import { queryClient, sessionKey } from './client';

// Manual registration
export function usePush() {
  return useMutation({
    scope: {
      id: 'push-session',
    },

    mutationFn: () => registerPushToken(),

    retry: false,

    onSuccess: () => {
      Alert.alert(
        'Success',
        'Notifications enabled successfully'
      );
    },

    onError: (error) => {
      Alert.alert(
        'Notification Error',
        error.message
      );
    },
  });
}

// Automatic registration
export function useAutoPush(loggedIn: boolean) {
  const { mutate } = useMutation({
    scope: {
      id: 'push-session',
    },

    mutationFn: async (
      token: Notifications.DevicePushToken | undefined
    ) => {
      if (queryClient.getQueryData(sessionKey) !== true) {
        return;
      }

      await registerPushToken(false, token);
    },

    retry: false,

    onError: () => {
      console.warn('Push sync failed');
    },
  });

  useEffect(() => {
    if (!loggedIn) return;

    // Login par token register karna
    mutate(undefined);

    // Token change par new token register krna
    const listener =
      Notifications.addPushTokenListener((token) => {
        if (token.type === 'android') {
          mutate(token);
        }
      });

    // Cleanup
    return () => {
      listener.remove();
    };
  }, [loggedIn, mutate]);
}