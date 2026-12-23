import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const url=Deno.env.get('SUPABASE_URL')!;
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

function json(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});}
function decode64(value:string){const normalized=value.replaceAll('-','+').replaceAll('_','/');const bin=atob(normalized.padEnd(Math.ceil(normalized.length/4)*4,'='));return Uint8Array.from(bin,c=>c.charCodeAt(0));}
function pemBytes(pem:string){const b64=pem.replace(/-----BEGIN [^-]+-----|-----END [^-]+-----|\s/g,'');return decode64(b64);}
async function getKickKey(){
  const res=await fetch('https://api.kick.com/public/v1/public-key',{headers:{accept:'application/json,text/plain'}});
  if(!res.ok)throw new Error('Could not load Kick signing key.');
  const raw=(await res.text()).trim();
  let pem=raw;
  if(raw.startsWith('{')){const parsed=JSON.parse(raw);pem=String(parsed.public_key||parsed.data?.public_key||parsed.data||'');}
  if(!pem.includes('BEGIN PUBLIC KEY'))throw new Error('Kick signing key format was not recognized.');
  return await crypto.subtle.importKey('spki',pemBytes(pem),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
}
Deno.serve(async(req:Request)=>{
  if(req.method==='GET'||req.method==='HEAD')return new Response(req.method==='HEAD'?null:'Kick follow webhook ready.',{status:200,headers:{'content-type':'text/plain','cache-control':'no-store'}});
  if(req.method!=='POST')return json({error:'Method not allowed.'},405);
  try{
    const id=req.headers.get('Kick-Event-Message-Id')||'';
    const timestamp=req.headers.get('Kick-Event-Message-Timestamp')||'';
    const signature=req.headers.get('Kick-Event-Signature')||'';
    const eventType=req.headers.get('Kick-Event-Type')||'';
    if(!id||!timestamp||!signature)return json({error:'Missing signed event headers.'},401);
    const ms=Date.parse(timestamp);
    if(!Number.isFinite(ms)||Math.abs(Date.now()-ms)>10*60*1000)return json({error:'Expired event.'},401);
    const body=await req.text();
    const key=await getKickKey();
    const signed=new TextEncoder().encode(id+'.'+timestamp+'.'+body);
    const valid=await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode64(signature),signed);
    if(!valid)return json({error:'Invalid Kick signature.'},401);
    if(eventType!=='channel.followed')return json({ok:true,ignored:true});
    const payload=JSON.parse(body);
    const broadcaster=payload.broadcaster||{};
    const channel=String(broadcaster.channel_slug||'').toLowerCase();
    const name=String(broadcaster.username||'').toLowerCase();
    if(channel!=='volksarcade'&&name!=='volksarcade')return json({ok:true,ignored:true});
    const externalId=String(payload.follower?.user_id||'');
    if(!externalId)return json({error:'Missing follower id.'},400);
    const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:awarded,error}=await admin.rpc('award_kick_follow_badge',{p_external_id:externalId});
    if(error)throw error;
    return json({ok:true,awarded:Boolean(awarded)});
  }catch(error){
    console.error('Kick webhook processing failed:',error);
    return json({error:'Kick event processing failed.'},500);
  }
});