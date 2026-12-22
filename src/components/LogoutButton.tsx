import { Pressable, Text, Alert } from 'react-native';
import { useIsMutating } from '@tanstack/react-query';
import { useLogout } from '../queries/auth';

export default function LogoutButton() {
  const logout = useLogout();
  const busy = useIsMutating({ mutationKey: ['logout'] }) > 0;
  return (
    <Pressable accessibilityRole="button" disabled={busy}
      style={{alignSelf:'flex-end',padding:14,backgroundColor:'#FEE2E2',borderRadius:12}}
      onPress={() => logout.mutate(undefined, {
        onError: () => Alert.alert('Logout failed', 'Please try again'),
      })}>
      <Text style={{color:'#991B1B'}}>{busy ? 'Logging out…' : 'Logout'}</Text>
    </Pressable>
  );
}
