import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import { bech32 } from "bech32";
import { PAY_CHAINS, chainFor, normalizePayer, normalizeTxId, quoteAtomic, decimalUnits, paymentMemo, utf8Hex,
 parseCryptoComTicker, parseCoinbaseSpot, readCronosTransfer, readSolanaTransfer, transferPaysQuote,
 dashQuoteAtomic, dashPaymentUri, parseKrakenTicker, readDashTransfer, readBlockchairDashLock, withDashLock, dashTransferPaysQuote } from "../_shared/payChains.js";
import { normalizeReferralCode, makeReferralCode, summarizeReferrals, customReferralCodeProblem } from "../_shared/referrals.js";
import { cleanHunterName, hunterNameProblem, ownedCharacterIds } from "../_shared/hunterNames.js";
import { CORS_HEADERS } from "../_shared/cors.js";
import { isDbTimeout, timedAdmin, withDbTimeout } from "../_shared/dbTimeout.js";
const RECEIVER="klv1mhrz0thhdsu4rznyfa27c9jr8hwtnf9f4sf8ef2kajgkup4sdhyqfs0wtv";
const SWOPUS_API="https://api4.swopus.com";
const KLV_ASSET="KLV";
const USDT_ASSET="USDT-23V8";
const CHAIN_API="https://api.mainnet.klever.org";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH=/^[0-9a-f]{64}$/i, ADDR=/^klv1[02-9ac-hj-np-z]{58}$/;
let priceCache:any=null;
type Admin={from:(table:string)=>any;rpc:(fn:string,args:Record<string,unknown>)=>Promise<{data:any,error:any}>};
const out=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
async function userFor(token:any):Promise<any>{
 if(typeof token!=="string"||token.length<20||token.length>8192)return out({error:"Sign in with your game account first."},401);
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_ANON_KEY");
 if(!url||!key)return out({error:"Membership service unavailable."},503);
 const r=await withDbTimeout(fetch(url+"/auth/v1/user",{headers:{authorization:"Bearer "+token,apikey:key}}));
 if(!r.ok)return out({error:"Your game sign-in expired. Sign in again."},401);
 const u=await r.json();return UUID.test(u?.id||"")?{id:u.id}:out({error:"Invalid game session."},401);
}
async function walletFor(db:Admin,id:string):Promise<any>{
 const {data,error}=await db.from("hunter_accounts").select("klever_address").eq("user_id",id).maybeSingle();
 if(error)return out({error:"Could not check your linked wallet."},503);
 const a=data?.klever_address||"";return ADDR.test(a)?a:"";
}
function epochMillis(value:any):number|null{
 if(value===null||value===undefined||value==="")return null;
 const text=String(value);
 if(/^\d+(?:\.\d+)?$/.test(text)){const n=Number(text);return Number.isFinite(n)?(n<1e12?n*1000:n):null}
 const parsed=Date.parse(text);return Number.isFinite(parsed)?parsed:null;
}
function collection(value:any):any[]{
 const root=value?.data??value;
 if(Array.isArray(root))return root;
 for(const key of ["pools","items","results","reserves"])if(Array.isArray(root?.[key]))return root[key];
 return [];
}
function assetId(value:any):string{
 if(typeof value==="string")return value;
 return String(value?.asset_id??value?.assetId??value?.id??value?.ticker??value?.symbol??"");
}
function numericField(value:any,...keys:string[]):number|null{
 for(const key of keys){
  const n=Number(value?.[key]);
  if(Number.isFinite(n)&&n>0)return n;
 }
 return null;
}
function poolPrice(pool:any,reserve:any):number|null{
 const base=assetId(pool?.base_asset_id??pool?.baseAssetId??pool?.token0??pool?.base_token);
 const quote=assetId(pool?.quote_asset_id??pool?.quoteAssetId??pool?.token1??pool?.quote_token);
 const baseIsKlv=base===KLV_ASSET&&quote===USDT_ASSET;
 const reverse=base===USDT_ASSET&&quote===KLV_ASSET;
 if(!baseIsKlv&&!reverse)return null;
 const d0=Number(pool?.base_decimals??pool?.token0_decimals??pool?.token0?.decimals??6);
 const d1=Number(pool?.quote_decimals??pool?.token1_decimals??pool?.token1?.decimals??6);
 if(!Number.isInteger(d0)||!Number.isInteger(d1)||d0<0||d1<0||d0>18||d1>18)return null;
 const raw0=numericField(reserve,"reserve0_raw","reserve0","reserve_0");
 const raw1=numericField(reserve,"reserve1_raw","reserve1","reserve_1");
 if(!raw0||!raw1)return null;
 // /api/pools/reserves returns raw base units; convert with each token's decimals.
 const scaled0=raw0/10**d0,scaled1=raw1/10**d1;
 const ratio=scaled1/scaled0;
 if(!Number.isFinite(ratio)||ratio<=0)return null;
 const price=baseIsKlv?ratio:1/ratio;
 return Number.isFinite(price)&&price>0?price:null;
}

async function ticker(){
 if(priceCache&&Date.now()-priceCache.at<10000)return priceCache;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
  const response=await fetch(SWOPUS_API+"/api/public/pools",{
   signal:controller.signal,headers:{accept:"application/json","cache-control":"no-cache"},
  });
  if(!response.ok)throw new Error("Swopus pool market data is unavailable.");
  const payload=await response.json();
  const pools=collection(payload);
  const pool=pools.find((item:any)=>{
   const a=assetId(item?.base_asset_id??item?.baseAssetId??item?.token0??item?.base_token);
   const b=assetId(item?.quote_asset_id??item?.quoteAssetId??item?.token1??item?.quote_token);
   return(a===KLV_ASSET&&b===USDT_ASSET)||(a===USDT_ASSET&&b===KLV_ASSET);
  });
  if(!pool)throw new Error("Swopus does not currently list a KLV/USDT pool.");
  const pairId=pool?.pair_id??pool?.pairId??pool?.id;
  if(pairId===undefined||pairId===null)throw new Error("Swopus KLV/USDT pool identifier is missing.");
  const reservesController=new AbortController(),reservesTimer=setTimeout(()=>reservesController.abort(),10000);
  try{
   const reservesResponse=await fetch(SWOPUS_API+"/api/pools/reserves?pair_ids="+encodeURIComponent(String(pairId)),{
    signal:reservesController.signal,headers:{accept:"application/json","cache-control":"no-cache"},
   });
   if(!reservesResponse.ok)throw new Error("Swopus live KLV/USDT reserves are unavailable.");
   const reservesPayload=await reservesResponse.json();
   const reserveRows=collection(reservesPayload);
   const reserve=reserveRows.find((item:any)=>String(item?.pair_id??item?.pairId??item?.id)===String(pairId))??reserveRows[0];
   if(!reserve)throw new Error("Swopus has not returned live KLV/USDT reserves.");
   const metadata=reservesPayload?.data&&!Array.isArray(reservesPayload.data)?reservesPayload.data:reservesPayload;
   const lag=Number(metadata?.indexer_lag_blocks??reserve?.indexer_lag_blocks??0);
   const stale=metadata?.stale===true||String(metadata?.stale??"").toLowerCase()==="true"||reserve?.stale===true;
   if(stale||(Number.isFinite(lag)&&lag>20))throw new Error("Swopus KLV/USDT reserve index is stale.");
   const reserveMillis=epochMillis(reserve?.ts??reserve?.updated_at??reserve?.timestamp??metadata?.ts??metadata?.updated_at);
   if(reserveMillis&&reserveMillis>Date.now()+120000)throw new Error("Swopus KLV/USDT reserve timestamp is in the future.");
   // A pool's reserve timestamp advances on swaps/liquidity changes, not on every
   // read. An unchanged pool can therefore have an old ts while its reserves are
   // still the latest indexed on-chain state. Use Swopus's explicit stale/lag
   // indicators for freshness, not an arbitrary three-minute trade-activity rule.
   const price=poolPrice(pool,reserve);
   if(!price)throw new Error("Swopus KLV/USDT pool data is incomplete.");
   const sourceTime=new Date(reserveMillis||Date.now()).toISOString();
   console.info("Swopus KLV/USDT quote loaded",{
    pairId:String(pairId),reserveAgeMs:reserveMillis?Date.now()-reserveMillis:null,
    indexerLagBlocks:Number.isFinite(lag)?lag:null,stale,
   });
   return priceCache={price,sourceTime,source:"Swopus",pairId:String(pairId),at:Date.now()};
  }finally{clearTimeout(reservesTimer)}
 }catch(error){
  console.error("Swopus KLV/USDT quote failed:",error);
  return null;
 }finally{clearTimeout(timer)}
}

