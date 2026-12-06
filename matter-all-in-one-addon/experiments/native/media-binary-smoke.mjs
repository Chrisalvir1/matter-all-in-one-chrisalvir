/** Real binary codec and passthrough checks in guarded image; no camera network. */
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,existsSync} from "node:fs";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
assert.equal(process.env.MIAO_SYNTHETIC_CI,"1");assert.ok(!existsSync("/data"));
const root=mkdtempSync("/tmp/miao-native-codecs-");
const ff="/usr/local/bin/ffmpeg";
function run(bin,args){
 const r=spawnSync(bin,args,{encoding:"utf8",timeout:30000,maxBuffer:4*1024*1024});
 assert.equal(r.status,0,bin+" "+r.stderr?.slice(-1800));return r.stdout;
}
try{
 for(const [codec,encoder,tag] of [["h264","libx264","avc1"],["hevc","libx265","hvc1"]]){
   const src=join(root,codec+".mp4"),dst=join(root,codec+"-copy.mp4");
   const extra=codec==="hevc"?["-x265-params","pools=1:frame-threads=1:log-level=error"]:[];
   run(ff,["-hide_banner","-loglevel","error","-f","lavfi","-i","testsrc2=size=160x96:rate=10","-f","lavfi","-i","sine=frequency=440:sample_rate=48000","-t","1","-c:v",encoder,"-threads","1","-pix_fmt","yuv420p",...extra,"-tag:v",tag,"-c:a","aac","-profile:a","aac_low","-ac","1","-ar","48000",src]);
   run(ff,["-hide_banner","-loglevel","error","-i",src,"-map","0:v","-map","0:a","-c","copy","-tag:v",tag,"-movflags","+frag_keyframe+empty_moov+default_base_moof",dst]);
   const streams=JSON.parse(run("ffprobe",["-v","error","-show_streams","-of","json",dst])).streams;
   const v=streams.find(x=>x.codec_type==="video"),a=streams.find(x=>x.codec_type==="audio");
   assert.equal(v.codec_name,codec);assert.equal(v.codec_tag_string,tag);assert.equal(a.codec_name,"aac");assert.equal(a.sample_rate,"48000");assert.equal(a.channels,1);
   run(ff,["-hide_banner","-loglevel","error","-i",dst,"-f","null","-"]);
   console.log("MIAO_MEDIA_"+codec.toUpperCase()+"_COPY_AAC_OK");
 }
 const opus=join(root,"live.ogg");
 run(ff,["-hide_banner","-loglevel","error","-f","lavfi","-i","sine=frequency=440:sample_rate=48000","-t","1","-c:a","libopus","-ac","1","-ar","48000",opus]);
 const audio=JSON.parse(run("ffprobe",["-v","error","-show_streams","-of","json",opus])).streams[0];
 assert.equal(audio.codec_name,"opus");assert.equal(audio.sample_rate,"48000");assert.equal(audio.channels,1);
 console.log("MIAO_MEDIA_OPUS_48K_MONO_OK");
}finally{rmSync(root,{recursive:true,force:true});}
