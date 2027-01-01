export async function POST(req: Request, ctx: {params: Promise<{action:string}>}) {
  const {action}=await ctx.params;
  if(action!=="signup"&&action!=="signin") return Response.json({error:"Unknown action."},{status:404});
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL, anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if(!url||!anon) return Response.json({error:"Account service is not configured. Add Supabase URL and anon key."},{status:503});
  const body=await req.json().catch(()=>null), email=typeof body?.email==="string"?body.email.trim():"", password=typeof body?.password==="string"?body.password:"";
  if(!email||password.length<8) return Response.json({error:"Enter a valid email and password with at least 8 characters."},{status:400});
  try {
    const endpoint=action==="signup"?"signup":"token?grant_type=password";
    const r=await fetch(`${url.replace(/\/+$/ ,"")}/auth/v1/${endpoint}`,{method:"POST",headers:{"Content-Type":"application/json",apikey:anon},body:JSON.stringify({email,password}),signal:AbortSignal.timeout(15000)});
    const data=await r.json().catch(()=>({}));
    if(!r.ok) return Response.json({error:data.msg||data.message||data.error_description||data.error||"Authentication failed."},{status:r.status});
    return Response.json({access_token:data.access_token||null,refresh_token:data.refresh_token||null,user:data.user||data});
  } catch {return Response.json({error:"Account service is unreachable."},{status:502});}
}