function b64(s:string){try{const b=atob(s);return Uint8Array.from(b,c=>c.charCodeAt(0))}catch{return new Uint8Array()}}
function vi(b:Uint8Array,i:number){let v=0n,s=0n;while(i<b.length&&s<=63n){const x=b[i++];v|=BigInt(x&127)<<s;if(!(x&128))return{v,i};s+=7n}return null}
function transfer(encoded:string){
 const b=b64(encoded);let i=0,receiver="",amount=0n,asset="";
 while(i<b.length){const tag=vi(b,i);if(!tag||tag.v===0n)return null;i=tag.i;const f=Number(tag.v>>3n),w=Number(tag.v&7n);
 if(w===0){const x=vi(b,i);if(!x)return null;i=x.i;if(f===2)amount=x.v}
 else if(w===2){const l=vi(b,i);if(!l)return null;i=l.i;const n=Number(l.v);if(!Number.isSafeInteger(n)||i+n>b.length)return null;const part=b.slice(i,i+n);i+=n;
 if(f===1){receiver=part.length===32?bech32.encode("klv",bech32.toWords(part),120):new TextDecoder().decode(part)}
 if(f===3)asset=new TextDecoder().decode(part)}
 else if(w===1)i+=8;else if(w===5)i+=4;else return null;if(i>b.length)return null}
 return receiver&&amount>0n?{receiver,amount,asset}:null;
}
function transaction(j:any){return j?.data?.transaction??j?.transaction??j?.data??j}
function validTransfer(j:any,hash:string,from:string,min:bigint,quotedAt:string,quoteExpiresAt:string){
 const tx=transaction(j),reportedHash=String(tx?.hash??j?.data?.hash??j?.hash??"").toLowerCase();
 if(reportedHash!==hash.toLowerCase())return null;
 if(String(tx?.chainID??tx?.chainId??"")!=="108")return null;
 const status=String(j?.data?.status??j?.status??tx?.status??tx?.receipt?.status??"").toLowerCase();
 if(!["success","onchain","on-chain","confirmed"].includes(status))return null;
 const stamp=tx?.timestamp??tx?.block?.timestamp??tx?.blockTimestamp??tx?.createdAt??j?.data?.timestamp;
 const numeric=typeof stamp==="number"||/^\d+(?:\.\d+)?$/.test(String(stamp??""))?Number(stamp):Date.parse(String(stamp??""));
 const txMillis=Number.isFinite(numeric)?(numeric<1e12?numeric*1000:numeric):NaN;
 if(!Number.isFinite(txMillis)||txMillis<Date.parse(quotedAt)||txMillis>Date.parse(quoteExpiresAt)||txMillis>Date.now()+60000)return null;
 const raw=tx?.RawData??tx?.rawData??tx?.raw?.RawData??tx?.raw?.rawData??{};
 let sender=String(tx?.sender??tx?.from??tx?.senderAddress??"");
 if(!ADDR.test(sender)){const pub=b64(String(raw?.Sender??raw?.sender??""));if(pub.length===32)sender=bech32.encode("klv",bech32.toWords(pub),120)}
 if(sender!==from)return null;
 // The Klever proxy API exposes parsed transfer receipts (typeString/from/to/value/assetId).
 const receipts=tx?.receipts??tx?.Receipts??[];
 if(Array.isArray(receipts))for(const receipt of receipts){
  const kind=String(receipt?.typeString??receipt?.type_string??"").toLowerCase();
  const asset=String(receipt?.assetId??receipt?.asset_id??"").toUpperCase();
  const receiptFrom=String(receipt?.from??"");
  const receiver=String(receipt?.to??"");
  let amount=0n;try{amount=BigInt(String(receipt?.value??0))}catch{amount=0n}
  if(kind==="transfer"&&receiptFrom===from&&receiver===RECEIVER&&(!asset||asset==="KLV")&&amount>=min)return{receiver,amount,asset};
 }
 const contracts=raw?.Contract??raw?.contract??tx?.contracts??tx?.contract??tx?.Contract??[];
 if(!Array.isArray(contracts))return null;
 for(const c of contracts){const p=c?.Parameter??c?.parameter??{},type=String(p.type_url??p.typeUrl??c.typeString??c.type_string??c.type??c.contractType??"");
 if(!type.toLowerCase().includes("transfer"))continue;
 let x=null;const decoded=p.value&&typeof p.value==="object"?p.value:(c?.value&&typeof c.value==="object"?c.value:p);
 if(decoded){const amount=BigInt(String(decoded.amount??decoded.Amount??0));const rawReceiver=String(decoded.receiver??decoded.Receiver??decoded.toAddress??decoded.to_address??"");let receiver=rawReceiver;
  if(!ADDR.test(receiver)){const bytes=b64(rawReceiver);if(bytes.length===32)receiver=bech32.encode("klv",bech32.toWords(bytes),120)}
  x=receiver&&amount>0n?{receiver,amount,asset:String(decoded.kda??decoded.KDA??decoded.assetId??decoded.asset_id??"")}:null;
 }else x=transfer(String(p.value??c.value??""));
 if(x&&x.receiver===RECEIVER&&(!x.asset||x.asset.toUpperCase()==="KLV")&&x.amount>=min)return x}
 return null;
}

