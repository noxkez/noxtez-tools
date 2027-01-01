import { getDb,databaseConfigured } from "@/server/db";
import { roomVersion } from "@/server/community";
import { apiError,HttpError,rateLimit,slug,sourceKey } from "@/server/http";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const encoder = new TextEncoder();

// Share only a public revision number within this instance. Histories are personalized.
const versions=new Map<string,{value:string,until:number}>();
async function current(db:Awaited<ReturnType<typeof getDb>>,room:string){
 const cached=versions.get(room);
 if(cached&&cached.until>Date.now())return cached.value;
 const value=await roomVersion(db,room);
 if(versions.size>=128)versions.delete(versions.keys().next().value!);
 versions.set(room,{value,until:Date.now()+1400});
 return value;
}
export async function GET(request:Request) {
  try {
    if (!databaseConfigured()) throw new HttpError(503,"Community storage is not configured.");
    const db = await getDb();
    const room = slug(new URL(request.url).searchParams.get("room"));
    await rateLimit(db,"community-stream",sourceKey(request),180,60);
    let version = await current(db,room);
    let interval=1600;
    let cancelled = false;
    let timer:ReturnType<typeof setTimeout>;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const close = () => {
          if (cancelled) return;
          cancelled = true; clearTimeout(timer); request.signal.removeEventListener("abort",close);
          controller.close();
        };
        request.signal.addEventListener("abort",close,{once:true});
        if (request.signal.aborted) { close(); return; }
        const expiry = Date.now() + 52_000;
        const publish = (data:string) => controller.enqueue(encoder.encode(data));
        async function check() {
          if (cancelled || Date.now() > expiry) { close(); return; }
          try {
            const next = await current(db,room);
            if (cancelled) return;
            if (next !== version) { interval=1600; version = next; publish("data: " + version + "\n\n"); }
            else { interval=Math.min(interval+800,4800); publish(": keepalive\n\n"); }
            timer = setTimeout(check,interval);
          } catch { close(); }
        }
        publish("retry: 3000\ndata: " + version + "\n\n");
        timer = setTimeout(check,interval);
      },
      cancel() { cancelled = true; clearTimeout(timer); }
    });
    return new Response(stream,{ headers:{ "Content-Type":"text/event-stream","Cache-Control":"no-store, no-transform","X-Accel-Buffering":"no" } });
  } catch (error) { return apiError(error); }
}

