import VerifiedOnly from '../components/VerifiedOnly';
import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Linking, Modal, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTracking } from '../queries/useTracking';
import { mapsUrl,stateOf,validPoint,type Point,type Tracked } from '../services/tracking';

function stamp(value:string) {
  const ms=Date.parse(value);
  return Number.isFinite(ms)?new Date(ms+330*60000).toISOString().slice(0,19).replace('T',' ')+' IST':'Unknown time';
}

function Position({point}:{point:Point}) {
  const coords=point.latitude.toFixed(5)+', '+point.longitude.toFixed(5);
  return <View style={{gap:4}}>
    <Text style={s.note}>{stamp(point.receivedAt)}</Text>
    <Text selectable>{coords}{Number.isFinite(point.accuracy)?'  ±'+Math.round(point.accuracy!)+' m':''}</Text>
    <Pressable style={s.action} accessibilityRole="button" onPress={()=>{
      Linking.openURL(mapsUrl(point)).catch(()=>Alert.alert('Unable to open Google Maps'));
    }}><Text style={s.link}>Open in Google Maps ↗</Text></Pressable>
  </View>;
}

const filters=['All','Live','Last known','No location'];

export default function Screen() {
  return (
    <VerifiedOnly>
      <Tracking />
    </VerifiedOnly>
  );
}

  function Tracking() {
  const [selected,setSelected]=useState<Tracked|null>(null);
  const [filter,setFilter]=useState('All');
  const [search,setSearch]=useState('');
  const {fleet,history,now,link}=useTracking(selected?.vehicle_id??null);
  const rows=(fleet.data?.rows??[]).map(v=>({
    ...v,state:stateOf(v,fleet.data!,Math.max(fleet.dataUpdatedAt,now)),
  }));
  const visible=rows.filter(v=>(filter==='All'||filter===v.state) &&
    v.vehicle_number.toLowerCase().includes(search.trim().toLowerCase()));

  function invite(vehicle:Tracked) {
    Alert.alert('Invite driver · '+vehicle.vehicle_number,
      'Send this private link only to the assigned driver. It expires in 24 hours. Sharing starts when the driver opts in on their phone.',[
        {text:'Cancel',style:'cancel'},
        {text:'Create link',onPress:async()=>{
          try {
            const result=await link.mutateAsync(vehicle.vehicle_id);
            await Share.share({message:'West Motive · '+vehicle.vehicle_number+
              '\nOpen to share your location with the fleet manager only while driving. You can stop sharing. Link expires '+stamp(result.expires)+'\n'+result.url});
          } catch(error) {
            Alert.alert('Cannot share link',error instanceof Error?error.message:'Try again.');
          } finally {link.reset();}
        }},
      ]);
  }
  return <SafeAreaView style={s.page} edges={['bottom','left','right']}>
    <View style={[s.card,{backgroundColor:'#104B3C',paddingBottom:16}]}>
      <Text style={[s.title,{color:'white'}]}>{fleet.data?rows.filter(v=>v.state==='Live').length+' / '+rows.length:'—'} live</Text>
      <Text style={{color:'#D0ECDF'}}>Verified vehicles · checks every 5 seconds</Text>
      {!!fleet.dataUpdatedAt && <Text style={{color:'#D0ECDF'}}>Updated {stamp(new Date(fleet.dataUpdatedAt).toISOString())}</Text>}
    </View>
    <TextInput style={s.input} placeholder="Vehicle number" placeholderTextColor="#52645D"
      accessibilityLabel="Search vehicles" value={search} onChangeText={setSearch} />
    <View style={s.row}>{filters.map(f=><Pressable key={f} style={[s.chip,f===filter&&s.selected]}
      accessibilityState={{selected:f===filter}} onPress={()=>setFilter(f)}>
      <Text style={f===filter?s.white:s.link}>{f}</Text></Pressable>)}</View>
    {fleet.isPending&&<ActivityIndicator color="#176247"/>}
    {fleet.error&&<Text style={s.error} onPress={()=>fleet.refetch()}>Update failed. Locations may be outdated. Tap to retry.</Text>}
    <FlatList data={visible} keyExtractor={v=>String(v.vehicle_id)} keyboardShouldPersistTaps="handled"
      ListEmptyComponent={fleet.isSuccess?<Text style={s.note}>{rows.length?'No matching vehicles.':'No verified vehicles yet.'}</Text>:undefined}
      renderItem={({item:v})=><View style={s.card}>
        <View style={s.row}>
          <Text style={s.name}>{v.vehicle_number}</Text>
          <Text style={v.state==='Live'?s.link:s.note}>{v.state}</Text>
        </View>
        {validPoint(v.lastLocation)?<Position point={v.lastLocation}/>:<Text style={s.note}>Waiting for the driver to share a location.</Text>}
        <View style={s.row}>
          <Pressable style={s.action} onPress={()=>setSelected(v)}><Text style={s.link}>24h history</Text></Pressable>
          <Pressable style={s.action} disabled={link.isPending} onPress={()=>invite(v)}><Text style={s.link}>Invite driver</Text></Pressable>
        </View>
      </View>}/>
    <Modal visible={!!selected} animationType="slide" onRequestClose={()=>setSelected(null)}>
      <SafeAreaView style={s.page}>
        <View style={s.row}>
          <Text style={s.name}>{selected?.vehicle_number} · Last 24h</Text>
          <Pressable style={s.action} onPress={()=>setSelected(null)}><Text style={s.link}>Close</Text></Pressable>
        </View>
        {history.isPending&&<ActivityIndicator/>}
        {history.error&&<Text style={s.error} onPress={()=>history.refetch()}>{history.error.message} Tap to retry.</Text>}
        {history.data?.truncated&&<Text style={s.note}>Showing the latest 1,000 points.</Text>}
        <FlatList data={history.data?.points??[]} refreshing={history.isRefetching} onRefresh={()=>history.refetch()}
          keyExtractor={(p,i)=>p.receivedAt+'-'+i}
          renderItem={({item})=><View style={s.card}><Position point={item}/></View>}
          ListEmptyComponent={history.isSuccess?<Text style={s.note}>No updates in the last 24 hours.</Text>:undefined}/>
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




