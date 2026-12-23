import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const url=Deno.env.get('SUPABASE_URL')!;
const anon=Deno.env.get('SUPABASE_ANON_KEY')!;
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const clientId='01MAG7NBFXYM6F3JPDC4KV7D63';
const redirectUri='https://vwmntsvcozsvfxlpgygg.supabase.co/functions/v1/kick-oauth';
const site='https://volksarcade.github.io/Volks-Arcade/';

function response(body:unknown,status:number,origin:string|null){
  const headers:Record<string,string>={'content-type':'application/json','cache-control':'no-store','vary':'Origin'};
  if(origin==='https://volksarcade.github.io'||origin==='http://localhost:3000'||origin==='http://127.0.0.1:3000'){
    headers['access-control-allow-origin']=origin;headers['access-control-allow-headers']='authorization,apikey,content-type,x-client-info';headers['access-control-allow-methods']='POST,OPTIONS';
  }
  return new Response(JSON.stringify(body),{status,headers});
}
const b64url=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
Deno.serve(async(req:Request)=>{
  const origin=req.headers.get('origin');
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{'access-control-allow-origin':origin||'*','access-control-allow-headers':'authorization,apikey,content-type,x-client-info','access-control-allow-methods':'POST,OPTIONS'}});
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  if(req.method==='POST'){
    const token=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');
    if(!token)return response({error:'Sign in to connect Kick.'},401,origin);
    const authClient=createClient(url,anon,{global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false}});
    const {data:auth,error:authError}=await authClient.auth.getUser();
    if(authError||!auth.user)return response({error:'Your VA session expired. Sign in and try again.'},401,origin);
    const bytes=new Uint8Array(48);crypto.getRandomValues(bytes);
    const state=b64url(bytes);
    const verifier=b64url(crypto.getRandomValues(new Uint8Array(64)));
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
    const challenge=b64url(new Uint8Array(digest));
    const {error}=await admin.from('kick_oauth_states').insert({state,user_id:auth.user.id,code_verifier:verifier,expires_at:new Date(Date.now()+10*60*1000).toISOString()});
    if(error)return response({error:'Could not start Kick linking. Please try again.'},500,origin);
    const params=new URLSearchParams({client_id:clientId,response_type:'code',redirect_uri:redirectUri,scope:'user:read',state,code_challenge:challenge,code_challenge_method:'S256'});
    return response({url:'https://id.kick.com/oauth/authorize?'+params.toString()},200,origin);
  }
  if(req.method==='GET'){
    const u=new URL(req.url),code=u.searchParams.get('code'),state=u.searchParams.get('state');
    const fail=(reason:string)=>Response.redirect(site+'?kick-error='+encodeURIComponent(reason)+'#profile',303);
    if(!code||!state)return fail('Kick connection was not completed.');
    const {data:attempt,error}=await admin.from('kick_oauth_states').select('state,user_id,code_verifier,expires_at').eq('state',state).maybeSingle();
    if(error||!attempt||Date.parse(attempt.expires_at)<Date.now())return fail('Kick connection expired. Please try again.');
    const {data:consumed,error:consumeError}=await admin.from('kick_oauth_states').delete().eq('state',state).select('state').maybeSingle();
    if(consumeError||!consumed)return fail('Kick connection was already used. Please try again.');
    const secret=Deno.env.get('KICK_CLIENT_SECRET');
    if(!secret)return fail('Kick setup is missing its private app secret.');
    const form=new URLSearchParams({grant_type:'authorization_code',client_id:clientId,client_secret:secret,redirect_uri:redirectUri,code,code_verifier:attempt.code_verifier});
    const tokenRes=await fetch('https://id.kick.com/oauth/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:form});
    const tokenData=await tokenRes.json().catch(()=>({}));
    if(!tokenRes.ok||typeof tokenData.access_token!=='string')return fail('Kick could not complete account linking.');
    const userRes=await fetch('https://api.kick.com/public/v1/users',{headers:{Authorization:'Bearer '+tokenData.access_token}});
    const userData=await userRes.json().catch(()=>({}));
    const kickUser=Array.isArray(userData.data)?userData.data[0]:null;
    const externalId=String(kickUser?.user_id||'');
    const username=String(kickUser?.name||kickUser?.username||'');
    if(!externalId||!username)return fail('Kick did not return your account details.');
    const {error:linkError}=await admin.from('kick_social_links').upsert({user_id:attempt.user_id,external_id:externalId,username,connected_at:new Date().toISOString()},{onConflict:'user_id'});
    if(linkError)return fail('That Kick account may already be linked to another VA profile.');
    return Response.redirect(site+'?kick-connected=1#profile',303);
  }
  return response({error:'Method not allowed.'},405,origin);
});