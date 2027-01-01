import pdf from "pdf-parse";
export const maxDuration = 30;
export async function POST(req: Request) {
  const form=await req.formData().catch(()=>null), file=form?.get("file");
  if (!(file instanceof File)) return Response.json({error:"Upload a file first."},{status:400});
  if(file.size>8*1024*1024) return Response.json({error:"Maximum file size is 8 MB."},{status:413});
  try {
    let text="";
    if(file.name.toLowerCase().endsWith(".pdf")) text=(await pdf(Buffer.from(await file.arrayBuffer()))).text;
    else if(/\.(txt|md|csv|json|log)$/i.test(file.name)) text=await file.text();
    else return Response.json({error:"Supported formats: PDF, TXT, MD, CSV, JSON and LOG."},{status:415});
    text=text.replace(/\u0000/g,"").trim().slice(0,30000);
    if(!text) return Response.json({error:"No readable text was found."},{status:422});
    return Response.json({name:file.name,text,characters:text.length,truncated:text.length>=30000});
  } catch { return Response.json({error:"Could not read this file. It may be damaged or scanned."},{status:422}); }
}
