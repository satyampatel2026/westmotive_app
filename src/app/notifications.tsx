import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useInbox } from '../queries/useInbox';
import { sessionKey } from '../queries/client';
import type { Notice } from '../services/notificationService';
import { displayTime } from '../services/tripService';
import { usePush } from '../queries/usePush';

export default function Notifications() {
  const [onlyUnread,setOnlyUnread]=useState(false);
  const {inbox,read}=useInbox();
  const client=useQueryClient();

  const push = usePush();
  const all=inbox.data?.items??[];
  const rows=onlyUnread?all.filter(n=>!n.is_read):all;
  const hidden=(inbox.data?.unread??0)-all.filter(n=>!n.is_read).length;

  async function open(n:Notice,go:boolean) {
    if(read.isPending)return;
    if(!n.is_read) {
      try {await read.mutateAsync(n.notification_id);}
      catch(error) {
        if(client.getQueryData(sessionKey)===true) Alert.alert('Unable to mark as read',error instanceof Error?error.message:'Try again.');
        return;
      }
    }
    if(go && n.request_id && client.getQueryData(sessionKey)===true) {
      void client.invalidateQueries({queryKey:['private','service-requests'],exact:true});
      router.navigate({pathname:'/services',params:{requestId:String(n.request_id)}});
    }
  }

  return <SafeAreaView style={s.page} edges={['left','right','bottom']}>
    <Pressable
  onPress={() => push.mutate()}
  disabled={push.isPending}
  style={{
    backgroundColor: '#176247',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
    opacity: push.isPending ? 0.6 : 1,
  }}
>
  {push.isPending ? (
    <ActivityIndicator color="#ffffff" />
  ) : (
    <Text
      style={{
        color: '#ffffff',
        fontWeight: '700',
        fontSize: 16,
      }}
    >
      Enable Notifications
    </Text>
  )}
</Pressable>
    <View style={s.row}>
      <Text style={s.title}>{inbox.data?inbox.data.unread+' unread':'Inbox'}</Text>
      <Pressable style={s.chip} accessibilityRole="button" onPress={()=>setOnlyUnread(!onlyUnread)}>
        <Text style={s.link}>{onlyUnread?'Show all':'Unread only'}</Text>
      </Pressable>
    </View>
    {hidden>0 && <Text style={s.note}>Showing the latest 50 notifications. {hidden} older unread alerts are outside this list.</Text>}
    {inbox.isPending && <ActivityIndicator color="#176247"/>}
    {inbox.error && <Text style={s.error} onPress={()=>inbox.refetch()}>{inbox.error.message} Tap to retry.</Text>}
    <FlatList data={rows} refreshing={inbox.isRefetching} onRefresh={()=>inbox.refetch()}
      keyExtractor={n=>String(n.notification_id)} contentContainerStyle={{gap:12,paddingBottom:20}}
      ListEmptyComponent={inbox.isSuccess?<Text style={s.note}>{onlyUnread?'No unread alerts in this list.':'No notifications yet.'}</Text>:undefined}
      renderItem={({item:n})=><View style={[s.card,!n.is_read&&s.unread]}>
        <View style={s.row}>
          <Text style={s.kind}>{(n.notification_type||'Update').replace(/_/g,' ').toUpperCase()}</Text>
          {!n.is_read&&<Text style={s.link}>● New</Text>}
        </View>
        <Text style={s.name}>{n.title}</Text>
        <Text style={s.message}>{n.message}</Text>
        <Text style={s.note}>{displayTime(n.created_at)} IST</Text>
        <View style={s.row}>
          {!!n.request_id && <Pressable accessibilityRole="button" disabled={read.isPending} style={s.action} onPress={()=>open(n,true)}>
            <Text style={s.link}>View request →</Text>
          </Pressable>}
          {!n.is_read && <Pressable accessibilityRole="button" disabled={read.isPending} style={s.action} onPress={()=>open(n,false)}>
            <Text style={s.link}>{read.isPending&&read.variables===n.notification_id?'Saving…':'Mark as read'}</Text>
          </Pressable>}
        </View>
      </View>}/>
  </SafeAreaView>;
}

const s=StyleSheet.create({
  page:{flex:1,paddingHorizontal:18,paddingTop:16,gap:14,backgroundColor:'#F2F6F4'},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'},
  title:{fontSize:23,fontWeight:'800',color:'#142B23'},
  name:{fontSize:17,fontWeight:'700',color:'#142B23'},
  message:{color:'#273E35',fontSize:15,lineHeight:22},
  note:{fontSize:13,color:'#52645D'},
  kind:{fontWeight:'700',color:'#52645D',fontSize:11,letterSpacing:1},
  link:{fontWeight:'700',color:'#146348'},
  chip:{padding:13,borderRadius:24,backgroundColor:'#DEEEE5'},
  action:{minHeight:44,justifyContent:'center'},
  error:{color:'#A92920'},
  card:{padding:16,paddingBottom:8,backgroundColor:'white',gap:7,borderRadius:16},
  unread:{borderLeftWidth:4,borderColor:'#176247',backgroundColor:'#F9FFFB'},
});
