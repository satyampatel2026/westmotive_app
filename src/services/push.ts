import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { CLIENT_API } from '../config/api';

export async function registerPushToken(askPermission = true,refreshedToken?: Notifications.DevicePushToken) {
  // 1. Android notification channel
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(
      'westmotive',
      {
        name: 'Westmotive',
        importance: Notifications.AndroidImportance.HIGH,
      }
    );
  }

  // 2. Check existing permission
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  if (!askPermission && existingStatus !== 'granted') {return;}

  let finalStatus = existingStatus;

  // 3. Request permission
  if (existingStatus !== 'granted') {
    const { status } =
      await Notifications.requestPermissionsAsync();

    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    throw new Error('Notification permission nahi mili');
  }

  if (Platform.OS !== 'android') {
    throw new Error('Abhi sirf Android supported hai');
  }

  // 4. Get Firebase token
  const token =refreshedToken ?? (await Notifications.getDevicePushTokenAsync());

  // 5. Save token in backend
  const response = await fetch(
    `${CLIENT_API}/push-token`,
    {
      method: 'POST',

      credentials: 'include',

      headers: {
        'Content-Type': 'application/json',
      },

      body: JSON.stringify({
        fcm_token: token.data,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(
      data.message || 'Token save nahi hua'
    );
  }

  return data;
}

export async function removePushToken() {
  if (Platform.OS !== 'android') return;

  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 5000);

  try {
    const token =
      await Notifications.getDevicePushTokenAsync();

    const response = await fetch(
      `${CLIENT_API}/push-token`,
      {
        method: 'DELETE',

        credentials: 'include',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify({
          fcm_token: token.data,
        }),

        signal: controller.signal,
      }
    );

    if (!response.ok) {
      throw new Error('Token remove nahi hua');
    }

    const data = await response.json();

    if (!data.success) {
      throw new Error(data.message);
    }

    return data;

  } catch (error) {
    console.warn('Push token removal failed', error);

  } finally {
    clearTimeout(timeout);
  }
}