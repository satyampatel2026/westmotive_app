import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useResetPassword } from '../queries/useProfile';

export default function PasswordReset({email,close,onDone,}:{email:string;close:()=>void;onDone?: () => void;}) {
  const reset = useResetPassword();
  const [stage,setStage] = useState<'send'|'verify'|'reset'>('send');
  const [otp,setOtp] = useState('');
  const [token,setToken] = useState('');
  const [password,setPassword] = useState('');
  const [confirm,setConfirm] = useState('');
  const [error,setError] = useState('');
  const busy = reset.isPending;

  async function submit() {
    if (busy) return;
    setError('');
    try {
      if (stage==='send') {
        await reset.mutateAsync({step:'send',email});
        setStage('verify');
      } else if (stage==='verify') {
        const resetToken = await reset.mutateAsync({step:'verify',email,otp});
        setOtp('');
        setToken(resetToken);
        setStage('reset');
      } else {
        if (password!==confirm) throw Error('Passwords do not match.');
        await reset.mutateAsync({step:'reset',resetToken:token,newPassword:password});
        onDone?.();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Try again.');
    } finally { reset.reset(); }
  }
  function restart() {
    setOtp(''); setToken(''); setPassword(''); setConfirm(''); setError(''); setStage('send');
  }
  return <Modal visible animationType="slide" onRequestClose={()=>{if(!busy)close();}}>
    <SafeAreaView style={{flex:1,backgroundColor:'#F1F5F2'}}>
      <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':'height'}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:22,gap:16}}>
          <Pressable disabled={busy} onPress={close}><Text style={s.link}>Close</Text></Pressable>
          <Text style={{fontSize:26,fontWeight:'800',color:'#142B23'}}>Reset password</Text>
          <Text>{email}</Text>
          {stage==='send' && <Text>Request a six-digit code at your registered email address.</Text>}
          {stage==='verify' && <>
            <Text>Enter the six-digit code from your email.</Text>
            <TextInput style={s.input} value={otp} editable={!busy} onChangeText={setOtp}
              accessibilityLabel="Email code" keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} />
          </>}
          {stage==='reset' && <>
            <Text>New password · 8 characters minimum, 72 bytes maximum</Text>
            <TextInput style={s.input} value={password} editable={!busy} onChangeText={setPassword}
              secureTextEntry autoCapitalize="none" autoCorrect={false} accessibilityLabel="New password" />
            <Text>Confirm new password</Text>
            <TextInput style={s.input} value={confirm} editable={!busy} onChangeText={setConfirm}
              secureTextEntry autoCapitalize="none" autoCorrect={false} accessibilityLabel="Confirm password" />
            <Text>After saving, sign in again with your new password.</Text>
          </>}
          {!!error && <Text accessibilityLiveRegion="polite" style={{color:'#AD3025'}}>{error}</Text>}
          <Pressable disabled={busy} onPress={submit} style={{backgroundColor:'#176247',padding:16,borderRadius:12}}>
            <Text style={{textAlign:'center',color:'white',fontWeight:'700'}}>{busy?'Please wait…':
              stage==='send'?'Send code':stage==='verify'?'Verify code':(onDone ? 'Reset password' : 'Reset and sign out')}</Text>
          </Pressable>
          {stage!=='send' && <Pressable disabled={busy} onPress={restart}><Text style={s.link}>Start over with a new code</Text></Pressable>}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </Modal>;
}
const s = StyleSheet.create({
  link:{paddingVertical:12,color:'#176247',fontWeight:'700'},
  input:{minHeight:50,paddingHorizontal:14,backgroundColor:'white',color:'#142B23',borderRadius:12},
});
