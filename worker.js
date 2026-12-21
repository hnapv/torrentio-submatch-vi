const manifest = {id:"vn.phuc.submatch",version:"1.1.1",name:"Torrentio SubMatch VI",description:"Torrentio P2P, tối thiểu 20 seeders, ưu tiên khớp phụ đề Việt trên SubSource; nếu không có thì dùng ngôn ngữ khác.",resources:["stream"],types:["movie","series"],idPrefixes:["tt"],catalogs:[],behaviorHints:{configurable:true,configurationRequired:false}};
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"*","Content-Type":"application/json; charset=utf-8"};
const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{...cors,"Cache-Control":"no-store"}});
const api="https://api.subsource.net/api/v1";
const list=(obj,keys=[])=>{if(Array.isArray(obj))return obj;for(const k of [...keys,"data","results","items"]){if(Array.isArray(obj?.[k]))return obj[k];if(obj?.[k]&&typeof obj[k]==="object"){const rows=list(obj[k],keys);if(rows.length)return rows}}return []};
const values=x=>Array.isArray(x)?x.flatMap(values):typeof x==="string"?x.split(/[\r\n;|]+/).map(s=>s.trim()).filter(Boolean):[];
export function canonical(name){return name.normalize("NFKC").trim().replace(/(?:\.(?:srt|ass|ssa|vtt|sub|mkv|mp4|avi|mov|m4v|webm|ts|zip|rar))+$/gi,"").replace(/(?:[. _-](?:vi|vie|vietnamese|viet))$/i,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim()}
function candidates(stream){return [stream.behaviorHints?.filename,stream.filename,...values(stream.title),...values(stream.description)].filter(x=>typeof x==="string").map(canonical).filter(x=>x.length>9)}
export const DEFAULT_CONFIG=Object.freeze({seeders:20,maxSizeGb:0,language:"all",preferVi:true,match:100,quality:"all",sort:"original"});
const choices=(value,allowed,def)=>allowed.includes(value)?value:def;
const int=(v,min,max,def)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=min&&v<=max?v:def;
export function normalizeConfig(c={}){c=c&&typeof c==="object"?c:{};return {
 seeders:int(c.seeders,0,100000,20),maxSizeGb:typeof c.maxSizeGb==="number"&&Number.isFinite(c.maxSizeGb)&&c.maxSizeGb>=0&&c.maxSizeGb<=100000?c.maxSizeGb:0,language:choices(c.language,["all","vi","en"],"all"),preferVi:typeof c.preferVi==="boolean"?c.preferVi:true,
 match:int(c.match,70,100,100),quality:choices(c.quality,["all","4k","1080p","720p","sd"],"all"),sort:choices(c.sort,["original","seeders","sizeAsc","sizeDesc","match"],"original")
}}
function readConfig(value){if(!value||value.length>320||!/^[A-Za-z0-9_-]+$/.test(value))return null;try{return normalizeConfig(JSON.parse(atob(value.replace(/-/g,"+").replace(/_/g,"/"))))}catch{return null}}
function qualityOf(stream){const text=[stream.name,stream.title,stream.description,stream.behaviorHints?.filename,stream.filename].filter(Boolean).join(" ");return /(?:2160p|4k|uhd)/i.test(text)?"4k":/1080[pi]/i.test(text)?"1080p":/720p/i.test(text)?"720p":/(?:480p|576p|360p|540p|\bsd\b)/i.test(text)?"sd":"unknown"}
function sizeOf(s){const m=[s.title,s.description].filter(Boolean).join(" ").match(/(?:💾\s*)?(\d+(?:[.,]\d+)?)\s*(TiB|TB|GiB|GB|MiB|MB|KiB|KB)\b/i);return m?Number(m[1].replace(",","."))*({TB:1e12,TIB:2**40,GB:1e9,GIB:2**30,MB:1e6,MIB:2**20,KB:1e3,KIB:2**10}[m[2].toUpperCase()]):null}
function eligible(s,c){const n=seederCount(s);if(n===null||n<c.seeders||(c.quality!=="all"&&qualityOf(s)!==c.quality))return false;
 if(c.maxSizeGb>0){const size=sizeOf(s);return size!==null&&size<=c.maxSizeGb*1e9}
 return true
}
function tokenSet(s){return new Set(s.split(" "))}
function matchEngine(releaseNames,threshold){
 const names=new Set(releaseNames.map(canonical).filter(s=>s.length>9));
 if(threshold===100)return n=>names.has(n)?100:0;
 const sizes=[],index=new Map();
 for(const n of names){const words=tokenSet(n),id=sizes.length;sizes.push(words.size);for(const w of words){if(!index.has(w))index.set(w,[]);index.get(w).push(id)}}
 return n=>{if(names.has(n))return 100;const words=tokenSet(n),hits=new Map();let best=0;for(const w of words){for(const id of index.get(w)??[])hits.set(id,(hits.get(id)??0)+1)}for(const [id,count] of hits){const score=Math.min(99,Math.floor(200*count/(words.size+sizes[id])));if(score>best)best=score}return best>=threshold?best:0}
}

export function seederCount(stream){
 for(const n of [stream.seeders,stream.behaviorHints?.seeders]){
  if(typeof n==="number"&&Number.isSafeInteger(n)&&n>=0)return n;
  if(typeof n==="string"&&/^\d+$/.test(n.trim()))return Number(n);
 }
 const text=[stream.title,stream.description].filter(x=>typeof x==="string").join("\n");
 const m=text.match(/👤\s*([\d,]+)(?=\s|$)/u)||text.match(/(?:seeders?|seeds)\s*[:=]\s*([\d,]+)/i);
 return m?Number(m[1].replace(/,/g,"")):null;
}
export function filterStreams(streams,releaseNames,config=DEFAULT_CONFIG){
 const score=matchEngine(releaseNames,config.match);
 const rows=streams.filter(s=>eligible(s,config)).map(s=>({s,score:Math.max(0,...candidates(s).map(score))})).filter(r=>r.score>=config.match);
 if(config.sort==="seeders")rows.sort((a,b)=>seederCount(b.s)-seederCount(a.s));
 if(config.sort==="match")rows.sort((a,b)=>b.score-a.score||seederCount(b.s)-seederCount(a.s));
 if(config.sort==="sizeAsc"||config.sort==="sizeDesc")rows.sort((a,b)=>{const x=sizeOf(a.s),y=sizeOf(b.s);return x===null?(y===null?0:1):y===null?-1:config.sort==="sizeAsc"?x-y:y-x});
 return rows.map(r=>r.s)
}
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
    if(language==="english"&&sub.language&&typeof sub.language==="string"&&!/^(english|en|eng)$/i.test(sub.language))continue;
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
async function preferredStreams(streams,id,key,movies,config){
 streams=streams.filter(s=>eligible(s,config));
 if(!movies.length||!streams.length)return [];
 if(config.language==="vi"||config.language==="en")return filterStreams(streams,await subtitles(id,key,movies,config.language==="vi"?"vietnamese":"english"),config);
 if(config.preferVi){const vi=filterStreams(streams,await subtitles(id,key,movies,"vietnamese"),config);if(vi.length)return vi;}
 // Query all languages where supported. If the API requires a language,
 // or its paginated results contain no matches, try common languages explicitly.
 try{
  const all=filterStreams(streams,await subtitles(id,key,movies,null),config);
  if(all.length)return all;
 }catch(e){if(!/^upstream_(400|404|422)$/.test(e?.message??""))throw e}
 const groups=[["english","chinese","indonesian"],["spanish","french","arabic","portuguese"],["korean","thai","japanese","russian"]];
 for(const group of groups){
  const results=await Promise.allSettled(group.map(lang=>subtitles(id,key,movies,lang)));
  const releases=results.flatMap(r=>r.status==="fulfilled"?r.value:[]);
  const matches=filterStreams(streams,releases,config);
  if(matches.length)return matches;
 }
 return [];
}
const cache=new Map();
function configurePage(config){
 const data=JSON.stringify(config);
 return new Response(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>Cấu hình Torrentio SubMatch VI</title>
 <style>
 :root{color-scheme:dark;--bg:#0e141b;--card:#18212b;--border:#34434f;--text:#eef3f9;--muted:#a9b7c7;--accent:#6fe0b8}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:16px/1.5 system-ui,sans-serif;padding:28px 16px}main{max-width:620px;margin:auto}h1{font-size:27px;letter-spacing:-.7px;margin:0}p{color:var(--muted);margin:5px 0 18px}form,.result{background:var(--card);border:1px solid var(--border);border-radius:18px;padding:20px;margin-top:16px}label{display:block;font-weight:650;margin-bottom:6px}.field{margin:0 0 18px}input:not([type=checkbox]):not([type=range]),select{width:100%;background:var(--bg);border:1px solid var(--border);border-radius:9px;padding:12px;color:var(--text);font:inherit}input[type=range]{width:100%;accent-color:var(--accent)}input[type=checkbox]{accent-color:var(--accent);width:18px;height:18px}.check{display:flex;align-items:center;gap:8px;font-weight:500}.help{display:block;color:var(--muted);font-size:13px;margin-top:4px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}button{font:inherit;font-weight:700;padding:13px;border:0;border-radius:10px;background:var(--accent);color:#10241d;cursor:pointer;width:100%}button.secondary{background:transparent;color:var(--text);border:1px solid var(--border);margin-top:10px}output{float:right;color:var(--accent)}.result input{font-size:13px!important;margin:10px 0}.result[hidden]{display:none}.error{color:#ffc1b3}@media(max-width:420px){.grid{grid-template-columns:1fr;gap:0}}
 </style></head><body><main><h1>Torrentio SubMatch VI</h1><p>v1.1.1 · Cấu hình nguồn phát cho Nuvio</p>
 <form id="form">
 <div class="field"><label for="seeders">Seeders tối thiểu</label><input id="seeders" type="number" min="0" max="100000" step="1" required><small class="help">Nguồn không rõ số seeders sẽ bị loại.</small></div>
 <div class="field"><label for="maxSizeGb">Dung lượng tối đa (GB)</label><input id="maxSizeGb" type="number" min="0" max="100000" step="0.1" required><small class="help">Nhập 0 để không giới hạn. Khi đặt giới hạn, nguồn không rõ dung lượng sẽ bị loại.</small></div>
 <div class="field"><label for="language">Ngôn ngữ phụ đề</label><select id="language"><option value="all">Tất cả ngôn ngữ</option><option value="vi">Chỉ tiếng Việt</option><option value="en">Chỉ tiếng Anh</option></select></div>
 <div class="field"><label class="check"><input id="preferVi" type="checkbox"> Ưu tiên tiếng Việt trước</label><small class="help">Chỉ áp dụng khi chọn tất cả ngôn ngữ.</small></div>
 <div class="field"><label for="match">Độ khớp tên release <output id="matchValue"></output></label><input id="match" type="range" min="70" max="100" step="1"><small class="help">100% khớp tên đã chuẩn hóa. Mức thấp hơn so khớp các từ trong tên, có thể lệch timing.</small></div>
 <div class="grid"><div class="field"><label for="quality">Chất lượng</label><select id="quality"><option value="all">Tất cả</option><option value="4k">4K / 2160p</option><option value="1080p">1080p</option><option value="720p">720p</option><option value="sd">SD</option></select></div>
 <div class="field"><label for="sort">Sắp xếp</label><select id="sort"><option value="original">Mặc định Torrentio</option><option value="seeders">Seeders giảm dần</option><option value="sizeAsc">Dung lượng tăng dần</option><option value="sizeDesc">Dung lượng giảm dần</option><option value="match">Độ khớp giảm dần</option></select></div></div>
 <button type="submit">Tạo link cài đặt</button><button class="secondary" type="button" id="reset">Khôi phục mặc định</button>
 </form><section class="result" id="result" hidden><label for="link">Link cài đặt riêng</label><input id="link" readonly aria-label="Link cài đặt"><button id="copy" type="button">Sao chép link</button><p id="message" role="status" class="help">Dán link vào Nuvio. Nếu đang dùng addon cũ, thay link cài đặt bằng link mới. Không chia sẻ link chứa token.</p></section></main>
 <script>const $=id=>document.getElementById(id);const defaults=${JSON.stringify(DEFAULT_CONFIG)};const initial=${data};
 function refresh(){ $('matchValue').textContent=$('match').value+'%'; $('preferVi').disabled=$('language').value!=='all';}
 function fill(c){for(const k of Object.keys(defaults)){if(k==='preferVi')$(k).checked=c[k];else $(k).value=c[k]}refresh()}
 fill(initial);$('match').addEventListener('input',refresh);$('language').addEventListener('change',refresh);
 $('reset').onclick=()=>{fill(defaults);$('result').hidden=true};
 $('form').onsubmit=e=>{e.preventDefault();const c={seeders:Number($('seeders').value),maxSizeGb:Number($('maxSizeGb').value),language:$('language').value,preferVi:$('preferVi').checked,match:Number($('match').value),quality:$('quality').value,sort:$('sort').value};const enc=btoa(JSON.stringify(c)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');const token=location.pathname.split('/').filter(Boolean)[0];$('link').value=location.origin+'/'+token+'/cfg/'+enc+'/manifest.json';$('result').hidden=false;$('message').textContent='Dán link vào Nuvio. Không chia sẻ link chứa token.'};
 $('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('link').value);$('message').textContent='Đã sao chép link. Dán vào Nuvio.'}catch{$('link').select();$('message').textContent='Hãy sao chép link đã chọn.'}};
 </script></body></html>`,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
}

export default {async fetch(request,env){
 const url=new URL(request.url);let parts=url.pathname.split("/").filter(Boolean);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(request.method!=="GET")return json({error:"method_not_allowed"},405);
 if(!parts.length)return new Response("<!doctype html><html lang='vi'><meta charset='utf-8'><meta name='viewport' content='width=device-width, initial-scale=1'><title>Torrentio SubMatch</title><style>body{font:16px system-ui;background:#101317;color:#f7f7f7;max-width:620px;margin:12vh auto;padding:24px}p{color:#b5bdc9;line-height:1.6}</style><h1>Torrentio SubMatch</h1><p>Addon Nuvio dùng đường dẫn cài đặt riêng để lọc nguồn P2P theo tên bản phụ đề tiếng Việt.</p><p>Mở Nuvio → Cài đặt → Nội dung và khám phá → Addons, dán đường dẫn manifest được cấp.</p></html>",{headers:{"Content-Type":"text/html; charset=utf-8"}});
 if(!env.ADDON_TOKEN||parts[0]!==env.ADDON_TOKEN)return json({error:"not_found"},404);
 let config=DEFAULT_CONFIG;
 if(parts[1]==="cfg"){config=readConfig(parts[2]);if(!config)return json({error:"invalid_config"},400);parts=[parts[0],...parts.slice(3)]}
 if(parts.length===1||(parts.length===2&&parts[1]==="configure"))return configurePage(config);
 if(parts.length===2&&parts[1]==="manifest.json")return json({...manifest,description:`Torrentio P2P · ≥ ${config.seeders} seeders · ${config.language==="vi"?"Phụ đề Việt":config.language==="en"?"Phụ đề Anh":config.preferVi?"Ưu tiên Việt":"Mọi ngôn ngữ"} · Khớp tên ≥ ${config.match}%${config.maxSizeGb>0?` · ≤ ${config.maxSizeGb} GB`:""}`});
 if(parts.length===2&&parts[1]==="health")return json({ok:!!env.SUBSOURCE_API_KEY});
 if(parts.length!==4||parts[1]!=="stream"||!manifest.types.includes(parts[2]))return json({error:"not_found"},404);
 let id;try{id=decodeURIComponent(parts[3]).replace(/\.json$/,"")}catch{return json({streams:[]})}
 if(!/^tt\d+(?::\d+:\d+)?$/.test(id)||((parts[2]==="movie")!==!id.includes(":")))return json({streams:[]});
 if(!env.SUBSOURCE_API_KEY)return json({streams:[]});
 const k=JSON.stringify(config)+"/"+parts[2]+"/"+id;const saved=cache.get(k);if(saved&&saved.expires>Date.now())return json(saved.body);
 try{
 const [torrent,movies]=await Promise.all([getJson("https://torrentio.strem.fun/stream/"+parts[2]+"/"+id+".json"),findMovies(id,env.SUBSOURCE_API_KEY)]);
 const body={streams:await preferredStreams(torrent.streams??[],id,env.SUBSOURCE_API_KEY,movies,config)};
 if(cache.size>=256)cache.delete(cache.keys().next().value);cache.set(k,{body,expires:Date.now()+180000});
 return json(body);
 }catch(e){console.error("SubMatch upstream error", e?.message?.startsWith("upstream_")?e.message:"network_or_format");return json({streams:[]})}
 }};
