import type { ReactNode } from 'react';
import {Redirect,useIsFocused} from 'expo-router';
import {ActivityIndicator,View,Text,Pressable} from 'react-native';

import { useProfile } from '../queries/useProfile';
import { useVehicles } from '../queries/useVehicles';

export default function VerifiedOnly({children,}: {children: ReactNode;}) {
  const focused = useIsFocused();

  const { profile } = useProfile();

  const vehicles = useVehicles();

  // API Error
  if (profile.isError || vehicles.isError) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <Text>
          Unable to check verification status.
        </Text>

        <Pressable
          onPress={() => {
            void profile.refetch();
            void vehicles.refetch();
          }}
        >
          <Text
            style={{
              color: '#176247',
              padding: 16,
            }}
          >
            Retry
          </Text>
        </Pressable>
      </View>
    );
  }

  // Loading
  if (profile.isPending || vehicles.isPending) {
    return (
      <ActivityIndicator
        style={{ flex: 1 }}
        color="#176247"
      />
    );
  }

  // Business verification
  if (
    profile.data.business_verification_status
    !== 'verified'
  ) {
    return focused
      ? <Redirect href="/profile" />
      : null;
  }

  // Vehicle verification
  const approved = vehicles.data.some(
    v => v.approval_status === 'verified'
  );

  if (!approved) {
    return focused
      ? <Redirect href="/vehicles" />
      : null;
  }

  return <>{children}</>;
}