import {withWebmDuration} from "./video-clip";

export const maxVideoSeconds=120;
export const maxVideoOutputBytes=40_000_000;
export const videoOutputFps=30;
const minVideoBps=100_000,maxVideoBps=6_000_000,audioBps=96_000;
export type VideoSource={width:number;height:number;seconds:number};
export type VideoQuality="compact"|"balanced"|"detail";
export type VideoPlan=VideoSource&{container?:Container;videoBps:number;audioBps:number;estimatedBytes:number;keepAudio:boolean};
type CaptureVideo=HTMLVideoElement&{captureStream?:()=>MediaStream;mozCaptureStream?:()=>MediaStream};
const qualityPerPixel={compact:.7,balanced:1.5,detail:3};
const extent={216:[384,216],360:[640,360],480:[854,480],720:[1280,720],1080:[1920,1080]} as const;
export type VideoResolution=keyof typeof extent|"original";

export function planVideo(source:VideoSource,options:{resolution:VideoResolution;quality:VideoQuality;keepAudio:boolean;targetBytes?:number}):VideoPlan{
  const {width,height,seconds}=source;
  if(!Number.isInteger(width)||!Number.isInteger(height)||Math.min(width,height)<2||Math.max(width,height)>1920||Math.min(width,height)>1080)
    throw new Error("Use a playable video no larger than 1920 × 1080 (landscape) or 1080 × 1920 (portrait).");
  if(!Number.isFinite(seconds)||seconds<.5||seconds>maxVideoSeconds)throw new Error("Use a video between 0.5 seconds and 2 minutes.");
  const [long,short]=options.resolution==="original"?[Math.max(width,height),Math.min(width,height)]:extent[options.resolution];
  const [boundW,boundH]=width>=height?[long,short]:[short,long];
  const scale=Math.min(1,boundW/width,boundH/height);
  const outWidth=Math.max(2,Math.floor(width*scale/2)*2);
  const outHeight=Math.max(2,Math.floor(height*scale/2)*2);
  const sound=options.keepAudio?audioBps:0;
  let videoBps:number;
  if(options.targetBytes!==undefined){
    if(!Number.isFinite(options.targetBytes)||options.targetBytes<100_000||options.targetBytes>30_000_000)
      throw new Error("Enter an estimated target between 0.1 and 30 MB.");
    videoBps=Math.floor(options.targetBytes*.94*8/seconds-sound);
    if(videoBps<minVideoBps)throw new Error("This target is too small for the video’s length. Choose a larger target.");
  }else{
    videoBps=Math.round(outWidth*outHeight*qualityPerPixel[options.quality]);
  }
  videoBps=Math.min(maxVideoBps,Math.max(minVideoBps,videoBps));
  const estimatedBytes=Math.ceil((videoBps+sound)*seconds/8/.94);
  if(estimatedBytes>maxVideoOutputBytes)throw new Error("This setting could exceed 40 MB. Choose a lower quality or resolution.");
  return {width:outWidth,height:outHeight,seconds,videoBps,audioBps:sound,estimatedBytes,keepAudio:options.keepAudio};
}

export type Container = "WebM" | "MP4";
function getRecordingType(audio:boolean,container:Container="WebM"){
  if(typeof MediaRecorder==="undefined")return undefined;
  if(container==="MP4"){
    const extra=audio?",mp4a.40.2":"";
    return ["avc1.42E01E","avc1.4D401F","avc1.640028","avc1"].map(codec=>"video/mp4;codecs="+codec+extra).find(t=>MediaRecorder.isTypeSupported(t));
  }
  // Request a named container and codecs; do not accept a platform default.
  return (audio?["video/webm;codecs=vp8,opus","video/webm;codecs=vp9,opus"]:["video/webm;codecs=vp8","video/webm;codecs=vp9"])
    .find(type=>MediaRecorder.isTypeSupported(type));
}
export function canEncodeVideo(audio:boolean,container:Container="WebM"){
  if(typeof HTMLCanvasElement==="undefined"||typeof HTMLCanvasElement.prototype.captureStream!=="function"||!getRecordingType(audio,container))return false;
  if(!audio)return true;
  const video=HTMLVideoElement.prototype as CaptureVideo;
  return typeof (video.captureStream??video.mozCaptureStream)==="function";
}

