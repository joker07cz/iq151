import fs from 'node:fs';
import assert from 'node:assert/strict';
import {IQ151} from '../src/iq151.js';
import {installIntelHex} from '../src/intel_hex.js';
import {parseProgram, parseBlockBin} from '../src/iq151_program.js';
// Přímé zavedení programu: HEX (start z EOF), HEXBIN (turbo zavaděč + blokový BIN),
// blokový BIN jako u Ondry a prostý BIN od zadané adresy.
const bytes=p=>new Uint8Array(fs.readFileSync(new URL(p, import.meta.url)));
const monitor=bytes('../roms/Monitor-std.rom');
const screen=iq=>Array.from({length:32},(_,r)=>Array.from(iq.vram.slice(r*32,r*32+32),x=>String.fromCharCode((x&0x7f)<32?32:x&0x7f)).join('')).join('\n');
function run(name,data){
  const iq=new IQ151({grafik:true});iq.loadMonitor(monitor);
  for(let i=0;i<100;i++)iq.advanceWallTime(20);
  const p=parseProgram(name,data);
  installIntelHex(iq,p);iq.cpu.pc=p.entry;
  for(let i=0;i<100;i++)iq.advanceWallTime(20);
  return {p,text:screen(iq)};
}
const hex=run('MESTO_IQ_G.hex',bytes('../bins/MESTO_IQ_G.hex'));
assert.equal(hex.p.entry,0x1200,'HEX: start z EOF záznamu :00120001ED');
assert.equal(hex.p.size,28039);
assert.match(hex.text,/Vyber rezim zobrazeni/,'Město robotů z HEX běží');
const hb=run('MESTO_IQ_G_turbo.hexbin',bytes('../bins/MESTO_IQ_G_turbo.hexbin'));
assert.equal(hb.p.kind,'HEXBIN');assert.equal(hb.p.entry,0x1200,'HEXBIN: start z bloku 02');
assert.deepEqual(hb.p.ranges,[{start:0x100,end:0x277},{start:0x1100,end:0x7e86}]);
assert.match(hb.text,/Vyber rezim zobrazeni/,'Město robotů z HEXBIN běží');
// blokový BIN poskládaný z HEX
const mem=new Map(hex.p.bytes);const lo=0x1100,len=0x6d87;
const blk=new Uint8Array(5+len+3);blk.set([1,lo&255,lo>>8,len&255,len>>8]);
for(let i=0;i<len;i++)blk[5+i]=mem.get(lo+i);blk.set([2,0x00,0x12],5+len);
assert.equal(parseBlockBin(blk).start,0x1200);
const bb=run('mesto.bin',blk);
assert.equal(bb.p.kind,'BIN');assert.match(bb.text,/Vyber rezim zobrazeni/,'Město robotů z blokového BIN běží');
// prostý BIN
const raw=parseProgram('x.bin',new Uint8Array([0x3e,0x5a,0x32,0x00,0x21,0x76]),0x2000);
assert.equal(raw.raw,true);assert.equal(raw.entry,0x2000);assert.equal(raw.bytes[0][0],0x2000);
assert.throws(()=>parseProgram('x.hexbin',new Uint8Array([0x3a,0x30])),/HEX/);
// Vícestupňový HEX (Hlípa): zavaděč 0100 + data za EOF; volání 0300 (titulek,
// přesun dekompresoru na 7E00) se provede při nahrávání, start = call 03C9.
{
  const iq=new IQ151({grafik:true});iq.loadMonitor(monitor);
  for(let i=0;i<100;i++)iq.advanceWallTime(20);
  const p=parseProgram('hlipa4iq32.hex',bytes('../bins/hlipa4iq32.hex'));
  assert.equal(p.stages,2);assert.equal(p.entry,0x3c9);assert.equal(p.explicitEntry,true);
  assert.deepEqual(p.steps.filter(s=>s.call!==undefined).map(s=>s.call),[0x300],'0300 se zavolá, 03C9 je start');
  installIntelHex(iq,p);
  assert.equal(iq.memRead(0x7e00),iq.memRead(0x3d0),'0300 přesunul dekompresor na 7E00');
  iq.cpu.pc=p.entry;const pages=new Set();
  for(let i=0;i<300;i++){iq.advanceWallTime(20);pages.add(iq.cpu.pc>>8);}
  assert.ok(![...pages].some(x=>x<3||x>=0xf0),'hra neskončí v zavaděči ani v monitoru');
  assert.ok(iq.grafik.vram.some(b=>b),'Hlípa kreslí do GRAFIKu');
}
// Katalog požadavků na sestavu pro ?BIN=
{
  const cat=JSON.parse(fs.readFileSync(new URL('../bins/programs.json',import.meta.url)));
  for(const [k,e] of Object.entries(cat)) if(!k.startsWith('_')){
    const f=e.file||`${k}.hex`;assert.ok(fs.existsSync(new URL(`../bins/${f}`,import.meta.url)),`katalog: chybí bins/${f}`);
  }
  assert.deepEqual(cat.hlipa4iq32.needs,{grafik:true,video:32});
}
console.log('PASS: vícestupňový HEX — Hlípa startuje od 03C9, katalog bins/programs.json');
console.log('PASS: HEX / HEXBIN / blokový BIN / prostý BIN — Město robotů startuje od 1200');
