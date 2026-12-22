import { CLIENT_API } from '../config/api';

export type Proof = {orderId:string; paymentId:string; signature:string};
export type Checkout = {key:string; order_id:string; amount:number; currency:'INR'; name:string; description:string};
export type Result = {razorpay_order_id:string; razorpay_payment_id:string; razorpay_signature:string};
export type Workshop = {businessName:string; businessAddress:string};
export class PaymentError extends Error {
  constructor(message:string, readonly status:number) { super(message); }
}

async function request(path:string, body?:object) {
  const ctrl = new AbortController();
  const timer = setTimeout(()=>ctrl.abort(),20000);
  try {
    const response = await fetch(CLIENT_API+'/payments/orders'+path,{
      method:body?'POST':'GET', credentials:'include',signal:ctrl.signal,
      headers:body?{'Content-Type':'application/json'}:undefined,
      body:body?JSON.stringify(body):undefined,
    });
    const data = await response.json().catch(()=>null);
    if(!response.ok || data?.success !== true) throw new PaymentError(data?.message||'Payment request failed.',response.status);
    return data;
  } finally {clearTimeout(timer);}
}

function checkOrder(id:string) {
  if(!/^order_[a-zA-Z0-9]+$/.test(id)) throw Error('Invalid order. Refresh your request.');
}

export async function prepare(quoteId:number, amount:number):Promise<Checkout | {paidOrder:string}> {
  if(!Number.isSafeInteger(quoteId)||quoteId<1||!Number.isSafeInteger(amount)||amount<1) throw Error('Refresh the quote.');
  const {order,checkout} = await request('',{quoteId});
  if(order?.currency!=='INR'||order.amountPaise!==amount) throw Error('Amount changed. Reopen the quote.');
  if(order.status==='paid') {
    checkOrder(checkout?.razorpayOrderId);
    return {paidOrder:checkout.razorpayOrderId as string};
  }
  if(order.status!=='pending'||!checkout?.razorpayOrderId||!checkout.keyId) throw Error('Razorpay checkout unavailable.');
  checkOrder(checkout.razorpayOrderId);
  if(!/^rzp_test_/.test(checkout.keyId) && !CLIENT_API.startsWith('https://')) {
    throw Error('Live checkout requires an HTTPS backend. Use Razorpay test mode for local testing.');
  }
  return {key:checkout.keyId, order_id:checkout.razorpayOrderId, amount:order.amountPaise,
    currency:'INR',name:'West Motive',description:'Vehicle service payment'};
}

export function proofFor(order:Checkout, result:Result):Proof {
  if(result?.razorpay_order_id!==order.order_id || !/^pay_[a-zA-Z0-9]+$/.test(result.razorpay_payment_id) ||
      !/^[a-f0-9]{64}$/i.test(result.razorpay_signature)) {
    throw Error('Checkout response could not be matched. Check payment status before paying again.');
  }
  return {orderId:order.order_id,paymentId:result.razorpay_payment_id,signature:result.razorpay_signature};
}

export async function verify(proof:Proof) {
  checkOrder(proof.orderId);
  const result = await request('/'+proof.orderId+'/verify',{paymentId:proof.paymentId,signature:proof.signature});
  if(result.status!=='paid') throw Error('Payment not confirmed. Check again without making another payment.');
}

export async function workshop(orderId:string):Promise<Workshop> {
  checkOrder(orderId);
  const result = await request('/'+orderId+'/workshop');
  if(!result.workshop?.businessName) throw Error('Workshop details unavailable.');
  return result.workshop;
}

