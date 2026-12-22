import { useEffect } from 'react';
import { useAutoPush } from '../queries/usePush';
import * as Notifications from 'expo-notifications';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack,router} from 'expo-router';
import { View, Text, ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { queryClient,sessionKey} from '../queries/client';
import { useSession } from '../queries/auth';

Notifications.setNotificationHandler({
  handleNotification: async () => {
    const show =
      queryClient.getQueryData(sessionKey) === true;

    return {
      shouldShowBanner: show,
      shouldShowList: show,
      shouldPlaySound: show,
      shouldSetBadge: false,
    };
  },
});

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionRoutes />
    </QueryClientProvider>
  );
}

function SessionRoutes() {
  const session = useSession();
  useAutoPush(session.data === true);
  useEffect(() => {
  if (session.data !== true) return;

  const listener =
    Notifications.addNotificationReceivedListener(
      () => {
        void queryClient.invalidateQueries({
          queryKey: ['private', 'notifications'],
        });
      }
    );

  return () => {
    listener.remove();
  };
}, [session.data]);
useEffect(() => {
  if (session.data !== true) return;

  let last = '';

  function open(
    response: Notifications.NotificationResponse
  ) {
    const { identifier, content } =
      response.notification.request;

    if (identifier === last) return;

    last = identifier;

    Notifications.clearLastNotificationResponse();

    void queryClient.invalidateQueries({
      queryKey: ['private', 'notifications'],
    });

    const id = content.data?.requestId;

    if (
      typeof id === 'string' &&
      /^[1-9][0-9]*$/.test(id)
    ) {
      void queryClient.invalidateQueries({
        queryKey: ['private', 'service-requests'],
      });

      router.navigate({
        pathname: '/services',
        params: {
          requestId: id,
        },
      });
    } else {
      router.navigate('/notifications');
    }
  }

  const tap =
    Notifications.addNotificationResponseReceivedListener(
      open
    );

  const initial =
    Notifications.getLastNotificationResponse();

  if (initial) {
    open(initial);
  }

  return () => {
    tap.remove();
  };
}, [session.data]);
  if (session.isPending) {
    return <View style={styles.container}><ActivityIndicator size="large" color="#176247" /></View>;
  }
  if (session.isError && session.data === undefined) {
    return <View style={styles.container}>
      <Text>Unable to check session</Text>
      <Pressable onPress={() => session.refetch()}><Text style={styles.retry}>Retry</Text></Pressable>
    </View>;
  }
  const loggedIn = session.data === true;
  return (
    <Stack screenOptions={{headerShown: false}}>
      <Stack.Protected guard={!loggedIn}>
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
      </Stack.Protected>
      <Stack.Protected guard={loggedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="notifications" options={{headerShown:true,title:"Notifications",headerTintColor:"#176247"}} />
        <Stack.Screen name="tracking" options={{headerShown:true, title:"Vehicle tracking", headerTintColor:"#176247"}} />
        <Stack.Screen name="trips" options={{headerShown:true, title:"Trips", headerTintColor:"#176247"}} />
      </Stack.Protected>
    </Stack>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F1F5F2',
    gap: 16,
  },

  retry: {
    color: '#176247',
    fontWeight: '700',
    padding: 14,
  },
});



