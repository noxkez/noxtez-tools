import assert from "node:assert/strict";
import test from "node:test";
import {getTool, searchTools, tools} from "../src/lib/catalog";
import {supportsInspectedFile} from "../src/lib/files";

const additions={
  "video-editor":"WebM / MP4 / PNG",
  "video-compress":"WebM / MP4",
  "video-resize":"WebM / MP4",
  "video-mute":"WebM / MP4 without audio",
  "video-extract-audio":"WAV / AIFF",
  "video-metadata":"Video details / JSON",
  "video-contact-sheet":"PNG",
  "video-thumbnails":"ZIP of PNG frames",
};

test("each video tool is a unique browser-local route for video input",()=>{
  const clip=new File([new Uint8Array(512)],"fixture.webm",{type:"video/webm"});
  for(const [id,output] of Object.entries(additions)){
    const tool=getTool(id);
    assert.ok(tool?.studio,id);
    assert.equal(tools.filter(item=>item.id===id).length,1);
    assert.equal(tool.category,"media");
    assert.equal(tool.input,"file");
    assert.equal(tool.environment,"browser");
    assert.deepEqual(tool.formats,["VIDEO"]);
    assert.equal(tool.output,output);
    assert.equal(tool.maxBytes,Number.MAX_SAFE_INTEGER);
    assert.equal(supportsInspectedFile(tool,clip,{format:"VIDEO",label:"WebM"}),true);
    assert.equal(supportsInspectedFile(tool,clip,{format:"AUDIO",label:"Audio"}),false);
  }
  for(const id of ["video-clip","video-frame","subtitle-studio"])assert.ok(getTool(id));
  assert.ok(searchTools("video compressor").some(tool=>tool.id==="video-compress"));
});