function transactionRows(j:any):any[]{
 const root=j?.data??j;
 if(Array.isArray(root))return root;
 for(const key of ["transactions","list","items","results","transactionList","transaction_list"]){
  if(Array.isArray(root?.[key]))return root[key];
 }
 if(Array.isArray(j?.transactions))return j.transactions;
 if(root?.transaction&&typeof root.transaction==="object")return[root.transaction];
 return [];
}
async function recentIncoming(q:any):Promise<any[]|Response>{
 const params=new URLSearchParams({
  receiver:RECEIVER,toAddress:RECEIVER,asset:"KLV",type:"0",limit:"100",
  startTime:String(Math.floor(Date.parse(q.created_at)/1000)),
 });
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),10000);
 try{
  const r=await fetch(CHAIN_API+"/v1.0/transaction/list?"+params.toString(),{
   signal:ctl.signal,headers:{accept:"application/json","cache-control":"no-cache"},
  });
  if(r.status===204)return[];
  if(!r.ok)return out({error:"KleverScan transaction feed is temporarily unavailable."},503);
  const j=await r.json();
  if(j?.error&&j?.code!=="successful")return out({error:"KleverScan could not list recent transactions."},503);
  return transactionRows(j);
 }catch{
  return out({error:"KleverScan transaction feed is temporarily unavailable. We’ll retry shortly."},503);
 }finally{clearTimeout(timer)}
}
async function transactionByHash(hash:string):Promise<any|null>{
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),8000);
 try{
  const r=await fetch(CHAIN_API+"/v1.0/transaction/"+hash,{signal:ctl.signal,headers:{accept:"application/json","cache-control":"no-cache"}});
  if(!r.ok)return null;
  return await r.json();
 }catch{return null}finally{clearTimeout(timer)}
}
async function activatePayment(db:Admin,id:string,q:any,a:string,hash:string,payment:any,chain="klv",receiver=RECEIVER):Promise<Response>{
 // One activation path for KLV, CRO and SOL. It also books the 5% referral reward (see the migration).
 const {data:activated,error}=await db.rpc("activate_membership_payment",{
  p_user_id:id,p_quote_id:q.id,p_chain:chain,p_payer_address:a,p_tx_hash:hash,
  p_receiver_address:receiver,p_amount_atomic:payment.amount.toString(),
 });
 if(error||!activated?.ok){
  const message=String(error?.message||"").toLowerCase();
  if(message.includes("duplicate")){const prior=await alreadyRecorded(db,id,hash);if(prior)return prior}
  return out({error:message.includes("duplicate")?"This transaction was already used.":"Could not activate membership. Please retry or contact support."},503);
 }
 return out({ok:true,product:activated.product||"gatepass",expiresAt:activated.expires_at,slots:activated.slots||undefined,mounts:activated.mounts||undefined,txHash:hash,chain});
}
/** The payment is already on record for this account (a retried check after activation): report success. */
async function alreadyRecorded(db:Admin,id:string,hash:string):Promise<Response|null>{
 const {data}=await db.from("membership_payments").select("user_id, product").eq("tx_hash",hash).maybeSingle();
 if(!data)return null;
 if(data.user_id!==id)return out({error:"This transaction was already used."},409);
 if(data.product==="slot"){const slots=await slotsFor(db,id);return out({ok:true,product:"slot",slots:slots||undefined,txHash:hash})}
 if(isMountProduct(data.product)){const mounts=await mountsFor(db,id);return out({ok:true,product:data.product,mounts:mounts||undefined,txHash:hash})}
 const {data:m}=await db.from("memberships").select("expires_at").eq("user_id",id).maybeSingle();
 return out({ok:true,expiresAt:m?.expires_at||null,txHash:hash});
}
async function watchPayment(db:Admin,id:string,quoteId:string,requestedHash=""):Promise<Response>{
 if(!UUID.test(quoteId))return out({error:"Refresh your Gate Pass quote to continue."},400);
 const {data:q,error:qe}=await db.from("membership_quotes").select("*").eq("id",quoteId).eq("user_id",id).maybeSingle();
 if(qe)return out({error:"Could not read your membership quote."},503);
 if(!q)return out({error:"This quote could not be found. Refresh your quote."},404);
 if(q.used_at&&q.product==="slot"){const slots=await slotsFor(db,id);return out({ok:true,product:"slot",slots:slots||undefined})}
 if(q.used_at&&isMountProduct(q.product)){const mounts=await mountsFor(db,id);return out({ok:true,product:q.product,mounts:mounts||undefined})}
 if(q.used_at){
  const {data:membership}=await db.from("memberships").select("expires_at").eq("user_id",id).maybeSingle();
  if(membership?.expires_at&&Date.parse(membership.expires_at)>Date.now())return out({ok:true,expiresAt:membership.expires_at});
  return out({error:"This quote has already been used. Refresh your quote."},409);
 }
 const cutoff=new Date(Date.now()-7*24*60*60*1000).toISOString();
 if(Date.parse(q.created_at)<Date.parse(cutoff))return out({error:"Your quote has expired. Refresh it to continue."},410);
 const a=await walletFor(db,id);
 if(a instanceof Response)return a;
 if(!a||a!==q.klever_address)return out({error:"Your linked Klever wallet changed. Refresh your quote."},409);
 if(requestedHash){
  const hash=requestedHash.trim().toLowerCase();
  if(!HASH.test(hash))return out({error:"Klever returned an invalid transaction hash."},400);
  const detail=await transactionByHash(hash);
  if(detail){
   const payment=validTransfer(detail,hash,a,BigInt(q.klv_amount_atomic),q.created_at,q.expires_at);
   if(payment)return activatePayment(db,id,q,a,hash,payment);
  }
 }
 // Include every recent unused quote for this account/wallet. If the player closes
 // checkout after sending, a later checkout can still find the original payment.
 const {data:pendingQuotes,error:pendingError}=await db.from("membership_quotes")
  .select("*").eq("user_id",id).eq("chain","klv").eq("product",q.product||"gatepass").eq("klever_address",a).is("used_at",null)
  .gte("created_at",cutoff).order("created_at",{ascending:true}).limit(100);
 if(pendingError)return out({error:"Could not load pending membership quotes."},503);
 const quotes=(pendingQuotes||[]).filter((item:any)=>item?.id&&Date.parse(item.created_at)>=Date.parse(cutoff));
 if(!quotes.some((item:any)=>item.id===q.id))quotes.unshift(q);
 const rows=await recentIncoming(quotes[0]||q);
 if(rows instanceof Response)return rows;
 let examined=0;
 for(const row of rows){
  const tx=transaction(row);
  const hash=String(tx?.hash??row?.hash??tx?.txHash??row?.txHash??"").trim().toLowerCase();
  if(!HASH.test(hash))continue;
  const stamp=epochMillis(tx?.timestamp??tx?.block?.timestamp??tx?.blockTimestamp??tx?.createdAt);
  if(stamp&&stamp<Date.parse(cutoff))continue;
  const sender=String(tx?.sender??tx?.from??tx?.senderAddress??"");
  if(sender&&sender!==a)continue;
  const state=String(tx?.status??row?.status??"").toLowerCase();
  if(state&& !["success","onchain","on-chain","confirmed"].includes(state))continue;
  examined+=1;
  let detail=row,matchedQuote:any=null,payment:any=null;
  for(const candidate of quotes){
   payment=validTransfer(detail,hash,a,BigInt(candidate.klv_amount_atomic),candidate.created_at,candidate.expires_at);
   if(payment){matchedQuote=candidate;break}
  }
  if(!payment){
   detail=await transactionByHash(hash);
   if(!detail)continue;
   for(const candidate of quotes){
    payment=validTransfer(detail,hash,a,BigInt(candidate.klv_amount_atomic),candidate.created_at,candidate.expires_at);
    if(payment){matchedQuote=candidate;break}
   }
  }
  if(payment&&matchedQuote)return activatePayment(db,id,matchedQuote,a,hash,payment);
  if(examined>=20)break;
 }
 return out({ok:false,found:false,checkedAt:new Date().toISOString()});
}

