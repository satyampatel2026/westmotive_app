import VerifiedOnly from '../components/VerifiedOnly';
import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTrips } from '../queries/useTrips';
import { availableActions, displayTime, indiaTime, type Booking, type Next, type Trip } from '../services/tripService';

const fields = {
  start_location: 'From', end_location: 'To',
  scheduled_start: 'Start · IST (YYYY-MM-DD HH:mm)',
  scheduled_end: 'End · IST (YYYY-MM-DD HH:mm)',
};
const actions = { ongoing:'Start trip', cancelled:'Cancel trip', completed:'Complete trip' };
const filters = ['All','Scheduled','Ongoing','Completed','Cancelled'];
function initial(): Booking {
  const now = Date.now();
  return {vehicle_id:0, driver_id:0, start_location:'', end_location:'',
    scheduled_start:indiaTime(now + 3600000), scheduled_end:indiaTime(now + 7200000)};
}

function Choice({title, rows, value, choose}: {
  title:string; rows:{id:number; label:string}[]; value:number; choose:(id:number)=>void;
}) {
  const [text,setText] = useState('');
  const [expanded,setExpanded] = useState(false);
  const current = rows.find(row => row.id === value);
  const matches = rows.filter(row => row.label.toLowerCase().includes(text.trim().toLowerCase()));
  return <View style={{gap:6}}>
    <Text style={s.link}>{title}</Text>
    {!rows.length ? <Text style={s.error}>No eligible {title.toLowerCase()} available.</Text> :
      <Pressable style={s.input} accessibilityRole="button" onPress={()=>setExpanded(!expanded)}>
        <Text style={{color:'#142B23',paddingVertical:14}}>{current?.label || 'Select ' + title.toLowerCase()}  ▾</Text>
      </Pressable>}
    {expanded && <>
      <TextInput style={s.input} value={text} onChangeText={setText} accessibilityLabel={'Search '+title}
        placeholder="Search" placeholderTextColor="#52645D" />
      {matches.slice(0,10).map(row=><Pressable key={row.id} style={s.action} onPress={()=>{
        choose(row.id); setExpanded(false); setText('');
      }}><Text style={s.link}>{row.label}</Text></Pressable>)}
      {!matches.length && <Text style={s.note}>No matches</Text>}
      {matches.length > 10 && <Text style={s.note}>Showing 10 results. Type to narrow your search.</Text>}
    </>}
  </View>;
}

