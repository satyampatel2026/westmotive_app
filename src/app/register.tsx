import { useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform,
  Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useRegister, useTerms } from '../queries/auth';

const fields = [
  ['name', 'Full name'],
  ['email', 'Email address'],
  ['mobile', 'Mobile number'],
  ['password', 'Password'],
  ['confirm', 'Confirm password'],
] as const;

const empty = { name: '', email: '', mobile: '', password: '', confirm: '' };

function validate(form: typeof empty) {
  const name = form.name.trim();
  const email = form.email.trim();
  if ((name.match(/\p{L}/gu) ?? []).length < 3 ||
      !/^[\p{L}\p{M} .'’-]+$/u.test(name)) {
    return 'Enter a full name with at least three letters.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address.';
  if (!/^[6-9]\d{9}$/.test(form.mobile)) return 'Enter a 10-digit mobile number starting with 6–9.';
  if (form.password.length < 8) return 'Use at least 8 characters for your password.';
  if (new TextEncoder().encode(form.password).length > 72) return 'Password too long. Use at most 72 UTF-8 bytes.';
  if (form.password !== form.confirm) return 'Passwords do not match.';
  return '';
}

export default function RegisterScreen() {
  const [form, setForm] = useState(empty);
  const [visible, setVisible] = useState(false);
  const [reading, setReading] = useState(false);
  const [acceptedVersion, setAcceptedVersion] = useState('');
  const [error, setError] = useState('');
  const lock = useRef(false);
  const terms = useTerms();
  const registration = useRegister();
  const busy = registration.isPending;
  const version = terms.data?.version;
  const accepted = !!version && acceptedVersion === version;

  function goToLogin() {
    if (router.canGoBack()) router.back();
    else router.replace('/login');
  }

  async function submit() {
    if (lock.current) return;
    const problem = validate(form);
    if (problem) return setError(problem);
    if (!version || !accepted) return setError('Please accept the current Terms & Conditions.');
    lock.current = true;
    setError('');
    try {
      await registration.mutateAsync({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        mobile: form.mobile,
        password: form.password,
        termsAccepted: accepted,
        termsVersion: version,
      });
      setForm(empty);
      setAcceptedVersion('');
      Alert.alert('Account created', 'Sign in with your email and password.');
      goToLogin();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Registration failed. Please try again.');
      void terms.refetch();
    } finally {
      lock.current = false;
    }
  }

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView style={{flex: 1}} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.container}>
          <View style={s.card}>
            <Text style={s.brand}>West Motive</Text>
            <Text style={s.heading}>Create your account</Text>

            {fields.map(([key, label]) => {
              const secret = key === 'password' || key === 'confirm';
              return (
                <View key={key} style={{gap: 6}}>
                  <Text style={s.label}>{label}</Text>
                  <TextInput
                    style={s.input}
                    accessibilityLabel={label}
                    value={form[key]}
                    editable={!busy}
                    autoCorrect={false}
                    autoCapitalize={key === 'name' ? 'words' : 'none'}
                    keyboardType={key === 'mobile' ? 'phone-pad' : key === 'email' ? 'email-address' : 'default'}
                    secureTextEntry={secret && !visible}
                    maxLength={secret || key === 'mobile' ? undefined : 100}
                    placeholder={key === 'password' ? 'At least 8 characters' : label}
                    placeholderTextColor="#697B75"
                    onChangeText={text => {
                      const value = key === 'mobile' ? text.replace(/\D/g, '').slice(0, 10) : text;
                      setForm(previous => ({...previous, [key]: value}));
                      setError('');
                    }}
                  />
                </View>
              );
            })}

            <View style={s.row}>
              <Text style={s.label}>Show passwords</Text>
              <Switch accessibilityLabel="Show passwords" value={visible} onValueChange={setVisible} />
            </View>

            {terms.isPending ? <ActivityIndicator color="#176247" /> :
              !terms.data ? (
                <Pressable accessibilityRole="button" onPress={() => void terms.refetch()}>
                  <Text style={s.error}>Terms unavailable. Tap to retry.</Text>
                </Pressable>
              ) : (
                <View style={s.row}>
                  <Pressable style={{flex: 1}} accessibilityRole="button" onPress={() => setReading(true)}>
                    <Text style={s.link}>Read Terms & Conditions</Text>
                  </Pressable>
                  <Text style={s.label}>I agree</Text>
                  <Switch
                    accessibilityLabel="Accept Terms and Conditions"
                    disabled={busy}
                    value={accepted}
                    onValueChange={on => {
                      setAcceptedVersion(on && version ? version : '');
                      setError('');
                    }}
                  />
                </View>
              )}

            {error ? <Text accessibilityLiveRegion="polite" style={s.error}>{error}</Text> : null}
            <Pressable accessibilityRole="button" disabled={busy || !version}
              style={[s.button, (busy || !version) && {opacity: 0.55}]} onPress={submit}>
              {busy ? <ActivityIndicator color="white" /> : <Text style={s.primary}>Create Account</Text>}
            </Pressable>
            <Pressable accessibilityRole="button" disabled={busy} onPress={goToLogin}>
              <Text style={[s.link, {textAlign: 'center'}]}>Already registered? Sign In</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={reading} animationType="slide" onRequestClose={() => setReading(false)}>
        <SafeAreaView style={[s.screen, {padding: 20, gap: 16}]}>
          <Text style={s.heading}>Terms & Conditions · {version}</Text>
          <ScrollView style={{flex: 1}}>
            <Text selectable style={{color: '#243D34', lineHeight: 23}}>{terms.data?.content}</Text>
          </ScrollView>
          <Pressable accessibilityRole="button" style={s.button} onPress={() => setReading(false)}>
            <Text style={s.primary}>Back to registration</Text>
          </Pressable>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: {flex: 1, backgroundColor: '#F1F5F2'},
  container: {flexGrow: 1, justifyContent: 'center', padding: 18},
  card: {backgroundColor: '#fff', borderRadius: 20, padding: 22, gap: 15, elevation: 3},
  brand: {color: '#176247', fontWeight: '800', fontSize: 28},
  heading: {color: '#193B30', fontWeight: '700', fontSize: 21},
  label: {color: '#243D34', fontWeight: '600'},
  input: {minHeight: 50, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: '#CBD9D0', color: '#193B30'},
  row: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  link: {color: '#176247', fontWeight: '700', paddingVertical: 10},
  button: {backgroundColor: '#176247', borderRadius: 12, minHeight: 50, alignItems: 'center', justifyContent: 'center'},
  primary: {color: '#fff', fontSize: 16, fontWeight: '700'},
  error: {color: '#B42318'},
});
