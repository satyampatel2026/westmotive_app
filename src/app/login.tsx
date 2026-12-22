import { router } from 'expo-router';
import { useState } from 'react';
import PasswordReset from '../components/PasswordReset';
import { Alert } from 'react-native';

import {View,Text,TextInput,Pressable,StyleSheet,ActivityIndicator,} from 'react-native';

import { useLogin } from '../queries/auth';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [validation, setValidation] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const login = useLogin();
  const loading = login.isPending;
  const message = validation || login.error?.message;

  function handleSignIn() {
    if (!email.trim() || !password) {
      setValidation('Email and password are required');
      return;
    }
    setValidation('');
    login.mutate({ email, password });
  }

   function forgotPassword() {
  const address = email.trim().toLowerCase();

  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) ||
    address.length > 100
  ) {
    setValidation('Enter your registered email first.');
    return;
  }

  setValidation('');

  login.reset();

  setResetEmail(address);
}

  return (
    <View style={styles.screen}>
      <View style={styles.card}>

        <Text style={styles.title}>
          West Motive
        </Text>

        <Text style={styles.subtitle}>
          Sign in to manage your fleet
        </Text>

        <View style={styles.field}>
          <Text>Email</Text>

          <TextInput
            style={styles.input}
            placeholder="Enter your email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            accessibilityLabel="Email"
          />
        </View>

        <View style={styles.field}>
          <Text>Password</Text>

          <TextInput
            style={styles.input}
            placeholder="Enter your password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            accessibilityLabel="Password"
          />
        </View>
         <Pressable
  disabled={loading}
  accessibilityRole="button"
  onPress={forgotPassword}
>
  <Text
    style={{
      textAlign: 'right',
      color: '#176247',
      fontWeight: '700',
    }}
  >
    Forgot password?
  </Text>
</Pressable>
{!!resetEmail && (
  <PasswordReset
    email={resetEmail}

    close={() => {
      setResetEmail('');
    }}

    onDone={() => {
      setPassword('');

      setResetEmail('');

      Alert.alert(
        'Password updated',
        'Sign in with your new password.'
      );
    }}
  />
)}
        <Pressable
          accessibilityRole="button"
          style={styles.button}
          onPress={handleSignIn}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>
              Sign In
            </Text>
          )}
        </Pressable>
        <Pressable
  accessibilityRole="button"
  disabled={loading}
  onPress={() => router.push('/register')}
>
  <Text
    style={{
      textAlign: 'center',
      color: '#176247',
      fontWeight: '700',
    }}
  >
    Create an account
  </Text>
</Pressable>
        {message ? (
          <Text style={styles.error}>
            {message}
          </Text>
        ) : null}

      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#F1F5F2',
  },

  card: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    borderRadius: 20,
    gap: 16,
    elevation: 4,
  },

  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#176247',
  },

  subtitle: {
    fontSize: 14,
    color: '#64748B',
  },

  field: {
    gap: 6,
  },

  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#CBD9D0',
    borderRadius: 12,
    paddingHorizontal: 14,
  },

  button: {
    minHeight: 50,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: '#176247',
  },

  buttonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },

  error: {
    color: '#DC2626',
    fontSize: 14,
  },
});