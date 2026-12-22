import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Picker from 'expo-document-picker';
import { useVehicles, useVehicleChange } from '../../queries/useVehicles';
import { categories, today, validateRc } from '../../services/vehicleService';
import type { Registration, RcFile, Vehicle } from '../../types/vehicle';

const empty: Registration = {
  vehicle_number: '', vehicle_type: '', brand: '', model: '', registration_date: '', expiry_date: '',
};

export default function Vehicles() {
  const list = useVehicles();
  const change = useVehicleChange();
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(empty);
  const [visible, setVisible] = useState(false);
  const [original, setOriginal] = useState<Vehicle>();
  const [file, setFile] = useState<RcFile>();
  const [picking, setPicking] = useState(false);
  const busy = picking || change.isPending;
  const term = search.trim().toLowerCase();
  const rows = (list.data ?? []).filter(v => [v.vehicle_number, v.brand, v.model, v.vehicle_type]
    .join(' ').toLowerCase().includes(term));

  function open(v?: Vehicle) {
    change.reset();
    setOriginal(v);
    setFile(undefined);
    setForm(v ? {
      vehicle_number: v.vehicle_number, vehicle_type: v.vehicle_type,
      brand: v.brand ?? '', model: v.model ?? '',
      registration_date: v.registration_date ?? '', expiry_date: v.expiry_date ?? '',
    } : empty);
    setVisible(true);
  }

  async function pick() {
    try {
      setPicking(true);
      const result = await Picker.getDocumentAsync({
        type: ['image/jpeg', 'application/pdf'], copyToCacheDirectory: true, multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      const type = asset.mimeType || (/\.pdf$/i.test(asset.name) ? 'application/pdf' :
        /\.jpe?g$/i.test(asset.name) ? 'image/jpeg' : '');
      const next = { uri: asset.uri, name: asset.name, size: asset.size, type };
      validateRc(next);
      setFile(next);
    } catch (error) {
      Alert.alert('Could not select RC', error instanceof Error ? error.message : 'Try another file.');
    } finally { setPicking(false); }
  }

  function submit() {
    if (busy) return;
    change.mutate({ action: 'register', original, form, file }, {
      onSuccess: () => {
        setVisible(false);
        setSearch('');
        setFile(undefined);
        Alert.alert('Submitted', 'Admin verification is pending.');
      },
    });
  }

  function toggle(v: Vehicle) {
    const status = v.status === 'active' ? 'inactive' : 'active';
    Alert.alert('Change status', 'Mark ' + v.vehicle_number + ' as ' + status + '?', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Confirm', onPress: () => change.mutate({action:'status', id:v.vehicle_id, status}, {
        onError: error => Alert.alert('Status update failed', error.message),
      })},
    ]);
  }

  function field(key: keyof Registration, label: string) {
    return <View style={{gap:6}}>
      <Text style={s.link}>{label}</Text>
      <TextInput style={s.input} value={form[key]} editable={!busy} accessibilityLabel={label}
        autoCapitalize={key === 'vehicle_number' ? 'characters' : 'words'} autoCorrect={false}
        onChangeText={value => setForm(prev => ({...prev, [key]:value}))} />
    </View>;
  }

  return <SafeAreaView style={s.page} edges={['top','left','right']}>
    <View style={s.row}>
      <Text style={s.title}>Vehicles</Text>
      <Pressable accessibilityRole="button" style={s.button} disabled={busy} onPress={() => open()}>
        <Text style={s.white}>+ Add vehicle</Text>
      </Pressable>
    </View>
    <TextInput style={s.input} value={search} onChangeText={setSearch} placeholder="Number, brand, model or type"
      accessibilityLabel="Search vehicles" placeholderTextColor="#60756B" />
    {list.isPending && <ActivityIndicator color="#176247" />}
    {list.error && <Text style={s.error} onPress={() => list.refetch()}>{list.error.message} Tap to retry.</Text>}
    <FlatList data={rows} keyExtractor={v => String(v.vehicle_id)} refreshing={list.isRefetching}
      onRefresh={() => list.refetch()} keyboardShouldPersistTaps="handled"
      ListEmptyComponent={list.isSuccess ? <Text style={s.note}>{term ? 'No matches.' : 'Add your first vehicle above.'}</Text> : undefined}
      renderItem={({item:v}) => {
        const active = v.status === 'active';
        const expired = !v.expiry_date || v.expiry_date < today();
        const allowed = v.approval_status === 'verified' && !expired;
        return <View style={s.card}>
          <View style={s.row}>
            <Text style={s.name}>{v.vehicle_number}</Text>
            <Text style={allowed ? s.link : s.note}>{v.approval_status}</Text>
          </View>
          <Text style={s.note}>{[v.vehicle_type,v.brand,v.model].filter(Boolean).join(' · ')}</Text>
          <Text style={expired ? s.error : s.note}>RC expiry · {v.expiry_date || 'Missing'}</Text>
          <Text style={s.note}>Status · {v.status}</Text>
          {!!v.rejection_reason && <Text style={s.error}>{v.rejection_reason}</Text>}
          <View style={s.row}>
            <Pressable style={s.action} disabled={busy} onPress={() => open(v)}><Text style={s.link}>Edit registration</Text></Pressable>
            {(active || allowed) && <Pressable style={s.action} disabled={busy} onPress={() => toggle(v)}>
              <Text style={active ? s.error : s.link}>{active ? 'Deactivate' : 'Activate'}</Text>
            </Pressable>}
          </View>
        </View>;
      }} />
    <Modal visible={visible} animationType="slide" onRequestClose={() => { if (!busy) setVisible(false); }}>
      <SafeAreaView style={{flex:1,backgroundColor:'#F1F5F2'}}>
        <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView contentContainerStyle={{padding:18,gap:14}} keyboardShouldPersistTaps="handled">
            <View style={s.row}>
              <Text style={s.title}>{original ? 'Edit vehicle' : 'Add vehicle'}</Text>
              <Pressable style={s.action} disabled={busy} onPress={() => setVisible(false)}><Text style={s.link}>Cancel</Text></Pressable>
            </View>
            {field('vehicle_number','Registration number')}
            <Text style={s.link}>Vehicle type</Text>
            <View style={s.row}>{categories.map(c =>
              <Pressable key={c} disabled={busy} style={[s.chip,form.vehicle_type === c && s.selected]}
                onPress={() => setForm({...form,vehicle_type:c})}>
                <Text style={form.vehicle_type === c ? s.white : s.link}>{c}</Text>
              </Pressable>)}</View>
            {field('brand','Brand (optional)')}
            {field('model','Model (optional)')}
            {field('registration_date','Registration date (YYYY-MM-DD)')}
            {field('expiry_date','RC expiry (YYYY-MM-DD)')}
            <Text style={s.note}>RC · JPEG or PDF up to 200 KB</Text>
            <Pressable style={s.chip} disabled={busy} onPress={pick}>
              <Text style={s.link}>{file?.name || (original?.has_rc ? 'Keep existing RC · Tap to replace' : 'Select RC file')}</Text>
            </Pressable>
            {file && <Text style={s.link} onPress={() => { if (!busy) setFile(undefined); }}>Remove selection</Text>}
            {original && <Text style={s.error}>Saving this edit sends the vehicle back for admin verification.</Text>}
            {change.error && <Text accessibilityLiveRegion="polite" style={s.error}>{change.error.message}</Text>}
            <Pressable accessibilityRole="button" disabled={busy} style={s.button} onPress={submit}>
              <Text style={s.white}>{change.isPending ? 'Submitting…' : 'Submit for verification'}</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  </SafeAreaView>;
}
const s = StyleSheet.create({
  page:{flex:1,backgroundColor:'#F1F5F2',paddingHorizontal:18,paddingTop:14,gap:14},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6,flexWrap:'wrap'},
  title:{fontSize:26,fontWeight:'800',color:'#142B23'},
  name:{fontSize:18,fontWeight:'700',color:'#142B23'},
  input:{backgroundColor:'white',borderRadius:12,borderWidth:1,borderColor:'#CBD9D0',minHeight:50,paddingHorizontal:14,color:'#142B23'},
  button:{backgroundColor:'#176247',padding:14,borderRadius:12,alignItems:'center'},
  white:{color:'white',fontWeight:'700'},
  chip:{backgroundColor:'#E0EAE4',borderRadius:24,padding:12},
  selected:{backgroundColor:'#176247'},
  link:{color:'#176247',fontWeight:'700'},
  card:{padding:16,paddingBottom:6,borderRadius:18,backgroundColor:'white',gap:7,marginBottom:12},
  note:{color:'#50655B'},
  error:{color:'#AD3025'},
  action:{minHeight:46,justifyContent:'center'},
});