function aborted(){return new DOMException("Encoding cancelled.","AbortError");}
function waitForStart(video:HTMLVideoElement,signal:AbortSignal,start=0){
  signal.throwIfAborted();
  if(video.currentTime===start&&video.readyState>=2&&!video.seeking)return Promise.resolve();
  return new Promise<void>((resolve,reject)=>{
    const timer=setTimeout(()=>finish(new Error("This browser could not decode the start of the video.")),7000);
    const events=["loadeddata","seeked","canplay"];
    function ready(){if(video.readyState>=2&&!video.seeking&&Math.abs(video.currentTime-start)<.05)finish();}
    function finish(error?:Error){clearTimeout(timer);events.forEach(event=>video.removeEventListener(event,ready));video.removeEventListener("error",fail);signal.removeEventListener("abort",abort);
      if(error)reject(error);else resolve();}
    function fail(){finish(new Error("This browser could not decode this video."));}
    function abort(){finish(aborted());}
    events.forEach(event=>video.addEventListener(event,ready));video.addEventListener("error",fail);signal.addEventListener("abort",abort,{once:true});
    try{video.currentTime=start;ready();}catch{fail();}
  });
}
function vint(bytes:Uint8Array,from:number){
  if(from>=bytes.length||bytes[from]===0)return;
  let mask=128,width=1;
  while(!(bytes[from]&mask)){width++;mask>>=1;}
  if(from+width>bytes.length)return;
  let id=bytes[from],value=id&(mask-1),unknown=value===mask-1;
  for(let i=from+1;i<from+width;i++){
    id=id*256+bytes[i];value=value*256+bytes[i];unknown&&=bytes[i]===255;
  }
  return {id,value,width,unknown};
}
function element(bytes:Uint8Array,at:number,limit:number){
  const id=vint(bytes,at);
  if(!id||id.width>4)return;
  const size=vint(bytes,at+id.width);
  if(!size||(!size.unknown&&!Number.isSafeInteger(size.value)))return;
  const start=at+id.width+size.width;
  const end=size.unknown?limit:start+size.value;
  if(start>limit||end<start)return;
  return {id:id.id,start,end,unknown:size.unknown};
}
export async function readVideoWebmTracks(blob:Blob){
  const bytes=new Uint8Array(await blob.slice(0,262_144).arrayBuffer());
  const ebml=element(bytes,0,bytes.length);
  const seg=ebml?.id===0x1a45dfa3?element(bytes,ebml.end,bytes.length):undefined;
  if(seg?.id!==0x18538067)throw new Error("The browser returned an invalid WebM file.");
  const limit=Math.min(bytes.length,seg.end);
  for(let at=seg.start;at<limit;){
    const child=element(bytes,at,limit);
    if(!child||child.unknown||child.end>limit)break;
    if(child.id===0x1654ae6b){
      let video=0,audio=0;
      for(let i=child.start;i<child.end;){
        const entry=element(bytes,i,child.end);
        if(!entry||entry.unknown||entry.end>child.end)break;
        if(entry.id===0xae)for(let p=entry.start;p<entry.end;){
          const field=element(bytes,p,entry.end);
          if(!field||field.unknown||field.end>entry.end)break;
          if(field.id===0x83&&field.end===field.start+1){
            if(bytes[field.start]===1)video++;
            if(bytes[field.start]===2)audio++;
            break;
          }
          p=field.end;
        }
        i=entry.end;
      }
      return {video,audio};
    }
    at=child.end;
  }
  throw new Error("The browser’s WebM tracks could not be verified.");
}

