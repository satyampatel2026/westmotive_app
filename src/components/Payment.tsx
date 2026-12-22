import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PaymentError, prepare, proofFor, verify, workshop, type Checkout, type Proof, type Result } from '../services/paymentService';
import { sessionKey } from '../queries/client';

const requests = ['private','service-requests'] as const;
type NativeCheckout = {open:(options:Checkout)=>Promise<Result>};

export function PayButton({quoteId,subtotal,setBusy,done}:{
  quoteId:number; subtotal:number; setBusy:(flag:boolean)=>void; done:()=>void;
}) {
  const client = useQueryClient();
  const key = ['private','payment-proof',quoteId] as const;
  const pending = useQuery<Proof|null>({queryKey:key,queryFn:()=>null,enabled:false,gcTime:Infinity});
  const amount = Math.round(subtotal*100);
  const pay = useMutation({
    retry:false, gcTime:0,
    mutationFn:async ()=>{
      let proof = client.getQueryData<Proof>(key);
      if (!proof) {
        if(Constants.executionEnvironment===ExecutionEnvironment.StoreClient) throw Error('Open the Android development build to pay.');
        const library = require('react-native-razorpay');
        const gateway:NativeCheckout = library.default ?? library;
        if(typeof gateway?.open!=='function') throw Error('Razorpay requires a native build.');
        const order = await prepare(quoteId,amount);
        if('paidOrder' in order) return order.paidOrder;
        let result:Result;
        try { result=await gateway.open(order); }
        catch { throw Error('Checkout closed or interrupted. If debited, check payment status before trying again.'); }
        proof = proofFor(order,result);
        client.setQueryData(key,proof);
      }
      await verify(proof);
      return proof.orderId;
    },
    onSuccess:async orderId=>{
      client.setQueryData(key,null);
      await client.cancelQueries({queryKey:requests,exact:true});
      client.setQueryData<import('../services/serviceRequests').Ticket[]>(requests,old=>
        old?.map(t=>t.acceptedQuoteId===quoteId ? {...t,paidOrderId:orderId}:t));
      await client.invalidateQueries({queryKey:requests,exact:true});
      done();
      Alert.alert('Payment confirmed','Your service payment is verified.');
    },
    onError:(error:Error)=>{
      if(error instanceof PaymentError && error.status===401) {
        client.setQueryData(sessionKey,false);
        client.removeQueries({queryKey:['private']});
      } else {
        void client.invalidateQueries({queryKey:requests,exact:true});
      }
    },
    onSettled:()=>setBusy(false),
  });
  function start() {
    if(pay.isPending) return;
    setBusy(true);
    pay.mutate();
  }
  return <View style={{gap:10}}>
    <Pressable style={s.button} disabled={pay.isPending} accessibilityRole="button"
      onPress={()=>pending.data ? start() : Alert.alert('Pay ₹'+subtotal.toFixed(2)+'?',
        'Continue to Razorpay for this accepted service quote.',[
          {text:'Cancel',style:'cancel'},{text:'Continue',onPress:start},
        ])}>
      <Text style={s.white}>{pay.isPending?'Checking payment…':pending.data?'Verify existing payment':'Pay ₹'+subtotal.toFixed(2)}</Text>
    </Pressable>
    {pay.error && <Text accessibilityLiveRegion="polite" style={s.error}>{pay.error.message}</Text>}
    {!!pending.data && <Text selectable>Payment ID · {pending.data.paymentId}</Text>}
  </View>;
}

export function PaidWorkshop({orderId}:{orderId:string}) {
  const details = useQuery({
    queryKey:['private','workshop',orderId],queryFn:()=>workshop(orderId),enabled:false,retry:false,
  });
  return <View style={{gap:6}}>
    <Text style={s.link}>Payment received</Text>
    <Pressable disabled={details.isFetching} onPress={()=>{void details.refetch();}} style={{paddingVertical:12}}>
      <Text style={s.link}>{details.isFetching?'Loading…':details.data?'Refresh workshop':'View workshop →'}</Text>
    </Pressable>
    {details.error && <Text style={s.error}>{details.error.message}</Text>}
    {details.data && <Text selectable>{details.data.businessName}{'\n'}{details.data.businessAddress}</Text>}
  </View>;
}
const s=StyleSheet.create({
  button:{backgroundColor:'#176247',padding:16,borderRadius:14,alignItems:'center'},
  white:{color:'white',fontWeight:'700'},link:{color:'#176247',fontWeight:'700'},error:{color:'#AD3025'},
});