async function redeemPassCode(db:Admin,id:string,rawCode:any):Promise<Response>{
 const normalized=String(rawCode??"").toUpperCase().replace(/[^A-Z0-9]/g,"");
 if(!/^MG[A-HJ-NP-Z2-9]{16}$/.test(normalized))return out({error:"Enter a valid 10-day free pass code."},400);
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(normalized));
 const hash=Array.from(new Uint8Array(digest),(byte)=>byte.toString(16).padStart(2,"0")).join("");
 const {data,error}=await db.rpc("redeem_membership_pass_code",{p_user_id:id,p_code_hash:hash});
 if(error)return out({error:"The free pass could not be redeemed. Please try again."},503);
 if(!data?.ok)return out({error:"That free pass code is invalid or has already been used."},409);
 return out({ok:true,expiresAt:data.expires_at,daysAdded:10});
}

// ---------------------------------------------------------------------------------------------------
// CRO (Cronos) and SOL (Solana) Gate Pass payments.
const CRONOS_RPC=Deno.env.get("CRONOS_RPC_URL")||"https://evm.cronos.org";
const SOLANA_RPC=Deno.env.get("SOLANA_RPC_URL")||"https://api.mainnet-beta.solana.com";
const chainPriceCache:Record<string,any>={};
async function getJson(url:string,timeout=8000):Promise<any|null>{
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),timeout);
 try{const r=await fetch(url,{signal:ctl.signal,headers:{accept:"application/json","cache-control":"no-cache"}});return r.ok?await r.json():null}
 catch{return null}finally{clearTimeout(timer)}
}
/** JSON-RPC call. Returns {result} or {failed:true} when the node could not be reached. */
async function rpc(url:string,method:string,params:unknown[],timeout=10000):Promise<{result?:any,failed?:boolean}>{
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),timeout);
 try{
  const r=await fetch(url,{method:"POST",signal:ctl.signal,headers:{"content-type":"application/json",accept:"application/json"},
   body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});
  if(!r.ok)return{failed:true};
  const j=await r.json();
  if(j?.error)return{failed:true};
  return{result:j?.result??null};
 }catch{return{failed:true}}finally{clearTimeout(timer)}
}
async function chainPrice(chain:string):Promise<any|null>{
 const cached=chainPriceCache[chain];
 if(cached&&Date.now()-cached.at<10000)return cached;
 if(chain==="dash"){
  // Crypto.com has no DASH/USD book: Coinbase first, Kraken as the fallback.
  let d=parseCoinbaseSpot(await getJson("https://api.coinbase.com/v2/prices/DASH-USD/spot"));
  if(d)d={...d,source:"Coinbase"};
  if(!d)d=parseKrakenTicker(await getJson("https://api.kraken.com/0/public/Ticker?pair=DASHUSD"),"DASHUSD");
  if(!d){console.error("Gate Pass price feed failed",{chain});return null}
  return chainPriceCache[chain]={...d,at:Date.now()};
 }
 const instrument=chain==="cro"?"CRO_USD":"SOL_USD";
 let p=parseCryptoComTicker(await getJson("https://api.crypto.com/exchange/v1/public/get-tickers?instrument_name="+instrument),instrument);
 // Coinbase is a fallback for SOL only: its CRO book is thin and can sit far from the Crypto.com market.
 if(!p&&chain==="sol")p=parseCoinbaseSpot(await getJson("https://api.coinbase.com/v2/prices/SOL-USD/spot"));
 if(!p){console.error("Gate Pass price feed failed",{chain});return null}
 return chainPriceCache[chain]={...p,at:Date.now()};
}
async function chainRate(chain:string):Promise<Response>{
 const c=(PAY_CHAINS as any)[chain],p=await chainPrice(chain);
 if(!p)return out({error:`The live ${c.symbol} price feed is temporarily unavailable.`},503);
 return out({chain,symbol:c.symbol,usdPrice:p.price,sourceTime:p.sourceTime,priceSource:p.source});
}
async function chainQuote(db:Admin,id:string,chain:string,b:any):Promise<Response>{
 const c=(PAY_CHAINS as any)[chain];
 if(chain==="dash")return dashQuote(db,id,b);
 const payer=normalizePayer(chain,b.payerAddress);
 if(!payer)return out({error:`Connect your ${c.name} wallet before requesting a ${c.symbol} quote.`},409);
 const product=productOf(b);
 const plan=planFor(product,b);if(!plan)return out({error:"Choose a valid membership term."},400);
 {const refused=await productRefusal(db,id,product,chain);if(refused)return refused}
 const p=await chainPrice(chain);if(!p)return out({error:`The live ${c.symbol} price feed is temporarily unavailable. Please refresh your quote.`},503);
 const atomic=quoteAtomic(plan.usd,p.price,c.decimals),expires=new Date(Date.now()+600000).toISOString();
 const {data,error}=await db.from("membership_quotes").insert({user_id:id,chain,product,payer_address:payer,usd_price:p.price,usd_amount:plan.usd,duration_days:plan.days,amount_atomic:atomic.toString(),source_time:p.sourceTime,expires_at:expires}).select("id").single();
 if(error||!data?.id)return quoteFailed(error);
 const memo=paymentMemo(data.id);
 return out({quoteId:data.id,product,chain,symbol:c.symbol,usdPrice:p.price,usdAmount:plan.usd,durationDays:plan.days,
  amount:decimalUnits(atomic,c.decimals,6),amountAtomic:atomic.toString(),decimals:c.decimals,expiresAt:expires,
  sourceTime:p.sourceTime,priceSource:p.source,receiverAddress:c.receiver,payerAddress:payer,memo,
  memoHex:chain==="cro"?utf8Hex(memo):undefined,chainId:c.chainId});
}
async function readTransfer(chain:string,hash:string):Promise<any>{
 if(chain==="cro"){
  const tx=await rpc(CRONOS_RPC,"eth_getTransactionByHash",[hash]);
  if(tx.failed)return{unreachable:true};
  if(!tx.result?.blockNumber)return readCronosTransfer({tx:tx.result,receipt:null,block:null},hash);
  const [receipt,block]=await Promise.all([
   rpc(CRONOS_RPC,"eth_getTransactionReceipt",[hash]),
   rpc(CRONOS_RPC,"eth_getBlockByNumber",[tx.result.blockNumber,false]),
  ]);
  if(receipt.failed||block.failed)return{unreachable:true};
  return readCronosTransfer({tx:tx.result,receipt:receipt.result,block:block.result},hash);
 }
 const r=await rpc(SOLANA_RPC,"getTransaction",[hash,{encoding:"jsonParsed",commitment:"confirmed",maxSupportedTransactionVersion:0}]);
 if(r.failed)return{unreachable:true};
 return readSolanaTransfer(r.result,hash);
}
async function watchChainPayment(db:Admin,id:string,chain:string,rawHash:string):Promise<Response>{
 const c=(PAY_CHAINS as any)[chain],hash=normalizeTxId(chain,rawHash);
 if(!hash)return out({error:chain==="cro"?"Enter the 0x… transaction hash from your Cronos wallet.":"Enter the transaction signature from your Solana wallet."},400);
 const prior=await alreadyRecorded(db,id,hash);if(prior)return prior;
 const transfer=await readTransfer(chain,hash);
 if(transfer.unreachable)return out({error:`${c.name} mainnet is taking a moment to respond. We’ll retry automatically.`},503);
 if(transfer.pending)return out({ok:false,found:false,pending:true,checkedAt:new Date().toISOString()});
 if(transfer.error)return out({error:transfer.error},400);
 const {data:q,error:qe}=await db.from("membership_quotes").select("*").eq("id",transfer.quoteId).eq("user_id",id).maybeSingle();
 if(qe)return out({error:"Could not read your membership quote."},503);
 if(q?.used_at)return out({error:"This quote has already been used. Contact support with the transaction id."},409);
 const verdict=transferPaysQuote(transfer,q);
 if(!verdict.ok)return out({error:verdict.reason},400);
 return activatePayment(db,id,q,q.payer_address,hash,transfer,chain,c.receiver);
}
// ---------------------------------------------------------------------------------------------------
// DASH from the DashPay mobile wallet. DashPay cannot attach a memo or share its address, so a quote is matched
// by its exact amount (see create_dash_quote in the gate_pass_dash migration and payChains.js).
const DASH_INSIGHT=Deno.env.get("DASH_INSIGHT_URL")||"https://insight.dash.org/insight-api";
async function dashQuote(db:Admin,id:string,b:any):Promise<Response>{
 const c=PAY_CHAINS.dash;
 const product=productOf(b);
 const plan=planFor(product,b);if(!plan)return out({error:"Choose a valid membership term."},400);
 {const refused=await productRefusal(db,id,product,"dash");if(refused)return refused}
 const p=await chainPrice("dash");if(!p)return out({error:"The live DASH price feed is temporarily unavailable. Please refresh your quote."},503);
 const base=dashQuoteAtomic(plan.usd,p.price,1)-1n,expires=new Date(Date.now()+600000).toISOString();
 const {data,error}=await db.rpc("create_dash_quote",{p_user_id:id,p_product:product,p_usd_price:p.price,p_usd_amount:plan.usd,
  p_duration_days:plan.days,p_base_atomic:base.toString(),p_source_time:p.sourceTime,p_expires_at:expires});
 if(error){console.error("DASH quote failed",error.message);return quoteFailed(error)}
 if(!data?.id)return out({error:"Many DASH payments are being made right now. Please try again in a minute."},503);
 const atomic=BigInt(data.amount_atomic);
 return out({quoteId:data.id,product,chain:"dash",symbol:c.symbol,usdPrice:p.price,usdAmount:plan.usd,durationDays:plan.days,
  amount:decimalUnits(atomic,c.decimals,8),amountAtomic:atomic.toString(),decimals:c.decimals,expiresAt:expires,
  sourceTime:p.sourceTime,priceSource:p.source,receiverAddress:c.receiver,paymentUri:dashPaymentUri(c.receiver,atomic)});
}
/** GET an Insight path. {json} on 200, {missing:true} on 404 (not seen yet), {failed:true} when unreachable. */
async function dashGet(path:string):Promise<{json?:any,missing?:boolean,failed?:boolean}>{
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),10000);
 try{
  const r=await fetch(DASH_INSIGHT+path,{signal:ctl.signal,headers:{accept:"application/json","cache-control":"no-cache"}});
  if(r.status===404)return{missing:true};
  if(!r.ok)return{failed:true};
  return{json:await r.json()};
 }catch{return{failed:true}}finally{clearTimeout(timer)}
}
/**
 * Watch for a DASH quote's payment. With a transaction id, that one transaction is checked; without one, the
 * vault's latest transactions are searched for an output of exactly the quoted amount.
 */