// MediaRecorder can return fragmented MP4. Count the declared tracks from the
// movie header before making a new recording available to the user.
export async function readMp4Tracks(blob:Blob){
 const bytes=new Uint8Array(await blob.slice(0,2_000_000).arrayBuffer());
 const view=new DataView(bytes.buffer);
 const tag=(p:number)=>String.fromCharCode(...bytes.subarray(p,p+4));
 if(tag(4)!=="ftyp")throw Error("The recorder did not produce MP4.");
 let audio=0,video=0;
 function read(start:number,end:number,depth:number){
   const path=["moov","trak","mdia","hdlr"];
   for(let i=start;i+8<=end;){
     const size=view.getUint32(i);const type=tag(i+4);
     if(size<8||i+size>end)break;
     if(type===path[depth]){
       if(depth!==3)read(i+8,i+size,depth+1);
       else if(size>=20){
         if(tag(i+16)==="vide")video++;
         if(tag(i+16)==="soun")audio++;
       }
     }
     i+=size;
   }
 }
 read(0,bytes.length,0);
 if(!video)throw Error("The browser did not return a readable MP4 video. Try WebM.");
 return {audio,video};
}
export async function encodeLocalVideo(video:HTMLVideoElement,plan:VideoPlan,signal:AbortSignal,onProgress:(n:number)=>void,edit?:{container?:Container;start:number;end:number;rate:number;paint:(ctx:CanvasRenderingContext2D)=>void}){
  const from=edit?.start??0, to=edit?.end??plan.seconds, rate=edit?.rate??1;
  if(![from,to,rate].every(Number.isFinite)||from<0||rate<.5||rate>2||to>video.duration+.02||to<=from||Math.abs((to-from)/rate-plan.seconds)>.02)throw Error("Check the clip range and speed.");
  const container=edit?.container??plan.container??"WebM";
  const mimeType=getRecordingType(plan.keepAudio,container);
  if(container==="MP4"&&!canEncodeVideo(plan.keepAudio,container))throw Error("MP4 recording is unavailable for this audio setting. Try WebM.");
  if(!mimeType||!canEncodeVideo(plan.keepAudio,container))throw new Error(plan.keepAudio?"This browser cannot reliably keep audio in WebM. Use a supported browser, or explicitly choose No audio.":"This browser cannot record WebM. Try a recent desktop Chrome or Edge.");
  if(document.hidden)throw new Error("Keep this tab visible during encoding.");
  signal.throwIfAborted();
  const previous={muted:video.muted,rate:video.playbackRate,controls:video.controls};
  const canvas=document.createElement("canvas");
  canvas.width=plan.width;canvas.height=plan.height;
  const context=canvas.getContext("2d",{alpha:false});
  if(!context)throw new Error("The browser could not allocate the video canvas.");
  let drawn:MediaStream|undefined,captured:MediaStream|undefined;
  video.pause();video.muted=true;video.playbackRate=rate;video.controls=false;
  try{
    await waitForStart(video,signal,from);
    const paint=()=>edit?edit.paint(context):context.drawImage(video,0,0,plan.width,plan.height);
    paint();
    drawn=canvas.captureStream(videoOutputFps);
    if(plan.keepAudio){
      const source=video as CaptureVideo;
      captured=(source.captureStream??source.mozCaptureStream)!.call(video);
    }
    const audio=captured?.getAudioTracks()??[];
    if(plan.keepAudio&&(audio.length!==1||audio[0].readyState!=="live"))
      throw new Error("One readable audio track could not be verified. Use a supported source/browser, or explicitly choose No audio for a silent output.");
    const visual=drawn.getVideoTracks()[0];
    if(!visual)throw new Error("The browser could not capture the resized video frames.");
    const recorder=new MediaRecorder(new MediaStream([visual,...audio]),{
      mimeType,videoBitsPerSecond:plan.videoBps,...(plan.keepAudio?{audioBitsPerSecond:plan.audioBps}:{})
    });
    const chunks:Blob[]=[];
    let total=0;
    const recorded=await new Promise<Blob>((resolve,reject)=>{
      let finished=false,ended=false,frame=0,painted=0;
      const started=performance.now();
      let lastProgress=started,lastTime=0;
      const timer=setInterval(check,250);
      function clean(){
        finished=true;clearInterval(timer);cancelAnimationFrame(frame);
        signal.removeEventListener("abort",abort);document.removeEventListener("visibilitychange",visibility);
        video.removeEventListener("ended",done);video.removeEventListener("error",decodeFailed);
        recorder.ondataavailable=null;recorder.onerror=null;recorder.onstop=null;
      }
      function fail(error:Error){if(finished)return;clean();video.pause();if(recorder.state!=="inactive")recorder.stop();reject(error);}
      function abort(){fail(aborted());}
      function visibility(){if(document.hidden)fail(new Error("Encoding stopped when the tab was hidden. Keep this tab visible and try again."));}
      function decodeFailed(){fail(new Error("The source stopped decoding before it finished."));}
      function draw(){
        if(finished||ended)return;
        if(edit&&video.currentTime>=to){done();return;}
        if(video.readyState>=2&&video.currentTime!==painted){
          try{paint();painted=video.currentTime;}catch{decodeFailed();return;}
        }
        frame=requestAnimationFrame(draw);
      }
      function check(){
        if(finished)return;
        const now=performance.now(),time=video.currentTime;
        if(time>lastTime+.01){lastTime=time;lastProgress=now;}
        if(now-started>(plan.seconds+18)*1000||(!ended&&now-lastProgress>10_000)){
          fail(new Error("Encoding stalled. Try a shorter video or lower resolution."));return;
        }
        if(!ended)onProgress(Math.max(0,Math.min(.98,(time-from)/(to-from))));
      }
      function done(){
        if(ended||finished)return;
        if(video.currentTime+.12<to){decodeFailed();return;}
        ended=true;video.pause();
        if(recorder.state!=="inactive")recorder.stop();
      }
      recorder.ondataavailable=event=>{
        if(finished||!event.data.size)return;
        total+=event.data.size;
        if(total>maxVideoOutputBytes){fail(new Error("Output exceeded 40 MB. Choose a lower quality or resolution."));return;}
        chunks.push(event.data);
      };
      recorder.onerror=()=>fail(new Error("The browser could not finish encoding this video."));
      recorder.onstop=()=>{
        if(finished)return;
        if(!ended||!chunks.length){fail(new Error("The recording ended before the full video was ready."));return;}
        clean();resolve(new Blob(chunks,{type:container==="MP4"?"video/mp4":"video/webm"}));
      };
      signal.addEventListener("abort",abort,{once:true});document.addEventListener("visibilitychange",visibility);
      video.addEventListener("ended",done,{once:true});video.addEventListener("error",decodeFailed,{once:true});
      try{recorder.start(250);frame=requestAnimationFrame(draw);void video.play().catch(()=>fail(new Error("The browser did not allow playback for encoding.")));}
      catch{fail(new Error("The browser could not start encoding with these settings."));}
    });
    signal.throwIfAborted();
    const blob=container==="MP4"?recorded:await withWebmDuration(recorded,plan.seconds*1000);
    const tracks=await (container==="MP4"?readMp4Tracks(blob):readVideoWebmTracks(blob));
    signal.throwIfAborted();
    if(tracks.video!==1||tracks.audio!==(plan.keepAudio?1:0))throw new Error("The output tracks did not match your selection. Nothing was downloaded.");
    onProgress(1);
    return {blob,width:plan.width,height:plan.height,seconds:plan.seconds,hasAudio:tracks.audio===1};
  }finally{
    captured?.getTracks().forEach(track=>track.stop());drawn?.getTracks().forEach(track=>track.stop());
    video.pause();video.muted=previous.muted;video.playbackRate=previous.rate;video.controls=previous.controls;
    canvas.width=0;canvas.height=0;
  }
}
