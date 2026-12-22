import VerifiedOnly from '../../components/VerifiedOnly';
import { useInbox } from '../../queries/useInbox';
import { useState, useEffect } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import FleetIcon from '../../components/FleetIcon';
import { useVehicles } from '../../queries/useVehicles';
import { useDrivers } from '../../queries/useDrivers';
import { useTrips } from '../../queries/useTrips';
import { useServiceRequests } from '../../queries/useServiceRequests';
import { useProfile } from '../../queries/useProfile';
import { fleetSummary, recentEvents } from '../../dashboard';

const green = '#126349';
const actions = [
  ['trips','Trips','/trips'],
  ['vehicles','Fleet','/vehicles'],
  ['drivers','Drivers','/drivers'],
  ['services','Service','/services'],
] as const;

export default function Screen() {
  return (
    <VerifiedOnly>
      <Home />
    </VerifiedOnly>
  );
}

  function Home() {
  const {inbox} = useInbox();
  const unread = inbox.data?.unread;
  const vehicles = useVehicles();
  const {list:drivers} = useDrivers();
  const {list:trips} = useTrips(false);
  const {list:services} = useServiceRequests(false,null);
  const {profile} = useProfile();
  const [refreshing,setRefreshing] = useState(false);
  const sources = {Notifications:inbox,Vehicles:vehicles,Drivers:drivers,Trips:trips,Services:services,Profile:profile};
  const failed = Object.entries(sources).filter(([,q])=>q.isError).map(([name])=>name);
  async function refresh() {
    if (refreshing) return;
    setNow(Date.now());
    setRefreshing(true);
    try { await Promise.allSettled(Object.values(sources).map(q=>q.refetch())); }
    finally { setRefreshing(false); }
  }
  const [now,setNow] = useState(Date.now);
  useEffect(()=>{
    const timer = setInterval(()=>setNow(Date.now()), 30000);
    return ()=>clearInterval(timer);
  },[]);
  const {ready,total,percent} = fleetSummary(vehicles.data,now);
  const {recent,next} = recentEvents(trips.data??[],services.data??[],now);
  const name = profile.data?.name?.trim();
  const metrics = [
    ['vehicles','Vehicles',total,'/vehicles','#E1F1E9',green],
    ['drivers','Drivers',drivers.data?.length,'/drivers','#E7EEFF','#3758A2'],
    ['trips','Ongoing trips',trips.data?.filter(t=>t.status==='ongoing').length,'/trips','#EDE8FC','#6340A4'],
    ['services','Pending requests',services.data?.filter(t=>t.status==='pending').length,'/services','#FFF0D9','#935604'],
  ] as const;

  return <SafeAreaView style={s.page} edges={['top','left','right']}>
    <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[green]} tintColor={green}/>}>
      <View style={s.row}>
        <View style={{flex:1,gap:4}}>
          <Text style={s.brand}>WEST MOTIVE</Text>
          <Text style={s.title} numberOfLines={1}>{name?'Hello, '+name.split(/\s+/)[0]:'Fleet overview'}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={'Notifications, '+(unread===undefined?'count unavailable':unread+' unread')}
          style={s.avatar} onPress={()=>router.push('/notifications')}>
          <View style={{width:18,height:18,borderWidth:2,borderColor:green,borderTopLeftRadius:10,borderTopRightRadius:10}}>
            <View style={{position:'absolute',bottom:-6,left:5,width:4,height:4,borderRadius:2,backgroundColor:green}}/>
            <View style={{position:'absolute',top:-5,left:5,width:4,height:4,borderRadius:2,backgroundColor:green}}/>
          </View>
          {!!unread && <View style={{position:'absolute',right:-4,top:-4,minWidth:21,height:21,borderRadius:11,paddingHorizontal:4,
            backgroundColor:'#B4382D',alignItems:'center',justifyContent:'center'}}>
            <Text style={{color:'white',fontSize:11,fontWeight:'800'}}>{unread>99?'99+':unread}</Text>
          </View>}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Open profile" onPress={()=>router.navigate('/profile')} style={s.avatar}>
          {name?<Text style={s.initial}>{name[0].toUpperCase()}</Text>:<FleetIcon name="profile" color={green}/>}
        </Pressable>
      </View>

      {!!failed.length && <Pressable style={s.warning} onPress={refresh}>
        <Text style={{color:'#80510F'}}>Could not refresh {failed.join(', ')}. Saved data may be out of date. Tap to retry.</Text>
      </Pressable>}
      <Pressable style={s.hero} accessibilityRole="button" onPress={()=>router.navigate('/vehicles')}>
        <View style={s.row}>
          <Text style={s.heroLabel}>Fleet readiness</Text>
          <FleetIcon name="arrow" color="#CBFFCC" />
        </View>
        <View style={{flexDirection:'row',alignItems:'baseline',gap:8,flexWrap:'wrap'}}>
          <Text style={s.big}>{ready??'—'}</Text>
          <Text style={s.heroLabel}>of {total??'—'} vehicles</Text>
        </View>
        <View style={s.track}><View style={[s.fill,{width:(percent+'%') as `${number}%`}]}/></View>
        <Text style={s.hint}>{total===0?'Add your first vehicle to get started.':'Active, verified and covered by a valid RC'}</Text>
      </Pressable>

      <View style={s.grid}>
        {metrics.map(([icon,label,count,path,bg,color])=>
          <Pressable key={icon} accessibilityRole="button" style={s.tile} onPress={()=>router.navigate(path)}>
            <View style={s.row}>
              <View style={[s.icon,{backgroundColor:bg}]}><FleetIcon name={icon} color={color} /></View>
              <Text style={s.count}>{count??'—'}</Text>
            </View>
            <Text style={s.label}>{label}</Text>
          </Pressable>)}
      </View>

      <View style={s.row}>
        <Text style={s.heading}>Quick actions</Text>
        <Pressable accessibilityRole="button" onPress={()=>router.push("/tracking")} hitSlop={8}>
          <Text style={s.initial}>Live GPS →</Text>
        </Pressable>
      </View>
      <View style={s.actions}>
        {actions.map(([icon,label,path])=>
          <Pressable key={icon} accessibilityRole="button" onPress={()=>router.navigate(path)} style={s.action}>
            <FleetIcon name={icon} color={green} size={24}/>
            <Text style={s.actionLabel}>{label}</Text>
          </Pressable>)}
      </View>

      <View style={s.row}>
        <Text style={s.heading}>Next trip</Text>
        <Pressable hitSlop={8} onPress={()=>router.push('/trips')}><Text style={s.initial}>All trips →</Text></Pressable>
      </View>
      <Pressable style={s.panel} onPress={()=>router.push('/trips')}>
        {next ? <>
          <Text style={s.small}>{next.time} IST</Text>
          <Text style={s.heading}>{next.trip.start_location} → {next.trip.end_location}</Text>
          <Text style={s.small}>{next.trip.vehicle_number} · {next.trip.driver_name}</Text>
        </> : trips.isPending ? <ActivityIndicator color={green}/> :
          <Text style={s.label}>{trips.isError?'Trips unavailable':'No upcoming trips. Tap to schedule one.'}</Text>}
      </Pressable>

      <Text style={s.heading}>Recent activity</Text>
      <View style={s.panel}>
        {recent.map(e=><Pressable key={e.key} style={s.event} onPress={()=>router.navigate(e.destination==='trips'?'/trips':'/services')}>
          <View style={[s.icon,{backgroundColor:'#E1F1E9'}]}><FleetIcon name={e.destination} color={green}/></View>
          <View style={{flex:1,gap:4}}>
            <Text style={s.label}>{e.title}</Text>
            <Text style={s.small}>{e.detail}</Text>
            <Text style={s.small}>{e.time} IST</Text>
          </View>
        </Pressable>)}
        {!recent.length && (trips.isPending||services.isPending?<ActivityIndicator color={green}/>:
          <Text style={s.small}>{trips.isError||services.isError?'Activity unavailable. Pull down to refresh.':'Trip starts, completions and service updates will appear here.'}</Text>)}
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const s=StyleSheet.create({
  page:{flex:1,backgroundColor:'#F2F6F4'},
  body:{paddingHorizontal:18,paddingTop:16,paddingBottom:30,gap:15},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
  brand:{color:green,fontWeight:'800',letterSpacing:2,fontSize:12},
  title:{color:'#112E25',fontSize:26,fontWeight:'800'},
  avatar:{width:46,height:46,borderRadius:23,alignItems:'center',justifyContent:'center',backgroundColor:'#DDEFE4'},
  initial:{fontWeight:'700',color:green,fontSize:15},
  warning:{padding:12,borderRadius:14,backgroundColor:'#FFF0D9'},
  hero:{padding:20,backgroundColor:'#104B3C',borderRadius:22,gap:10},
  heroLabel:{color:'#F0FFF5',fontWeight:'600',fontSize:16},
  big:{color:'#FFFFFF',fontSize:42,fontWeight:'800'},
  hint:{color:'#D0ECDF',fontSize:13,lineHeight:19},
  track:{height:7,borderRadius:8,overflow:'hidden',backgroundColor:'#397160'},
  fill:{height:7,borderRadius:8,backgroundColor:'#AEF0A2'},
  grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:12},
  tile:{width:'48.4%',backgroundColor:'white',padding:14,gap:12,borderRadius:18},
  icon:{width:36,height:36,borderRadius:12,alignItems:'center',justifyContent:'center'},
  count:{fontWeight:'800',color:'#112E25',fontSize:25,flexShrink:1},
  label:{fontSize:14,fontWeight:'600',color:'#25483C'},
  heading:{fontSize:18,fontWeight:'800',color:'#112E25'},
  small:{fontSize:13,color:'#52685F',lineHeight:18},
  actions:{flexDirection:'row',backgroundColor:'white',borderRadius:18,paddingVertical:14},
  action:{flex:1,alignItems:'center',gap:6,justifyContent:'center'},
  actionLabel:{color:green,fontSize:12,fontWeight:'600',textAlign:'center'},
  panel:{backgroundColor:'white',borderRadius:18,padding:16,gap:8},
  event:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:6},
});