async function watchDashPayment(db:Admin,id:string,quoteId:string,rawHash:string):Promise<Response>{
 const c=PAY_CHAINS.dash;
 if(!UUID.test(quoteId))return out({error:"Refresh your DASH quote to continue."},400);
 const {data:q,error:qe}=await db.from("membership_quotes").select("*").eq("id",quoteId).eq("user_id",id).eq("chain","dash").maybeSingle();
 if(qe)return out({error:"Could not read your membership quote."},503);
 if(!q)return out({error:"This quote could not be found. Refresh your quote."},404);
 if(q.used_at){
  const {data:paid}=await db.from("membership_payments").select("tx_hash").eq("quote_id",q.id).maybeSingle();
  const prior=paid?.tx_hash?await alreadyRecorded(db,id,paid.tx_hash):null;
  return prior||out({error:"This quote has already been used."},409);
 }
 const hash=rawHash?normalizeTxId("dash",rawHash):"";
 if(rawHash&&!hash)return out({error:"Enter the 64-character transaction id from DashPay."},400);
 let candidates:any[]=[];
 if(hash){
  const prior=await alreadyRecorded(db,id,hash);if(prior)return prior;
  const r=await dashGet("/tx/"+hash);
  if(r.failed)return out({error:"The Dash network is taking a moment to respond. We’ll retry automatically."},503);
  if(r.missing)return out({ok:false,found:false,pending:true,checkedAt:new Date().toISOString()});
  candidates=[r.json];
 }else{
  if(Date.parse(q.expires_at)+LATE_SEARCH_MS<Date.now())return out({error:"This DASH quote has expired. If you already paid, enter the transaction id from DashPay."},410);
  for(const page of [0,1]){
   const r=await dashGet(`/txs?address=${c.receiver}&pageNum=${page}`);
   if(r.failed){if(page===0)return out({error:"The Dash network is taking a moment to respond. We’ll retry automatically."},503);break}
   const txs=Array.isArray(r.json?.txs)?r.json.txs:[];
   candidates.push(...txs);
   // Newest first: stop once a page reaches back before the quote was made.
   const oldest=Math.min(...txs.map((t:any)=>Number(t?.time)||Infinity));
   if(!txs.length||oldest*1000<Date.parse(q.created_at)-120000)break;
  }
 }
 let pending=false,lastReason="";
 for(const tx of candidates){
  const txid=String(tx?.txid||"").toLowerCase();
  if(!/^[0-9a-f]{64}$/.test(txid))continue;
  let transfer=readDashTransfer(tx,txid,c.receiver);
  if(transfer.error){if(hash)lastReason=transfer.error;continue}
  if(transfer.pending){
   // Unconfirmed and not marked locked by Insight. For the transaction named, or one paying exactly this amount,
   // ask Blockchair whether Dash has InstantSend-locked it, which happens within seconds of sending.
   const exact=hash||(tx.vout||[]).some((o:any)=>o?.scriptPubKey?.addresses?.[0]===c.receiver&&String(o?.value)===decimalUnits(q.amount_atomic,8,8));
   if(!exact)continue;
   const lock=await dashInstantLock(txid);
   if(lock?.locked)transfer=readDashTransfer(withDashLock(tx,lock),txid,c.receiver);
   if(transfer.pending||transfer.error){pending=true;continue}
  }
  let target=q,verdict=dashTransferPaysQuote(transfer,q);
  if(!verdict.ok&&hash){
   // A pasted transaction id may pay an earlier quote of this account (the window made a new one after the
   // payment was sent): match it to an unused quote for the same product with exactly that amount.
   const {data:others}=await db.from("membership_quotes").select("*").eq("user_id",id).eq("chain","dash").eq("product",q.product)
    .is("used_at",null).gt("created_at",new Date(Date.now()-7*864e5).toISOString()).in("amount_atomic",transfer.amounts.map(String));
   for(const other of others||[]){const v=dashTransferPaysQuote(transfer,other);if(v.ok){target=other;verdict=v;break}}
  }
  if(!verdict.ok){if(hash)lastReason=verdict.reason;continue}
  const {data:used}=await db.from("membership_payments").select("user_id").eq("tx_hash",txid).maybeSingle();
  if(used){if(used.user_id===id){const prior=await alreadyRecorded(db,id,txid);if(prior)return prior}continue}
  return activatePayment(db,id,target,null as any,txid,{amount:verdict.amount},"dash",c.receiver);
 }
 if(hash&&lastReason)return out({error:lastReason},400);
 return out({ok:false,found:pending,pending:true,checkedAt:new Date().toISOString()});
}
const DASH_LOCK_URL=Deno.env.get("DASH_LOCK_URL")||"https://api.blockchair.com/dash/dashboards/transaction/";
/** Has Dash InstantSend-locked this transaction? null when Blockchair cannot answer (the block confirmation still counts). */
async function dashInstantLock(txid:string):Promise<{locked:boolean,millis:number|null}|null>{
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),8000);
 try{
  const r=await fetch(DASH_LOCK_URL+txid,{signal:ctl.signal,headers:{accept:"application/json"}});
  if(!r.ok)return null;
  return readBlockchairDashLock(await r.json(),txid);
 }catch{return null}finally{clearTimeout(timer)}
}
/** How long after a DASH quote expires the vault is still searched without a transaction id. */
const LATE_SEARCH_MS=30*60_000;
async function solanaBlockhash():Promise<Response>{
 const r=await rpc(SOLANA_RPC,"getLatestBlockhash",[{commitment:"confirmed"}]);
 const value=r.result?.value;
 if(r.failed||!value?.blockhash)return out({error:"Solana mainnet is busy. Please try again."},503);
 return out({blockhash:value.blockhash,lastValidBlockHeight:value.lastValidBlockHeight});
}

