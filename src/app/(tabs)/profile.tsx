import { useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Picker from 'expo-document-picker';
import LogoutButton from '../../components/LogoutButton';
import PasswordReset from '../../components/PasswordReset';
import { useProfile } from '../../queries/useProfile';
import type { Details } from '../../services/profileService';

export default function ProfileScreen() {
  const {profile,save,photo} = useProfile();
  const [draft,setDraft] = useState<Details|null>(null);
  const [reset,setReset] = useState(false);
  const [picking,setPicking] = useState(false);
  const [broken,setBroken] = useState<string>();
  const p = profile.data;
  const busy = picking || photo.isPending || save.isPending;

  async function pick() {
    if (busy) return;
    setPicking(true);
    try {
      const result = await Picker.getDocumentAsync({type:['image/jpeg','image/png'],multiple:false,copyToCacheDirectory:true});
      if (result.canceled) return;
      const {uri,name,size,mimeType} = result.assets[0];
      const type = mimeType || (/\.png$/i.test(name)?'image/png':/\.jpe?g$/i.test(name)?'image/jpeg':'');
      Alert.alert('Replace profile photo?',name,[
        {text:'Cancel',style:'cancel'},
        {text:'Upload',onPress:()=>photo.mutate({uri,name,type,size},{
          onSuccess:()=>setBroken(undefined),
          onError:e=>Alert.alert('Photo upload failed',e.message),
        })},
      ]);
    } catch { Alert.alert('Unable to open file picker'); }
    finally { setPicking(false); }
  }

  if (!p) return <SafeAreaView style={s.page}>
    {profile.isPending ? <ActivityIndicator color="#176247"/> : <>
      <Text style={s.error}>{profile.error?.message || 'Profile unavailable'}</Text>
      <Pressable style={s.action} onPress={()=>profile.refetch()}><Text style={s.link}>Retry</Text></Pressable>
      <LogoutButton />
    </>}
  </SafeAreaView>;

  return <SafeAreaView style={s.page} edges={['top','left','right']}>
    <ScrollView contentContainerStyle={{gap:16,paddingBottom:24}} refreshControl={
      <RefreshControl refreshing={profile.isRefetching} enabled={!busy} onRefresh={()=>{void profile.refetch();}}/>}>
      <Text style={s.title}>My profile</Text>
      {profile.error && <Text style={s.error}>Refresh failed. Showing saved details.</Text>}
      <View style={[s.card,{alignItems:'center'}]}>
        {p.photo_url && broken!==p.photo_url ?
          <Image source={{uri:p.photo_url}} style={s.avatar} accessibilityLabel="Profile photo" onError={()=>setBroken(p.photo_url || '')}/> :
          <View style={s.avatar}><Text style={s.title}>{p.name?.trim().slice(0,1).toUpperCase() || '?'}</Text></View>}
        <Text style={s.name}>{p.name}</Text>
        <Text style={s.note}>{p.email}</Text>
        <Pressable style={s.action} disabled={busy} onPress={pick}>
          <Text style={s.link}>{photo.isPending?'Uploading…':'Change photo'}</Text>
        </Pressable>
        <Text style={s.note}>JPEG or PNG · up to 50 KB</Text>
      </View>
      <View style={s.card}>
        <View style={s.row}>
          <Text style={s.name}>Personal details</Text>
          <Pressable style={s.action} disabled={busy} onPress={()=>{
            save.reset();
            setDraft({name:p.name,mobile:String(p.mobile??''),gender:p.gender||'',personal_address:p.personal_address||''});
          }}><Text style={s.link}>Edit</Text></Pressable>
        </View>
        <Text style={s.note}>Mobile</Text><Text>{p.mobile || 'Not set'}</Text>
        <Text style={s.note}>Gender</Text><Text>{p.gender || 'Not set'}</Text>
        <Text style={s.note}>Address</Text><Text>{p.personal_address || 'Not set'}</Text>
      </View>
      <View style={s.card}>
        <Text style={s.name}>Business</Text>
        <Text>{p.company_name || 'Company not set'}</Text>
        {!!p.business_type && <Text>{p.business_type}</Text>}
        <Text style={s.note}>Verification · {p.business_verification_status || 'Not submitted'}</Text>
        {!!p.business_rejection_reason && <Text style={s.error}>{p.business_rejection_reason}</Text>}
      </View>
      <Pressable style={s.card} disabled={busy} onPress={()=>setReset(true)}>
        <Text style={s.link}>Reset password by email →</Text>
      </Pressable>
      {!busy && <LogoutButton />}
    </ScrollView>

    {reset && <PasswordReset email={p.email} close={()=>setReset(false)} />}
    {draft && <Modal visible animationType="slide" onRequestClose={()=>{if(!busy)setDraft(null);}}>
      <SafeAreaView style={s.page}>
        <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':'height'}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:14,paddingBottom:32}}>
            <View style={s.row}>
              <Text style={s.title}>Edit profile</Text>
              <Pressable disabled={busy} style={s.action} onPress={()=>setDraft(null)}><Text style={s.link}>Cancel</Text></Pressable>
            </View>
            <Text style={s.note}>Sign-in email · {p.email}</Text>
            <Text style={s.link}>Full name</Text>
            <TextInput style={s.input} value={draft.name} editable={!busy} accessibilityLabel="Full name"
              onChangeText={name=>setDraft({...draft,name})} maxLength={100} />
            <Text style={s.link}>Mobile</Text>
            <TextInput style={s.input} value={draft.mobile} editable={!busy} accessibilityLabel="Mobile"
              onChangeText={mobile=>setDraft({...draft,mobile})} keyboardType="phone-pad" maxLength={10} />
            <Text style={s.link}>Gender</Text>
            <View style={s.row}>{['','male','female','other'].map(gender=>
              <Pressable key={gender} disabled={busy} onPress={()=>setDraft({...draft,gender})}
                style={[s.chip,draft.gender===gender && s.selected]}>
                <Text style={draft.gender===gender?s.white:s.link}>{gender||'Unset'}</Text>
              </Pressable>)}</View>
            <Text style={s.link}>Personal address</Text>
            <TextInput multiline style={[s.input,{minHeight:96,textAlignVertical:'top',paddingTop:12}]}
              value={draft.personal_address} editable={!busy} accessibilityLabel="Address" maxLength={1000}
              onChangeText={personal_address=>setDraft({...draft,personal_address})}/>
            {save.error && <Text accessibilityLiveRegion="polite" style={s.error}>{save.error.message}</Text>}
            <Pressable disabled={busy} style={s.button} onPress={()=>save.mutate(draft,{onSuccess:()=>setDraft(null)})}>
              <Text style={s.white}>{busy?'Saving…':'Save changes'}</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>}
  </SafeAreaView>;
}

const s = StyleSheet.create({
  page:{flex:1,backgroundColor:'#F1F5F2',paddingHorizontal:18,paddingTop:16},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:6},
  title:{fontSize:26,fontWeight:'800',color:'#142B23'},
  name:{fontSize:18,fontWeight:'700',color:'#142B23'},
  input:{backgroundColor:'white',borderRadius:12,borderWidth:1,borderColor:'#CBD9D0',minHeight:50,paddingHorizontal:14,color:'#142B23'},
  button:{backgroundColor:'#176247',padding:16,borderRadius:12,alignItems:'center'},
  white:{color:'white',fontWeight:'700'},
  chip:{backgroundColor:'#E0EAE4',borderRadius:24,padding:12},
  selected:{backgroundColor:'#176247'},
  link:{color:'#176247',fontWeight:'700'},
  card:{padding:18,borderRadius:18,backgroundColor:'white',gap:8},
  avatar:{width:92,height:92,borderRadius:46,backgroundColor:'#E0EAE4',alignItems:'center',justifyContent:'center'},
  note:{color:'#50655B'},
  error:{color:'#AD3025'},
  action:{minHeight:44,justifyContent:'center',paddingHorizontal:6},
});

