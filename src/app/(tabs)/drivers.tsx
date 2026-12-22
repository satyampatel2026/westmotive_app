import VerifiedOnly from '../../components/VerifiedOnly';
import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDrivers } from '../../queries/useDrivers';
import { todayInIndia, type Driver, type DriverForm } from '../../services/driverService';

const fields = {
  name: 'Full name', mobile: 'Mobile number',
  licence_number: 'Licence number', licence_expiry: 'Licence expiry (YYYY-MM-DD)',
};
const empty = { name: '', mobile: '', licence_number: '', licence_expiry: '' };
const filters = ['All', 'Active', 'Inactive'] as const;

export default function Screen() {
  return (
    <VerifiedOnly>
      <Drivers />
    </VerifiedOnly>
  );
}

function Drivers() {
  const { list, save } = useDrivers();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<typeof filters[number]>('All');
  const [form, setForm] = useState<DriverForm | null>(null);
  const [id, setId] = useState<number>();
  const drivers = list.data ?? [];
  const term = search.trim().toLowerCase();
  const visible = drivers.filter(d =>
    (filter === 'All' || d.status === filter.toLowerCase()) &&
    [d.name, d.mobile, d.licence_number].join(' ').toLowerCase().includes(term)
  );

  function open(driver?: Driver) {
    save.reset();
    setId(driver?.driver_id);
    setForm(driver ? {
      name: driver.name, mobile: String(driver.mobile), licence_number: driver.licence_number,
      licence_expiry: driver.licence_expiry?.slice(0, 10) || '',
    } : empty);
  }

  function submit() {
    if (!form || save.isPending) return;
    save.mutate({ kind: 'save', id, form }, {
      onSuccess: () => {
        setForm(null);
        setFilter('All');
        setSearch('');
      },
    });
  }

  function toggle(d: Driver) {
    const status = d.status === 'active' ? 'inactive' : 'active';
    Alert.alert('Change status', 'Mark ' + d.name + ' as ' + status + '?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', onPress: () => save.mutate({ kind: 'status', id: d.driver_id, status }, {
        onError: error => Alert.alert('Status update failed', error.message),
      }) },
    ]);
  }

  return (
    <SafeAreaView style={s.page} edges={['top', 'left', 'right']}>
      <View style={s.row}>
        <Text style={s.title}>Drivers</Text>
        <Pressable accessibilityRole="button" disabled={save.isPending} onPress={() => open()} style={s.button}>
          <Text style={s.white}>+ Add driver</Text>
        </Pressable>
      </View>
      <TextInput style={s.input} accessibilityLabel="Search drivers" placeholder="Name, mobile or licence"
        placeholderTextColor="#687D73" value={search} onChangeText={setSearch} />
      <View style={s.row}>
        {filters.map(f => (
          <Pressable key={f} accessibilityRole="button" accessibilityState={{selected: filter === f}}
            onPress={() => setFilter(f)} style={[s.chip, filter === f && s.selected]}>
            <Text style={filter === f ? s.white : s.link}>{f}</Text>
          </Pressable>
        ))}
        <Text style={s.note}>{visible.length}</Text>
      </View>
      {list.isPending && <ActivityIndicator color="#176247" />}
      {list.error && <Text style={s.error} onPress={() => list.refetch()}>{list.error.message} Tap to retry.</Text>}
      <FlatList style={{flex:1}} data={visible} keyExtractor={d => String(d.driver_id)}
        keyboardShouldPersistTaps="handled" refreshing={list.isRefetching} onRefresh={() => list.refetch()}
        ListEmptyComponent={list.isSuccess ? <Text style={s.note}>{drivers.length ? 'No matching drivers.' : 'Add your first driver above.'}</Text> : undefined}
        renderItem={({item: d}) => {
          const expiry = d.licence_expiry?.slice(0,10);
          const active = d.status === 'active';
          return <View style={s.card}>
            <View style={s.row}>
              <Text style={[s.name,{flex:1}]}>{d.name}</Text>
              <Text style={active ? s.link : s.note}>{active ? 'Active' : 'Inactive'}</Text>
            </View>
            <Text style={s.note}>{d.mobile}</Text>
            <Text style={s.note}>Licence · {d.licence_number}</Text>
            {expiry && expiry < todayInIndia()
              ? <Text style={s.error}>Expired · {expiry}</Text>
              : <Text style={s.note}>Expires · {expiry || 'Unknown'}</Text>}
            <View style={s.row}>
              <Pressable accessibilityRole="button" disabled={save.isPending} onPress={() => open(d)} style={s.action}>
                <Text style={s.link}>Edit driver</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={save.isPending} onPress={() => toggle(d)} style={s.action}>
                <Text style={active ? s.error : s.link}>{active ? 'Deactivate' : 'Activate'}</Text>
              </Pressable>
            </View>
          </View>;
        }} />
      <Modal visible={!!form} animationType="slide" onRequestClose={() => { if (!save.isPending) setForm(null); }}>
        <SafeAreaView style={{flex:1,backgroundColor:'#F1F5F2'}}>
          <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            {form && <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:14}}>
              <View style={s.row}>
                <Text style={s.title}>{id ? 'Edit driver' : 'Add driver'}</Text>
                <Pressable disabled={save.isPending} onPress={() => setForm(null)} style={s.action}>
                  <Text style={s.link}>Cancel</Text>
                </Pressable>
              </View>
              {(Object.keys(fields) as (keyof DriverForm)[]).map(key =>
                <View key={key} style={{gap:6}}>
                  <Text style={s.link}>{fields[key]}</Text>
                  <TextInput style={s.input} value={form[key]} accessibilityLabel={fields[key]}
                    onChangeText={value => setForm({...form, [key]: value})}
                    keyboardType={key === 'mobile' ? 'phone-pad' : 'default'}
                    autoCapitalize={key === 'licence_number' ? 'characters' : 'words'}
                    autoCorrect={false} editable={!save.isPending} />
                </View>)}
              {save.error && <Text accessibilityLiveRegion="polite" style={s.error}>{save.error.message}</Text>}
              <Pressable accessibilityRole="button" style={s.button} disabled={save.isPending} onPress={submit}>
                <Text style={s.white}>{save.isPending ? 'Saving…' : 'Save driver'}</Text>
              </Pressable>
            </ScrollView>}
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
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