// ---------------------------------------------------------------------------------------------------
// Referrals: 5% of a referred player's Gate Pass payment, in the token paid, to a connected payout wallet.
async function referralCodeFor(db:Admin,id:string):Promise<any>{
 const {data,error}=await db.from("referral_codes").select("*").eq("user_id",id).maybeSingle();
 if(error)return null;
 if(data)return data;
 for(let i=0;i<6;i++){
  const code=makeReferralCode(crypto.getRandomValues(new Uint8Array(8)));
  const {data:made,error:e}=await db.from("referral_codes").insert({user_id:id,code}).select("*").single();
  if(made)return made;
  if(e&&!String(e.message||"").toLowerCase().includes("duplicate"))break;
  const {data:again}=await db.from("referral_codes").select("*").eq("user_id",id).maybeSingle();
  if(again)return again;
 }
 return null;
}
async function referralPage(db:Admin,id:string):Promise<Response>{
 const row=await referralCodeFor(db,id);
 if(!row)return out({error:"Your referral link could not be prepared. Please try again."},503);
 const [refs,rewards,linked]=await Promise.all([
  db.from("referrals").select("referee_id, created_at").eq("referrer_id",id).order("created_at",{ascending:false}).limit(500),
  db.from("referral_rewards").select("referee_id, chain, amount_atomic::text, usd_amount, status, payout_tx_hash, created_at").eq("referrer_id",id).order("created_at",{ascending:false}).limit(1000),
  walletFor(db,id),
 ]);
 if(refs.error||rewards.error)return out({error:"Your referrals could not be loaded."},503);
 const referrals=refs.data||[],ids=referrals.map((r:any)=>r.referee_id);
 let names:Record<string,string>={},memberships:any[]=[];
 if(ids.length){
  const [chars,ms]=await Promise.all([
   db.from("characters").select("user_id, name").in("user_id",ids),
   db.from("memberships").select("user_id, expires_at").in("user_id",ids),
  ]);
  for(const c of chars.data||[])names[c.user_id]=c.name;
  memberships=ms.data||[];
 }
 const summary=summarizeReferrals({referrals,names,memberships,rewards:rewards.data||[]} as any);
 return out({code:row.code,payout:{klv:row.payout_klv_address||null,cro:row.payout_cro_address||null,sol:row.payout_sol_address||null,dash:row.payout_dash_address||null},
  linkedKlever:linked instanceof Response?null:(linked||null),...summary});
}
async function claimReferral(db:Admin,id:string,raw:any):Promise<Response>{
 const code=normalizeReferralCode(raw);
 if(!code)return out({ok:false,reason:"invalid"});
 const {data,error}=await db.rpc("claim_referral",{p_user_id:id,p_code:code});
 if(error)return out({error:"The referral could not be recorded."},503);
 // Sent again (sign-up already attached it, or a second device kept the same link): it is applied, not refused.
 if(data?.reason==="already_referred"){
  const {data:mine}=await db.from("referrals").select("code").eq("referee_id",id).maybeSingle();
  if(mine?.code===code)return out({ok:true,reason:null});
 }
 return out({ok:!!data?.ok,reason:data?.reason||null});
}
// A player's own referral code. {code, check:true} only says whether it is free; {code} makes it theirs.
// Codes are unique (referral_codes.code is a unique column, stored upper-case, so case never matters).
async function setReferralCode(db:Admin,id:string,b:any):Promise<Response>{
 const problem=customReferralCodeProblem(b.code);
 if(problem)return out({ok:false,available:false,reason:"invalid",error:problem});
 const code=normalizeReferralCode(b.code);
 const row=await referralCodeFor(db,id);
 if(!row)return out({error:"Your referral profile could not be loaded."},503);
 if(row.code===code)return out({ok:true,available:true,reason:"same",code});
 const {data:other,error:e}=await db.from("referral_codes").select("user_id").eq("code",code).maybeSingle();
 if(e)return out({error:"That code could not be checked. Please try again."},503);
 if(other)return out({ok:false,available:false,reason:"taken",error:"That code is already taken."});
 // A code another player has used and changed away from stays theirs: links already shared with it must never
 // start crediting someone else.
 const {data:used,error:ue}=await db.from("referrals").select("referee_id").eq("code",code).neq("referrer_id",id).limit(1);
 if(ue)return out({error:"That code could not be checked. Please try again."},503);
 if(used?.length)return out({ok:false,available:false,reason:"taken",error:"That code is already taken."});
 if(b.check)return out({ok:true,available:true,reason:null,code});
 const {data,error}=await db.from("referral_codes").update({code,updated_at:new Date().toISOString()}).eq("user_id",id).select("code").single();
 if(error){
  const dup=error.code==="23505"||String(error.message||"").toLowerCase().includes("duplicate");
  return dup?out({ok:false,available:false,reason:"taken",error:"That code is already taken."}):out({error:"Your referral code could not be saved."},503);
 }
 return out({ok:true,available:true,reason:null,code:data.code});
}
// World 1 hunter names: {op:"name-check"} while the player types, {op:"name-reserve"} when the character is made,
// {op:"name-release"} when it is deleted. A player's own World 1 hunters never count as taken.
async function hunterName(db:Admin,id:string,op:string,raw:any):Promise<Response>{
 const name=cleanHunterName(raw),problem=hunterNameProblem(name);
 if(problem)return out({name,available:false,reason:"invalid",error:problem});
 if(op==="name-release"){const {error}=await db.rpc("release_hunter_name",{p_user_id:id,p_name:name});return error?out({error:"The name could not be released."},503):out({ok:true})}
 const owned=await ownedCharacterIds(id,name);
 const {data,error}=await db.rpc(op==="name-reserve"?"reserve_hunter_name":"hunter_name_status",{p_user_id:id,p_name:name,p_owned:owned});
 if(error)return out({error:"That name could not be checked. Please try again."},503);
 const available=data==="available";
 return out({name,available,reason:available?null:(data==="invalid"?"invalid":"taken"),error:available?null:(data==="invalid"?"That name cannot be used.":"That name is already taken in World 1.")});
}
async function setReferralPayout(db:Admin,id:string,b:any):Promise<Response>{
 const row=await referralCodeFor(db,id);
 if(!row)return out({error:"Your referral profile could not be loaded."},503);
 const patch:Record<string,string|null>={};
 for(const chain of ["klv","cro","sol","dash"]){
  if(!(chain in (b.payout||{})))continue;
  const raw=b.payout[chain];
  if(raw===null||raw===""){patch[`payout_${chain}_address`]=null;continue}
  const address=normalizePayer(chain,raw);
  if(!address)return out({error:`That is not a valid ${(PAY_CHAINS as any)[chain].name} wallet address.`},400);
  patch[`payout_${chain}_address`]=address;
 }
 if(!Object.keys(patch).length)return out({error:"Nothing to update."},400);
 const {data,error}=await db.from("referral_codes").update({...patch,updated_at:new Date().toISOString()}).eq("user_id",id).select("payout_klv_address, payout_cro_address, payout_sol_address, payout_dash_address").single();
 if(error||!data)return out({error:"Your payout wallet could not be saved."},503);
 return out({ok:true,payout:{klv:data.payout_klv_address||null,cro:data.payout_cro_address||null,sol:data.payout_sol_address||null,dash:data.payout_dash_address||null}});
}

