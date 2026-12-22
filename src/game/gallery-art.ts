import type Phaser from "phaser";
import { GALLERY, GALLERY_DOOR, GALLERY_FRAMES } from "./gallery";

// Native 1px rectangles, matching the procedural island sprites.
export function drawGallery(scene: Phaser.Scene) {
  const g = scene.add.graphics().setDepth(-8);
  const r = (x: number, y: number, w: number, h: number, c: number, a = 1) =>
    g.fillStyle(c, a).fillRect(GALLERY.x + x, y, w, h);
  // Stone walls, inset warm oak floor and a border of patterned tiles.
  r(0,0,272,208,0x1b192c); r(4,4,264,200,0x59485a);
  r(8,8,256,192,0x372c3d); r(12,12,248,182,0x8b6450);
  r(12,54,248,140,0x936344);
  for(let y=56;y<194;y+=8) for(let x=12;x<260;x+=32) {
    const xx=x+((y/8)%2)*12;
    if(xx>=260)continue;
    r(xx,y,Math.min(20,260-xx),1,0xb78357);
    r(xx,y+7,Math.min(32,260-xx),1,0x67463c);
  }
  for(let y=12;y<52;y+=8) for(let x=12;x<260;x+=16) {
    const xx=x+((y/8)%2)*8; if(xx<260)r(xx,y,Math.min(8,260-xx),1,0xb19173,.45);
  }
  r(8,50,256,4,0x4b3340); r(8,193,256,7,0x3d2b38);
  r(10,55,4,138,0xc58d5f); r(258,55,4,138,0xc58d5f);
  // Runner leads from the open arch to the gallery wall and chess table.
  r(116,145,40,49,0x573449); r(119,145,34,49,0x94505b);
  for(let y=150;y<191;y+=8) { r(121,y,2,3,0xe0b17a); r(149,y,2,3,0xe0b17a); }
  r(86,96,100,54,0x50394b); r(89,99,94,48,0x6b4857);
  r(92,102,88,42,0xb47b68,.48);
  for(let i=0;i<8;i++){r(94+i*11,101,4,2,0xf0c58c);r(94+i*11,145,4,2,0xf0c58c);}
  // Bookcases, their shelves and varied pixel volumes.
  const shelf=(x:number,y:number,w:number,h:number)=>{
    r(x,y,w,h,0x422c32);r(x+2,y+2,w-4,h-4,0x704535);
    for(let yy=y+5;yy<y+h-5;yy+=12){
      r(x+3,yy+8,w-6,2,0xbb8655);
      for(let i=0;i<w-7;i+=4) r(x+3+i,yy+(i%3),3,8-(i%3),[0xa96d78,0x668a81,0xc59b55,0x664c79,0xbaa58a][(i/4+yy)%5]);
    }
    r(x,y,w,2,0xe1ac70);r(x,y+h-3,w,3,0x392832);
  };
  shelf(12,56,17,88); shelf(243,56,17,88);
  shelf(16,17,13,32); shelf(243,17,13,32);
  // Gallery frames: empty linen centers, restrained golden molding.
  for(const f of GALLERY_FRAMES){
    const x=f.x-GALLERY.x-17;
    r(x-2,15,38,35,0x3f2933);r(x,14,34,34,0xd69e58);
    r(x+2,16,30,30,0x7f4e3b);r(x+4,18,26,26,0xdabb8f);
    r(x+6,20,22,22,0xe7d5ab);r(x+9,23,16,16,0xc4ac85,.52);
    r(x+13,29,8,2,0xeadbb7);r(x+16,26,2,8,0xeadbb7);
    r(x+9,49,16,3,0xe4bb72);
  }
  // Wall lanterns, tiny square halos and flames.
  for(const x of [91,181]){
    r(x-13,19,26,28,0xf6bf66,.10);r(x-8,23,16,19,0xffd58b,.12);
    r(x-5,25,10,13,0x4b3435);r(x-3,27,6,9,0xe4a953);
    r(x-1,28,2,5,0xfff2b1);r(x-4,36,8,2,0x352934);r(x-2,22,4,3,0x70503a);
  }
  // Chess table and chairs, no puzzle in this mission.
  r(101,104,70,39,0x392933,.5);r(105,108,62,33,0x4c3032);
  r(107,109,58,26,0xaf754b);r(110,111,52,22,0xce9762);
  r(109,135,5,7,0x583638);r(158,135,5,7,0x583638);
  const bx=120,by=112;
  for(let row=0;row<8;row++)for(let col=0;col<8;col++)r(bx+col*4,by+row*2,4,2,(row+col)%2?0x694a48:0xead3a3);
  for(const x of [121,129,141,149]){r(x,114,2,4,0x382b39);r(x,128,2,4,0xffe6b5);}
  r(82,115,17,18,0x4e3040);r(85,117,11,11,0xa25c62);
  r(173,115,17,18,0x4e3040);r(176,117,11,11,0xa25c62);
  // Open arch and doormat.
  r(120,192,32,10,0xd6a06a);r(124,192,24,12,0x272435); r(129,192,14,4,0xf0ca86);
  for (const f of GALLERY_FRAMES) scene.add.text(f.x, 57, f.title, {fontFamily:"monospace",fontSize:"6px",color:"#fff2cc",backgroundColor:"#563c42",padding:{x:2,y:1}}).setOrigin(.5,0).setResolution(3).setDepth(0);
  scene.add.text(GALLERY.x+136,196,"EXIT",{fontFamily:"monospace",fontSize:"6px",color:"#ffe3aa"}).setOrigin(.5,0).setDepth(200);
}

export function drawLibraryDoor(scene: Phaser.Scene) {
  const g = scene.add.graphics().setDepth(108);
  const x=544,y=64;
  const r=(dx:number,dy:number,w:number,h:number,c:number)=>g.fillStyle(c).fillRect(x+dx,y+dy,w,h);
  // Small crenellated stone castle facade, with two lit windows and an arched door.
  r(1,9,46,39,0x463c59);r(3,12,42,34,0x857785);
  for(const dx of [0,9,19,29,40])r(dx,2,8,13,0x635874);
  for(let dy=17;dy<43;dy+=7)for(let dx=4;dx<43;dx+=9)r(dx,dy,7,1,0xb1a095);
  for(const dx of [7,34]){r(dx,18,7,12,0x3a304c);r(dx+2,20,3,8,0xf2c279);}
  r(16,28,16,20,0x342b43);r(19,25,10,4,0x342b43);
  r(19,30,10,18,0x705042);r(23,31,1,16,0xab815b);r(27,40,2,2,0xf8d18a);
  scene.add.text(GALLERY_DOOR.x,109,"CASTLE LIBRARY",{fontFamily:"monospace",fontSize:"6px",color:"#fff0c1",backgroundColor:"#443452",padding:{x:2,y:1}}).setOrigin(.5,1).setDepth(110);
}
