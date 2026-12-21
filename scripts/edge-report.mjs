// Stream Cloudflare HTTP request logs (one JSON record per line).
import { createInterface } from "node:readline";
import { createReadStream } from "node:fs";
const input = process.argv[2] ? createReadStream(process.argv[2]) : process.stdin;
const groups = new Map();
let skipped = 0, records = 0;
for await (const line of createInterface({ input, crlfDelay: Infinity })) {
  let row;
  try { row = JSON.parse(line); } catch { skipped++; continue; }
  const status = Number(row?.EdgeResponseStatus);
  if (!Number.isInteger(status) || status < 100) { skipped++; continue; }
  records++;
  const host = ["www.noxtez.com","noxtez.com"].includes(row.ClientRequestHost) ? row.ClientRequestHost : "other";
  const path = String(row.ClientRequestPath ?? row.ClientRequestURI ?? "/").split(/[?#]/)[0]
    .replace(/^\/community\/profile\/.*/, "/community/profile/*").slice(0,180);
  const agent = String(row.ClientRequestUserAgent ?? "");
  const label = /Googlebot/i.test(agent) ? "Googlebot UA" : /HeadlessChrome|ChromeHeadless/i.test(agent) ? "Headless UA" : /X11.*Linux/i.test(agent) ? "Linux X11 UA" : "Other";
  if (status < 400 && label === "Other" && host !== "www.noxtez.com") continue;
  const key = JSON.stringify([status,host,path,label,row.CacheCacheStatus,row.OriginResponseStatus]);
  groups.set(key,(groups.get(key) ?? 0)+1);
}
const top = [...groups].sort((a,b)=>b[1]-a[1]).slice(0,100)
  .map(([key,count])=>{const [status,host,path,agent,cache,origin]=JSON.parse(key);return {count,status,host,path,agent,cache,origin};});
console.log(JSON.stringify({records,skipped,top},null,2));