const PLANS:any={"monthly":{days:30,usd:5},"six-month":{days:180,usd:27},"annual":{days:365,usd:48}};
// Character slots: 1 free, up to 4 more at $5 each (see the character_slots and slot_price_5 migrations).
const SLOT_PLAN={days:0,usd:5};
async function slotsFor(db:Admin,id:string):Promise<any|null>{
 const {data,error}=await db.rpc("character_slots_for",{p_user_id:id});
 return error||!data?null:data;
}
async function slotRefusal(db:Admin,id:string):Promise<Response|null>{
 const slots=await slotsFor(db,id);
 if(!slots)return out({error:"Your character slots could not be checked. Please try again."},503);
 if(!slots.canBuy)return out({error:"This account already has every character slot.",slots},409);
 return null;
}
// Riding stable mounts, paid for like a character slot: a $5 Bay Riding Horse and a $15 Alpha Warhorse (see the
// mount_purchases migration), and the four token warhorses (token_warhorses migration): $10 each, a run of 100 of
// each for the whole game, sold only for the token the horse is named for (`chain`). The database refuses a quote
// for one once the run is gone or in another token; the checks here only give the player a plain answer first.
// A paid mount belongs to the account; the game gives it to every hunter on it.
const MOUNT_PLANS:any={"mount_horse":{days:0,usd:5},"mount_alpha":{days:0,usd:15},
 "mount_dash":{days:0,usd:10,chain:"dash",supply:100},"mount_solana":{days:0,usd:10,chain:"sol",supply:100},
 "mount_klever":{days:0,usd:10,chain:"klv",supply:100},"mount_cronos":{days:0,usd:10,chain:"cro",supply:100}};
function isMountProduct(product:any):boolean{return typeof product==="string"&&Object.hasOwn(MOUNT_PLANS,product)}
/** What a request buys: a mount, a character slot or (the default) a Gate Pass. */
function productOf(b:any):string{const p=b?.product;return p==="slot"||isMountProduct(p)?p:"gatepass"}
function planFor(product:string,b:any):any{
 if(product==="slot")return SLOT_PLAN;
 if(isMountProduct(product))return MOUNT_PLANS[product];
 return Object.hasOwn(PLANS,String(b.plan||"monthly"))?PLANS[String(b.plan||"monthly")]:null;
}
async function mountsFor(db:Admin,id:string):Promise<string[]|null>{
 const {data,error}=await db.rpc("account_mounts_for",{p_user_id:id});
 return error||!Array.isArray(data)?null:data;
}
/** How many of each token warhorse are still for sale ({dash:37,...}), not counting a quote `id` holds; null if unknown. */
async function mountStock(db:Admin,id:string|null):Promise<Record<string,number>|null>{
 const {data,error}=await db.rpc("mount_stock",{p_user_id:id});
 return error||!data||typeof data!=="object"?null:data;
}
/**
 * A mount the account already owns is not sold twice; a token warhorse is sold only for its own token, and only
 * while some of its run is left.
 */
