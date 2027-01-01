export const maxDuration = 20;
function clean(s: string) { return s.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim(); }
export async function POST(req: Request) {
  const body = await req.json().catch(() => null), q = typeof body?.query === "string" ? body.query.trim().slice(0, 300) : "";
  if (!q) return Response.json({ error: "Enter a search query." }, { status: 400 });
  try {
    const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`, { headers: { "User-Agent": "Mozilla/5.0 AFG-AI/1.0" }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error();
    const html = await res.text(), results: {title:string;url:string;snippet:string}[] = [];
    const re = /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>|<td[^>]+class="result-snippet"[^>]*>([\s\S]*?)<\/td>|<div[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/div>)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html)) && results.length < 8) {
      let link=m[1].replace(/&amp;/g,"&"); try { const u=new URL(link); link=u.searchParams.get("uddg") ? decodeURIComponent(u.searchParams.get("uddg")!) : link; } catch {}
      if (/^https?:\/\//i.test(link)) results.push({title:clean(m[2]),url:link,snippet:clean(m[3]||m[4]||m[5]||"")});
    }
    return Response.json({ results, query:q, source:"DuckDuckGo HTML" });
  } catch { return Response.json({ error:"Internet search is temporarily unavailable." }, { status:502 }); }
}
