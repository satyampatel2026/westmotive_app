import VerifiedOnly from '../../components/VerifiedOnly';
import { router, useLocalSearchParams } from 'expo-router';
import { PayButton, PaidWorkshop } from '../../components/Payment';
import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useServiceRequests } from '../../queries/useServiceRequests';
import { priorities, today, type Ticket, type Booking, type Change } from '../../services/serviceRequests';

const filters = ['all','pending','assigned','in_progress','completed','cancelled','rejected'];
const money = (value:number) => '₹' + value.toFixed(2);
const label = (text:string) => text.replace(/_/g,' ').toUpperCase();
function initial():Booking {
  return {vehicle_id:0, service_id:0, preferred_date:today(), problem_description:'', priority:'normal'};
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
      <Services />
    </VerifiedOnly>
  );
}


  function Services() {
  const [booking,setBooking] = useState(false);
  const [ticket,setTicket] = useState<Ticket|null>(null);
  const [form,setForm] = useState(initial);
  const [filter,setFilter] = useState('all');
  const [search,setSearch] = useState('');
  const {list,options,quote,save} = useServiceRequests(booking,ticket?.request_id ?? null);
  const { requestId } = useLocalSearchParams<{requestId?:string}>();
  const target = Number(requestId);
  const selectedRequest = Number.isSafeInteger(target) && target>0;
  const rows = (list.data ?? []).filter(t => selectedRequest ? Number(t.request_id)===target : (
    (filter==='all'||filter===t.status) &&
    [t.request_code,t.vehicle_number,t.service_name,t.problem_description].join(' ').toLowerCase().includes(search.trim().toLowerCase())));
  const catalog = options.data;
  const selected = catalog?.vehicles.some(v=>v.vehicle_id===form.vehicle_id) &&
    catalog.services.some(s=>s.service_id===form.service_id);
  const q = quote.data?.quote;
  const price = quote.data?.preview;
  const [paying,setPaying] = useState(false);
  const busy = save.isPending || paying;
  const paid = list.data?.find(t=>t.request_id===ticket?.request_id)?.paidOrderId || ticket?.paidOrderId;
  function close() {
    if (!busy) { setBooking(false); setTicket(null); }
  }
  function run(change:Change) {
    if (busy) return;
    save.mutate(change,{
      onSuccess:message=>{
        router.setParams({requestId:undefined});setBooking(false); setTicket(null); setFilter('all'); setSearch('');
        Alert.alert(change.kind==='create'?'Request submitted':'Service update',message);
      },
      onError:error=>{
        if(change.kind==='cancel') Alert.alert('Cancellation failed',error.message);
      },
    });
  }
  function cancel(item:Ticket) {
    Alert.alert('Cancel request?',item.request_code+' · '+item.vehicle_number,[
      {text:'Keep request',style:'cancel'},
      {text:'Cancel request',style:'destructive',onPress:()=>run({kind:'cancel',ticket:item})},
    ]);
  }
  function decide(kind:'accept'|'decline') {
    if(!ticket || !price || q?.status!=='pending' || quote.isFetching || quote.isError) return;
    const amount = money(price.subtotal);
    Alert.alert(kind==='accept'?'Accept quote for '+amount+'?':'Decline this quote?',
      ticket.request_code+' · '+ticket.vehicle_number+'\n'+(kind==='accept'
        ? 'Accepting confirms this price. Payment is a separate step.'
        : 'This returns the request to pending for reassignment.'),[
      {text:'Go back',style:'cancel'},
      {text:kind==='accept'?'Accept '+amount:'Decline',style:kind==='accept'?'default':'destructive',
        onPress:()=>run({kind,id:ticket.request_id,quoteId:q.id,subtotal:price.subtotal})},
    ]);
  }
  return <SafeAreaView style={s.page} edges={['top','left','right']}>
    <View style={s.row}>
      <Text style={s.title}>Services</Text>
      <Pressable style={s.button} disabled={busy} onPress={()=>{save.reset();setForm(initial());setBooking(true);}}>
        <Text style={s.white}>+ New request</Text>
      </Pressable>
    </View>
    {selectedRequest && <Pressable style={s.chip} onPress={()=>{router.setParams({requestId:undefined});setSearch("");setFilter("all");}}>
      <Text style={s.link}>Request #{target} · Show all requests</Text>
    </Pressable>}
    <TextInput style={s.input} placeholder="Request ID, vehicle or service" placeholderTextColor="#52645D"
      value={search} onChangeText={value=>{if(selectedRequest)router.setParams({requestId:undefined});setSearch(value);}} accessibilityLabel="Search service requests" />
    <View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>
      {filters.map(f=><Pressable key={f} accessibilityState={{selected:f===filter}}
        onPress={()=>{if(selectedRequest)router.setParams({requestId:undefined});setFilter(f);}} style={[s.chip,f===filter&&s.selected]}>
        <Text style={f===filter?s.white:s.link}>{label(f)}</Text>
      </Pressable>)}
    </ScrollView></View>
    {(list.isPending || (busy&&!booking&&!ticket)) && <ActivityIndicator color="#176247" />}
    {list.error && <Text style={s.error} onPress={()=>list.refetch()}>{list.error.message} Tap to retry.</Text>}
    <FlatList data={rows} keyExtractor={t=>String(t.request_id)} refreshing={list.isRefetching}
      onRefresh={()=>list.refetch()} keyboardShouldPersistTaps="handled"
      ListEmptyComponent={list.isSuccess?<Text style={s.note}>{list.data.length?'No matching requests.':'Create your first service request above.'}</Text>:undefined}
      renderItem={({item:t})=><View style={s.card}>
        <View style={s.row}>
          <Text style={s.note}>{t.request_code || '#'+t.request_id}</Text>
          <Text style={s.link}>{label(t.status)}</Text>
        </View>
        <Text style={s.name}>{t.service_name}</Text>
        <Text style={s.link}>{t.vehicle_number}</Text>
        <Text style={s.note}>Preferred · {t.preferred_date} · {label(t.priority)}</Text>
        <Text style={{color:'#142B23',marginBottom:8}}>{t.problem_description}</Text>
        {!!t.rejection_reason && <Text style={s.error}>{t.rejection_reason}</Text>}
        {!!t.paidOrderId && <PaidWorkshop orderId={t.paidOrderId}/>}
        {t.status==='pending' && <Pressable disabled={busy} style={s.action} onPress={()=>cancel(t)}>
          <Text style={s.error}>Cancel request</Text>
        </Pressable>}
        {t.status==='assigned' && <Pressable style={s.action} disabled={busy} onPress={()=>{save.reset();setTicket(t);}}>
          <Text style={s.link}>{t.acceptedQuoteId?'View accepted quote':t.pendingQuoteId?'Review quote':'Check for quote'} →</Text>
        </Pressable>}
      </View>} />
    <Modal visible={booking || !!ticket} animationType="slide" onRequestClose={close}>
      <SafeAreaView style={{flex:1,backgroundColor:'#F1F5F2'}}>
        <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':'height'}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:14}}>
            <View style={s.row}>
              <Text style={s.title}>{booking?'New request':'Service quote'}</Text>
              <Pressable style={s.action} disabled={busy} onPress={close}><Text style={s.link}>Close</Text></Pressable>
            </View>
            {booking && <>
              <Text style={s.note}>Choose an active, verified vehicle with a valid RC through the preferred date.</Text>
              {options.isFetching && <ActivityIndicator />}
              {options.error && <Text style={s.error} onPress={()=>options.refetch()}>{options.error.message} Tap to retry.</Text>}
              {catalog && <>
                <Choice title="Vehicle" value={form.vehicle_id} choose={vehicle_id=>setForm(p=>({...p,vehicle_id}))}
                  rows={catalog.vehicles.map(v=>({id:v.vehicle_id,label:v.vehicle_number+' · '+v.vehicle_type}))} />
                <Choice title="Service" value={form.service_id} choose={service_id=>setForm(p=>({...p,service_id}))}
                  rows={catalog.services.map(v=>({id:v.service_id,label:v.service_name}))} />
              </>}
              <Text style={s.link}>Priority</Text>
              <View style={s.row}>{priorities.map(p=><Pressable key={p} style={[s.chip,p===form.priority&&s.selected]}
                disabled={busy} onPress={()=>setForm(prev=>({...prev,priority:p}))}>
                <Text style={p===form.priority?s.white:s.link}>{p}</Text>
              </Pressable>)}</View>
              <Text style={s.link}>Preferred date · IST (YYYY-MM-DD)</Text>
              <TextInput style={s.input} accessibilityLabel="Preferred date" editable={!busy}
                value={form.preferred_date} onChangeText={preferred_date=>setForm(p=>({...p,preferred_date}))} />
              <Text style={s.link}>Describe the issue · minimum 10 characters</Text>
              <TextInput multiline style={[s.input,{minHeight:110,paddingTop:12,textAlignVertical:'top'}]}
                editable={!busy} maxLength={2000} accessibilityLabel="Problem description"
                value={form.problem_description} onChangeText={problem_description=>setForm(p=>({...p,problem_description}))} />
              <Text style={s.note}>{form.problem_description.length}/2000</Text>
              <Pressable style={[s.button,(!selected||busy||options.isFetching||options.isError)&&{opacity:0.5}]}
                disabled={!selected||busy||options.isFetching||options.isError} onPress={()=>run({kind:'create',form})}>
                <Text style={s.white}>{busy?'Submitting…':'Submit request'}</Text>
              </Pressable>
            </>}
            {ticket && <>
              <Text style={s.link}>{ticket.request_code} · {ticket.vehicle_number}</Text>
              <Text style={s.name}>{ticket.service_name}</Text>
              {quote.isFetching ? <ActivityIndicator /> : quote.error ?
                <Text style={s.error} onPress={()=>quote.refetch()}>{quote.error.message} Tap to retry.</Text> :
                q && price ? <>
                  <View style={s.card}>
                    <Text style={s.link}>{label(q.status)}</Text>
                    <Text style={s.note}>{q.workDetails}</Text>
                    <Text style={s.note}>Service · {money(price.serviceAmount)}</Text>
                    <Text style={s.note}>Platform fee · {money(price.platformFee)}</Text>
                    <Text style={[s.name,{marginBottom:12}]}>Subtotal · {money(price.subtotal)}</Text>
                  </View>
                  {q.status==='accepted' && (paid ? <Text style={s.link}>Payment confirmed</Text> :
                    <PayButton key={q.id} quoteId={q.id} subtotal={price.subtotal} setBusy={setPaying} done={()=>setTicket(null)}/>)}
                  {q.status==='pending' && <>
                    <Pressable disabled={busy} style={s.button} onPress={()=>decide('accept')}>
                      <Text style={s.white}>{busy?'Updating…':'Accept '+money(price.subtotal)}</Text>
                    </Pressable>
                    <Pressable disabled={busy} style={s.action} onPress={()=>decide('decline')}>
                      <Text style={s.error}>Decline quote</Text>
                    </Pressable>
                  </>}
                </> : <Text style={s.note} onPress={()=>quote.refetch()}>No quote available. Tap to refresh.</Text>}
            </>}
            {save.error && <Text accessibilityLiveRegion="polite" style={s.error}>{save.error.message}</Text>}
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