export default function Screen() {
  return (
    <VerifiedOnly>
      <Trips />
    </VerifiedOnly>
  );
}

   function Trips() {
  const [open,setOpen] = useState(false);
  const [form,setForm] = useState(initial);
  const [filter,setFilter] = useState('All');
  const [search,setSearch] = useState('');
  const {list,options,save} = useTrips(open);
  const fleet = options.data;
  const selected = fleet?.vehicles.some(v=>v.vehicle_id === form.vehicle_id) &&
    fleet.drivers.some(d=>d.driver_id === form.driver_id);
  const visible = (list.data ?? []).filter(t=>
    (filter === 'All' || t.status === filter.toLowerCase()) &&
    [t.vehicle_number,t.driver_name,t.start_location,t.end_location].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  function transition(trip:Trip, status:Next) {
    Alert.alert(actions[status] + '?',trip.vehicle_number + ' · ' + trip.start_location + ' → ' + trip.end_location,[
      {text:'Go back',style:'cancel'},
      {text:actions[status],style:status === 'cancelled' ? 'destructive' : 'default',
        onPress:()=>save.mutate({trip,status},{onError:e=>Alert.alert('Could not update trip',e.message)})},
    ]);
  }
  function submit() {
    if (!selected || save.isPending) return;
    save.mutate({booking:form},{onSuccess:()=>{
      setOpen(false); setSearch(''); setFilter('All');
      Alert.alert('Trip scheduled','Pull down on the list to check for changes.');
    }});
  }
  return <SafeAreaView style={s.page} edges={['bottom','left','right']}>
    <View style={s.row}>
      <Text style={s.name}>{visible.length} trips · IST</Text>
      <Pressable style={s.button} disabled={save.isPending} onPress={()=>{
        save.reset(); setForm(initial()); setOpen(true);
      }}><Text style={s.white}>+ New trip</Text></Pressable>
    </View>
    <TextInput style={s.input} placeholder="Vehicle, driver or location" placeholderTextColor="#52645D"
      value={search} onChangeText={setSearch} accessibilityLabel="Search trips" />
    <View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>
      {filters.map(f=><Pressable key={f} onPress={()=>setFilter(f)} style={[s.chip,filter===f && s.selected]}>
        <Text style={filter===f?s.white:s.link}>{f}</Text>
      </Pressable>)}
    </ScrollView></View>
    {(list.isPending || (save.isPending && !open)) && <ActivityIndicator color="#176247" />}
    {list.error && <Text style={s.error} onPress={()=>list.refetch()}>{list.error.message} Tap to retry.</Text>}
    <FlatList data={visible} keyExtractor={t=>String(t.trip_id)} refreshing={list.isRefetching}
      onRefresh={()=>list.refetch()} keyboardShouldPersistTaps="handled"
      ListEmptyComponent={list.isSuccess ? <Text style={s.note}>{list.data.length?'No matching trips.':'Schedule your first trip above.'}</Text>:undefined}
      renderItem={({item:t})=><View style={s.card}>
        <View style={s.row}>
          <Text style={s.link}>{t.vehicle_number}</Text>
          <Text style={t.status==='cancelled'?s.error:s.note}>{t.status.toUpperCase()}</Text>
        </View>
        <Text style={s.name}>{t.start_location} → {t.end_location}</Text>
        <Text style={s.note}>{t.driver_name}</Text>
        <Text style={s.note}>{displayTime(t.scheduled_start)} → {displayTime(t.scheduled_end)}</Text>
        {!!t.actual_start && <Text style={s.note}>Started · {displayTime(t.actual_start)}</Text>}
        {!!t.actual_end && <Text style={s.note}>Finished · {displayTime(t.actual_end)}</Text>}
        {t.status==='scheduled' && <Text style={s.note}>Start within the scheduled window.</Text>}
        <View style={s.row}>{availableActions(t.status).map(status=>
          <Pressable key={status} style={s.action} disabled={save.isPending} onPress={()=>transition(t,status)}>
            <Text style={status==='cancelled'?s.error:s.link}>{actions[status]}</Text>
          </Pressable>)}</View>
      </View>} />
    <Modal visible={open} animationType="slide" onRequestClose={()=>{if(!save.isPending)setOpen(false);}}>
      <SafeAreaView style={{flex:1,backgroundColor:'#F1F5F2'}}>
        <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':'height'}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:14}}>
            <View style={s.row}>
              <Text style={s.title}>New trip</Text>
              <Pressable style={s.action} disabled={save.isPending} onPress={()=>setOpen(false)}><Text style={s.link}>Close</Text></Pressable>
            </View>
            <Text style={s.note}>Choose an active driver and verified vehicle. Both documents must stay valid through the trip end.</Text>
            {options.isFetching && <ActivityIndicator />}
            {options.error && <Text style={s.error} onPress={()=>options.refetch()}>{options.error.message} Tap to retry.</Text>}
            {fleet && <>
              <Choice title="Vehicle" value={form.vehicle_id} choose={vehicle_id=>setForm(p=>({...p,vehicle_id}))}
                rows={fleet.vehicles.map(v=>({id:v.vehicle_id,label:v.vehicle_number+' · '+v.vehicle_type}))} />
              <Choice title="Driver" value={form.driver_id} choose={driver_id=>setForm(p=>({...p,driver_id}))}
                rows={fleet.drivers.map(d=>({id:d.driver_id,label:d.name+' · '+d.mobile}))} />
            </>}
            {(Object.keys(fields) as (keyof typeof fields)[]).map(key=>
              <View key={key} style={{gap:6}}>
                <Text style={s.link}>{fields[key]}</Text>
                <TextInput style={s.input} editable={!save.isPending} value={form[key]} accessibilityLabel={fields[key]}
                  onChangeText={value=>setForm(p=>({...p,[key]:value}))} />
              </View>)}
            {save.error && <Text accessibilityLiveRegion="polite" style={s.error}>{save.error.message}</Text>}
            <Pressable style={[s.button,(!selected || save.isPending || options.isFetching || options.isError) && {opacity:0.5}]}
              disabled={!selected || save.isPending || options.isFetching || options.isError} onPress={submit}>
              <Text style={s.white}>{save.isPending?'Scheduling…':'Schedule trip'}</Text>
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


