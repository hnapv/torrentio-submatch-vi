const manifest = {id:"vn.phuc.submatch",version:"1.0.2",name:"Torrentio SubMatch VI",description:"Torrentio P2P, tối thiểu 20 seeders, ưu tiên khớp phụ đề Việt trên SubSource; nếu không có thì dùng ngôn ngữ khác.",resources:["stream"],types:["movie","series"],idPrefixes:["tt"],catalogs:[]};
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"*","Content-Type":"application/json; charset=utf-8"};
const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{...cors,"Cache-Control":"no-store"}});
const api="https://api.subsource.net/api/v1";
const list=(obj,keys=[])=>{if(Array.isArray(obj))return obj;for(const k of [...keys,"data","results","items"]){if(Array.isArray(obj?.[k]))return obj[k];if(obj?.[k]&&typeof obj[k]==="object"){const rows=list(obj[k],keys);if(rows.length)return rows}}return []};
const values=x=>Array.isArray(x)?x.flatMap(values):typeof x==="string"?x.split(/[\r\n;|]+/).map(s=>s.trim()).filter(Boolean):[];
export function canonical(name){return name.normalize("NFKC").trim().replace(/(?:\.(?:srt|ass|ssa|vtt|sub|mkv|mp4|avi|mov|m4v|webm|ts|zip|rar))+$/gi,"").replace(/(?:[. _-](?:vi|vie|vietnamese|viet))$/i,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim()}
function candidates(stream){return [stream.behaviorHints?.filename,stream.filename,...values(stream.title),...values(stream.description)].filter(x=>typeof x==="string").map(canonical).filter(x=>x.length>9)}
const MIN_SEEDERS=20;
export function seederCount(stream){
 for(const n of [stream.seeders,stream.behaviorHints?.seeders]){
  if(typeof n==="number"&&Number.isSafeInteger(n)&&n>=0)return n;
  if(typeof n==="string"&&/^\d+$/.test(n.trim()))return Number(n);
 }
 const text=[stream.title,stream.description].filter(x=>typeof x==="string").join("\n");
 const m=text.match(/👤\s*([\d,]+)(?=\s|$)/u)||text.match(/(?:seeders?|seeds)\s*[:=]\s*([\d,]+)/i);
 return m?Number(m[1].replace(/,/g,"")):null;
}
export function filterStreams(streams,releaseNames){const set=new Set(releaseNames.map(canonical).filter(s=>s.length>9));return streams.filter(s=>seederCount(s)>=MIN_SEEDERS&&candidates(s).some(n=>set.has(n)))}
async function getJson(url,headers={}){const r=await fetch(url,{headers:{Accept:"application/json",...headers},signal:AbortSignal.timeout(14000)});if(!r.ok)throw new Error("upstream_"+r.status);return r.json()}
const query=(path,params)=>api+path+"?"+new URLSearchParams(params);
function seasonOf(row){return Number(row.season??row.seasonNumber??row.season_number??0)}
function seasonRows(rows,season){return season==null?rows.filter(r=>seasonOf(r)===0):rows.filter(r=>seasonOf(r)===season)}
async function findMovies(id,key){
 const [imdb,s]=id.split(":");const season=s?Number(s):null;
 const result=await getJson(query("/movies/search",{searchType:"imdb",imdb}),{"X-API-Key":key});
 return seasonRows(list(result,["movies"]),season).slice(0,3);
}
async function subtitles(id,key,movies,language){
 const [,s,e]=id.split(":");const season=s?Number(s):null;const hdr={"X-API-Key":key};const out=[];
 for(const movie of movies){
  const movieId=movie.movieId??movie.id;if(!movieId)continue;
  for(let page=1;page<=5;page++){
   const params={movieId:String(movieId),limit:"100",page:String(page),sort:"rating"};
   if(language)params.language=language;
   const data=await getJson(query("/subtitles",params),hdr);
   const rows=list(data,["subtitles"]);
   for(const sub of rows){
    if(language==="vietnamese"&&sub.language&&typeof sub.language==="string"&&!/^(vietnamese|vietnam|vi|vie)$/i.test(sub.language))continue;
    for(const release of values(sub.releaseInfo??sub.releaseName??sub.release)){
     if(e){
      const ep=release.match(/S(\d{1,2})E(\d{1,4})(?=\D|$)/i);
      if(!ep||Number(ep[1])!==season||Number(ep[2])!==Number(e))continue;
     }
     out.push(release);
    }
   }
   const pages=Number(data.pagination?.pages??data.data?.pagination?.pages??0);
   if(!rows.length||(pages?page>=pages:rows.length<100))break;
  }
 }
 return out;
}
async function preferredStreams(streams,id,key,movies){
 if(!movies.length||!streams.some(s=>seederCount(s)>=MIN_SEEDERS))return [];
 const vi=filterStreams(streams,await subtitles(id,key,movies,"vietnamese"));
 if(vi.length)return vi;
 // Query all languages where supported. If the API requires a language,
 // or its paginated results contain no matches, try common languages explicitly.
 try{
  const all=filterStreams(streams,await subtitles(id,key,movies,null));
  if(all.length)return all;
 }catch(e){if(!/^upstream_(400|404|422)$/.test(e?.message??""))throw e}
 const groups=[["english","chinese","indonesian"],["spanish","french","arabic","portuguese"],["korean","thai","japanese","russian"]];
 for(const group of groups){
  const results=await Promise.allSettled(group.map(lang=>subtitles(id,key,movies,lang)));
  const releases=results.flatMap(r=>r.status==="fulfilled"?r.value:[]);
  const matches=filterStreams(streams,releases);
  if(matches.length)return matches;
 }
 return [];
}
const cache=new Map();
export default {async fetch(request,env){
 const url=new URL(request.url);const parts=url.pathname.split("/").filter(Boolean);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(request.method!=="GET")return json({error:"method_not_allowed"},405);
 if(!parts.length)return new Response("<!doctype html><html lang='vi'><meta charset='utf-8'><meta name='viewport' content='width=device-width, initial-scale=1'><title>Torrentio SubMatch</title><style>body{font:16px system-ui;background:#101317;color:#f7f7f7;max-width:620px;margin:12vh auto;padding:24px}p{color:#b5bdc9;line-height:1.6}</style><h1>Torrentio SubMatch</h1><p>Addon Nuvio dùng đường dẫn cài đặt riêng để lọc nguồn P2P theo tên bản phụ đề tiếng Việt.</p><p>Mở Nuvio → Cài đặt → Nội dung và khám phá → Addons, dán đường dẫn manifest được cấp.</p></html>",{headers:{"Content-Type":"text/html; charset=utf-8"}});
 if(!env.ADDON_TOKEN||parts[0]!==env.ADDON_TOKEN)return json({error:"not_found"},404);
 if(parts.length===2&&parts[1]==="manifest.json")return json(manifest);
 if(parts.length===2&&parts[1]==="health")return json({ok:!!env.SUBSOURCE_API_KEY});
 if(parts.length!==4||parts[1]!=="stream"||!manifest.types.includes(parts[2]))return json({error:"not_found"},404);
 let id;try{id=decodeURIComponent(parts[3]).replace(/\.json$/,"")}catch{return json({streams:[]})}
 if(!/^tt\d+(?::\d+:\d+)?$/.test(id)||((parts[2]==="movie")!==!id.includes(":")))return json({streams:[]});
 if(!env.SUBSOURCE_API_KEY)return json({streams:[]});
 const k=parts[2]+"/"+id;const saved=cache.get(k);if(saved&&saved.expires>Date.now())return json(saved.body);
 try{
 const [torrent,movies]=await Promise.all([getJson("https://torrentio.strem.fun/stream/"+parts[2]+"/"+id+".json"),findMovies(id,env.SUBSOURCE_API_KEY)]);
 const body={streams:await preferredStreams(torrent.streams??[],id,env.SUBSOURCE_API_KEY,movies)};
 if(cache.size>=256)cache.delete(cache.keys().next().value);cache.set(k,{body,expires:Date.now()+180000});
 return json(body);
 }catch(e){console.error("SubMatch upstream error", e?.message?.startsWith("upstream_")?e.message:"network_or_format");return json({streams:[]})}
 }};