async function mountRefusal(db:Admin,id:string,product:string,chain:string):Promise<Response|null>{
 const plan=MOUNT_PLANS[product];
 if(plan.chain&&plan.chain!==chain)return out({error:`This mount is sold for ${(PAY_CHAINS as any)[plan.chain]?.symbol||plan.chain.toUpperCase()} only.`,chain:plan.chain},400);
 const mounts=await mountsFor(db,id);
 if(!mounts)return out({error:"Your mounts could not be checked. Please try again."},503);
 if(mounts.includes(product.slice(6)))return out({error:"This account already owns that mount.",mounts},409);
 if(plan.supply){
  const stock=await mountStock(db,id);
  if(!stock)return out({error:"The stable's count could not be checked. Please try again."},503);
  if(!(Number(stock[product.slice(6)])>0))return out({error:"Every one of these warhorses has been sold.",soldOut:true,stock},409);
 }
 return null;
}
async function productRefusal(db:Admin,id:string,product:string,chain:string):Promise<Response|null>{
 if(product==="slot")return slotRefusal(db,id);
 if(isMountProduct(product))return mountRefusal(db,id,product,chain);
 return null;
}
/** A quote the database would not take: the last of a token warhorse went to someone else first, or a plain failure. */
function quoteFailed(error:any):Response{
 const m=String(error?.message||"");
 if(m.includes("mount_sold_out"))return out({error:"Every one of these warhorses has been sold.",soldOut:true},409);
 if(m.includes("mount_wrong_chain"))return out({error:"This mount is sold for its own token only."},400);
 if(m.includes("mount_already_owned"))return out({error:"This account already owns that mount."},409);
 return out({error:"Could not prepare a membership quote."},503);
}
async function handle(db:Admin,id:string,b:any){
 const chain=String(b.chain||"klv").toLowerCase();
 if(chain!=="klv"){
  if(!chainFor(chain))return out({error:"Choose KLV, CRO, SOL or DASH."},400);
  if(b.op==="rate")return chainRate(chain);
  if(b.op==="quote")return chainQuote(db,id,chain,b);
  if(chain==="dash"&&(b.op==="watch"||b.op==="verify"))return watchDashPayment(db,id,String(b.quoteId||""),String(b.txHash||""));
  if(b.op==="watch"||b.op==="verify")return watchChainPayment(db,id,chain,String(b.txHash||""));
  if(b.op==="blockhash"&&chain==="sol")return solanaBlockhash();
 }
 if(b.op==="slots"){const slots=await slotsFor(db,id);return slots?out({slots}):out({error:"Your character slots could not be checked."},503)}
 if(b.op==="mounts"){const mounts=await mountsFor(db,id);return mounts?out({mounts}):out({error:"Your mounts could not be checked."},503)}
 if(b.op==="mount-stock"){const stock=await mountStock(db,null);return stock?out({stock}):out({error:"The stable's count could not be checked."},503)}
 if(b.op==="referral")return referralPage(db,id);
 if(b.op==="referral-claim")return claimReferral(db,id,b.code);
 if(b.op==="referral-payout")return setReferralPayout(db,id,b);
 if(b.op==="referral-code")return setReferralCode(db,id,b);
 if(b.op==="name-check"||b.op==="name-reserve"||b.op==="name-release")return hunterName(db,id,b.op,b.name);
 if(b.op==="status"){const a=await walletFor(db,id);if(a instanceof Response)return a;
 const {data,error}=await db.from("memberships").select("expires_at").eq("user_id",id).maybeSingle();if(error)return out({error:"Could not read membership."},503);
 const expiresAt=data?.expires_at||null,active=!!expiresAt&&Date.parse(expiresAt)>Date.now();
 return out({connected:!!a,walletAddress:a||null,expiresAt,active})}
 if(b.op==="watch")return watchPayment(db,id,String(b.quoteId||""),String(b.txHash||""));
 if(b.op==="redeem")return redeemPassCode(db,id,b.code);
 if(b.op==="rate"){const p=await ticker();if(!p)return out({error:"Swopus live KLV/USDT price feed is temporarily unavailable."},503);return out({usdPrice:p.price,sourceTime:p.sourceTime,priceSource:p.source});}
 if(b.op==="quote"){const a=await walletFor(db,id);if(a instanceof Response)return a;if(!a)return out({error:"Connect your Klever wallet in character selection before paying."},409);
 const product=productOf(b);
 const plan=planFor(product,b);if(!plan)return out({error:"Choose a valid membership term."},400);
 {const refused=await productRefusal(db,id,product,"klv");if(refused)return refused}
 const p=await ticker();if(!p)return out({error:"Swopus live KLV/USDT price feed is temporarily unavailable. Please refresh your quote."},503);
 const atomic=BigInt(Math.ceil(plan.usd/p.price*1e6)),expires=new Date(Date.now()+600000).toISOString();
 const {data,error}=await db.from("membership_quotes").insert({user_id:id,chain:"klv",product,klever_address:a,usd_price:p.price,usd_amount:plan.usd,duration_days:plan.days,klv_amount_atomic:atomic.toString(),amount_atomic:atomic.toString(),source_time:p.sourceTime,expires_at:expires}).select("id").single();
 if(error||!data?.id)return quoteFailed(error);
 return out({quoteId:data.id,product,usdPrice:p.price,usdAmount:plan.usd,durationDays:plan.days,klvAmount:(Number(atomic)/1e6).toFixed(6),expiresAt:expires,sourceTime:p.sourceTime,priceSource:p.source,receiverAddress:RECEIVER})}
 if(b.op==="verify"){const qid=String(b.quoteId||""),hash=String(b.txHash||"").trim().toLowerCase();if(!UUID.test(qid)||!HASH.test(hash))return out({error:"Enter the 64-character transaction hash from Klever."},400);
 const {data:q,error:qe}=await db.from("membership_quotes").select("*").eq("id",qid).eq("user_id",id).maybeSingle();
 if(qe)return out({error:"Could not read payment quote."},503);if(!q||q.used_at||Date.parse(q.created_at)<Date.now()-7*24*60*60*1000)return out({error:"Quote expired. Request a new one."},410);
 const a=await walletFor(db,id);if(a instanceof Response)return a;if(!a||a!==q.klever_address)return out({error:"Your linked wallet changed. Request a new quote."},409);
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),10000);let chain:any;
 try{const r=await fetch(CHAIN_API+"/v1.0/transaction/"+hash,{signal:ctl.signal});if(!r.ok)return out({error:r.status===404?"Transaction not indexed on Klever mainnet yet.":"Klever could not confirm the transaction."},409);chain=await r.json()}
 catch{return out({error:"Klever mainnet is unavailable. Try again shortly."},503)}finally{clearTimeout(timer)}
 const payment=validTransfer(chain,hash,a,BigInt(q.klv_amount_atomic),q.created_at,q.expires_at);if(!payment)return out({error:"The confirmed transaction does not match the required KLV amount, linked sender and membership receiving address."},400);
 return activatePayment(db,id,q,a,hash,payment)}
 return out({error:"Unknown membership operation."},400)
}
export default {fetch:withSupabase({auth:["publishable"],cors:{headers:CORS_HEADERS}},async(req,ctx)=>{
 if(req.method!=="POST")return out({error:"Send a POST."},405);let b:any;try{const s=await req.text();if(s.length>12000)return out({error:"Request too large."},413);b=JSON.parse(s)}catch{return out({error:"Invalid request."},400)}
 try{const u=await userFor(b?.accessToken);if(u instanceof Response)return u;return await handle(timedAdmin(ctx.supabaseAdmin as unknown as Admin) as Admin,u.id,b)}
 catch(e){if(isDbTimeout(e))return out({error:"Membership service unavailable."},503);throw e}
})};
