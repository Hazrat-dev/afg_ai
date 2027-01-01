function cfg(){const url=process.env.NEXT_PUBLIC_SUPABASE_URL,anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;return url&&anon?{url:url.replace(/\/+$/,""),anon}:null;}
export async function GET(req:Request){
 const c=cfg(),token=req.headers.get("authorization")?.replace(/^Bearer\s+/i,"");if(!c)return Response.json({error:"Supabase is not configured."},{status:503});if(!token)return Response.json({error:"Sign in first."},{status:401});
 const r=await fetch(`${c.url}/rest/v1/chats?select=id,title,messages,updated_at&order=updated_at.desc`,{headers:{apikey:c.anon,Authorization:`Bearer ${token}`},cache:"no-store"});const data=await r.json().catch(()=>[]);
 return Response.json(r.ok?{chats:data}:{error:"Could not load saved chats."},{status:r.ok?200:r.status});
}
export async function PUT(req:Request){
 const c=cfg(),token=req.headers.get("authorization")?.replace(/^Bearer\s+/i,"");if(!c)return Response.json({error:"Supabase is not configured."},{status:503});if(!token)return Response.json({error:"Sign in first."},{status:401});
 const b=await req.json().catch(()=>null);if(!b||typeof b.id!=="string"||typeof b.title!=="string"||!Array.isArray(b.messages))return Response.json({error:"Invalid chat data."},{status:400});
 const r=await fetch(`${c.url}/rest/v1/chats?on_conflict=id`,{method:"POST",headers:{apikey:c.anon,Authorization:`Bearer ${token}`,"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({id:b.id,title:b.title.slice(0,100),messages:b.messages.slice(-100),updated_at:new Date().toISOString()})});
 return new Response(r.ok?null:"Could not save chat.",{status:r.ok?204:r.status});
}
export async function DELETE(req:Request){
 const c=cfg(),token=req.headers.get("authorization")?.replace(/^Bearer\s+/i,"");if(!c)return Response.json({error:"Supabase is not configured."},{status:503});if(!token)return Response.json({error:"Sign in first."},{status:401});
 const id=new URL(req.url).searchParams.get("id");if(!id)return Response.json({error:"Chat id is required."},{status:400});
 const r=await fetch(`${c.url}/rest/v1/chats?id=eq.${encodeURIComponent(id)}`,{method:"DELETE",headers:{apikey:c.anon,Authorization:`Bearer ${token}`}});
 return new Response(r.ok?null:"Could not delete cloud chat.",{status:r.ok?204:r.status});
}
