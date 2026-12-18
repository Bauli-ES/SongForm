/* 송폼 콘티 · 악보 그림에서 코드 글자를 찾아 읽는 프로그램 (AI 없이 브라우저 안에서만 동작)
   readChords(rgba, w, h, ocr) -> Promise<{chords:[{t,x,y,h,sure}], key, staves}>
   ocr(bmpBytes) -> Promise<string>  : 한 줄짜리 글자 그림을 읽어 주는 함수 (Tesseract) */
(function(root){
"use strict";
var WL="ABCDEFGMabdgijmnsu#/0123456789+()";
var CH=/^[A-G][#b]?(?:maj|min|dim|aug|sus|add|M|m|[0-9]|[#b](?=[0-9])|\+|\(|\))*(?:\/[A-G][#b]?)?$/;
function valid(t){if(!t||t.length>12||!CH.test(t))return false;var o=(t.match(/\(/g)||[]).length,c=(t.match(/\)/g)||[]).length;return o===c&&!/\(\)|[0-9]{3}/.test(t)}
function fix(t){
  t=String(t||"").replace(/\s+/g,"").replace(/^0(?=\/)/,"D").replace(/^[^A-G]+/,"").replace(/##+/g,"#").replace(/bb+/g,"b");
  if(valid(t))return {t:t,sure:true};
  var c=[t], i, m;
  c.push(t.replace(/\/\/+/g,"/").replace(/\/$/,""));
  c.push(t.replace(/5us|sos|sas|su5|5u5|sU5/g,"sus"));
  c.push(t.replace(/(^|\/)([A-G])[gsiEaFtj]/g,"$1$2#"));
  c.push(t.replace(/(^|\/)([A-G])[gsiEaFtj](?=m|7|$)/,"$1$2#"));
  c.push(t.replace(/\/([A-G])[gsiaj]$/,"/$1#"));
  c.push(t.replace(/mm/g,"m").replace(/m\/7/g,"m7").replace(/im7/g,"m7"));
  c.push(t.replace(/us(\d)/,"sus$1").replace(/ssus/,"sus"));
  c.push(t.replace(/sus[^24]$/,"sus4").replace(/mn/g,"m"));
  c.push(t.replace(/(\/[A-G])[0-9a-z]$/,"$1#"));
  for(i=1;i<c.length;i++)if(valid(c[i]))return {t:c[i],sure:false,guess:i>=3&&i<=5};
  for(i=1;i<=2&&t.length-i>=1;i++){m=t.slice(0,-i);if(valid(m)&&m.length>=1)return {t:m,sure:false}}
  return null;
}
function split(t){   // 붙어 버린 두 코드 (예: AbAb, Fsus4F)
  var parts=t.match(/[A-G][^A-G\/]*(?:\/[A-G][#b]?)?/g), out=[];
  if(!parts||parts.length<2||parts.join("")!==t)return null;
  for(var i=0;i<parts.length;i++){var f=valid(parts[i])?{t:parts[i]}:fix(parts[i]);if(!f)return null;out.push(f.t)}
  return out;
}
var SCALE={}, NOTE=["C","C#","D","Eb","E","F","F#","G","Ab","A","Bb","B"];
(function(){var L="CDEFGAB",N={C:0,D:2,E:4,F:5,G:7,A:9,B:11},st=[0,2,4,5,7,9,11];
  ["C","Db","D","Eb","E","F","F#","G","Ab","A","Bb","B"].forEach(function(k){var r=(N[k[0]]+(k[1]==="#"?1:k[1]==="b"?11:0))%12,li=L.indexOf(k[0]),m={};
    st.forEach(function(d,i){var l=L[(li+i)%7],pc=(r+d)%12,df=(pc-N[l]+12)%12;m[l]=l+(df===1?"#":df===11?"b":"")});SCALE[k]=m})})();
/* 조표에 맞춰 놓친 올림표·내림표를 채운다: 베이스음은 늘, 근음은 읽기가 불확실했을 때만 */
function byKey(tok,key){
  var m=SCALE[key];if(!m)return;
  var r=/^([A-G])([#b]?)(.*?)(?:\/([A-G])([#b]?))?$/.exec(tok.t);if(!r)return;
  var root=r[1]+r[2], bass=r[4]?r[4]+r[5]:"", nr=root, nb=bass;
  var N={C:0,D:2,E:4,F:5,G:7,A:9,B:11}, K=N[key[0]]+(key[1]==="#"?1:key[1]==="b"?-1:0), flat7=((N[r[1]]-K+24)%12)===10;
  if(m[r[1]]!==root&&(!r[2]||tok.guess)&&(!tok.sure||!flat7))nr=m[r[1]];
  if(bass&&m[r[4]]!==bass&&(!r[5]||tok.guess))nb=m[r[4]];
  if(nr!==root||nb!==bass){tok.t=nr+r[3]+(bass?"/"+nb:"");tok.sure=false}
}
function prep(rgba,w,h){
  var g=new Uint8Array(w*h), am=new Uint8Array(w*h), i, n=w*h, r, G, b, x, y;
  for(i=0;i<n;i++){r=rgba[i*4];G=rgba[i*4+1];b=rgba[i*4+2];g[i]=(r*77+G*150+b*29)>>8;
    if(r>205&&G>130&&G<225&&b<125&&r-b>90)am[i]=1}
  // 구간 스티커(주황 네모)는 지운다: 주황 칸이 이어진 덩어리의 네모 전체를 흰색으로
  var seen=new Uint8Array(n), st=[];
  for(i=0;i<n;i++){if(!am[i]||seen[i])continue;var x0=w,x1=0,y0=h,y1=0,c=0;st.push(i);seen[i]=1;
    while(st.length){var p=st.pop();x=p%w;y=(p/w)|0;c++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      if(x>0&&am[p-1]&&!seen[p-1]){seen[p-1]=1;st.push(p-1)}if(x<w-1&&am[p+1]&&!seen[p+1]){seen[p+1]=1;st.push(p+1)}
      if(y>0&&am[p-w]&&!seen[p-w]){seen[p-w]=1;st.push(p-w)}if(y<h-1&&am[p+w]&&!seen[p+w]){seen[p+w]=1;st.push(p+w)}}
    if(c>250){x0=Math.max(0,x0-3);x1=Math.min(w-1,x1+3);y0=Math.max(0,y0-3);y1=Math.min(h-1,y1+3);for(y=y0;y<=y1;y++)for(x=x0;x<=x1;x++)g[y*w+x]=255}}
  return g;
}
function otsu(g){var H=new Int32Array(256),i,n=g.length;for(i=0;i<n;i++)H[g[i]]++;var sum=0;for(i=0;i<256;i++)sum+=i*H[i];var sb=0,wb=0,best=0,th=128;
  for(i=0;i<256;i++){wb+=H[i];if(!wb)continue;var wf=n-wb;if(!wf)break;sb+=i*H[i];var mb=sb/wb,mf=(sum-sb)/wf,v=wb*wf*(mb-mf)*(mb-mf);if(v>best){best=v;th=i}}return th}
function findStaves(bw,line,w,h,g){
  var L=Math.max(30,(w/20)|0), cnt=new Int32Array(h), x, y, run, i;
  for(y=0;y<h;y++){run=0;for(x=0;x<=w;x++){if(x<w&&g[y*w+x]<232)run++;else{if(run>=L){cnt[y]+=run;for(i=x-run;i<x;i++)line[y*w+i]=1}run=0}}}
  var ys=[], g=null;
  for(y=0;y<h;y++){if(cnt[y]>w*.3){if(g&&y-g[g.length-1]<=1)g.push(y);else{g=[y];ys.push(g)}}}
  ys=ys.map(function(a){return (a[0]+a[a.length-1])/2});
  var out=[];i=0;
  while(i+4<ys.length){var d=[],mn=1e9,mx=0;for(var k=0;k<4;k++){var v=ys[i+k+1]-ys[i+k];d.push(v);if(v<mn)mn=v;if(v>mx)mx=v}
    if(mn>=3&&mx<=mn*1.35+1.5&&mx<w/12){var x0=w,x1=0,t=Math.round(ys[i]),b=Math.round(ys[i+4]);
      for(y=t;y<=b;y++)for(x=0;x<w;x++)if(line[y*w+x]){if(x<x0)x0=x;if(x>x1)x1=x}
      out.push({top:ys[i],bot:ys[i+4],sp:(ys[i+4]-ys[i])/4,x0:x0,x1:x1});i+=5}else i++}
  return out;
}
function comps(bw,line,w,y0,y1,x0,x1){
  var bh=y1-y0, lab=new Int32Array(w*bh), out=[], st=[], n=0, x, y, p;
  for(y=0;y<bh;y++)for(x=x0;x<=x1;x++){p=y*w+x;if(lab[p]||!bw[(y+y0)*w+x]||line[(y+y0)*w+x])continue;
    n++;var c={id:n,x0:x,x1:x,y0:y,y1:y,a:0};lab[p]=n;st.push(p);
    while(st.length){var q=st.pop(),qx=q%w,qy=(q/w)|0;c.a++;if(qx<c.x0)c.x0=qx;if(qx>c.x1)c.x1=qx;if(qy<c.y0)c.y0=qy;if(qy>c.y1)c.y1=qy;
      for(var dy=-1;dy<=1;dy++)for(var dx=-1;dx<=1;dx++){var nx=qx+dx,ny=qy+dy;if(nx<x0||nx>x1||ny<0||ny>=bh)continue;var r=ny*w+nx;
        if(!lab[r]&&bw[(ny+y0)*w+nx]&&!line[(ny+y0)*w+nx]){lab[r]=n;st.push(r)}}}
    c.w=c.x1-c.x0+1;c.h=c.y1-c.y0+1;out.push(c)}
  return {lab:lab,list:out};
}
/* 올림표(♯) 모양인지: 세로로 긴 획이 둘, 폭이 좁고, 양옆으로 가로획이 삐져나온다 */
function isSharp(c,lab,w,capH){
  if(c.h<capH*.55||c.w<c.h*.28||c.w>c.h*.8||c.w<3)return false;
  var cols=colRuns(c,lab,w), x;
  var g=0,inS=false,first=-1,last=-1;
  for(x=0;x<cols.length;x++){if(cols[x]>=c.h*.72){if(!inS){g++;inS=true;if(first<0)first=x}last=x}else inS=false}
  if(g!==2)return false;
  return first>=1&&last<=cols.length-2;   // 세로획 바깥으로 가로획이 나와 있어야 한다
}
function colRuns(c,lab,w){var cols=[],x,y,run,best;for(x=c.x0;x<=c.x1;x++){run=0;best=0;for(y=c.y0;y<=c.y1;y++){if(lab[y*w+x]===c.id){run++;if(run>best)best=run}else run=0}cols.push(best)}return cols}
/* 내림표(♭)나 소문자 b 모양: 왼쪽에만 긴 세로획, 위쪽 오른편은 비어 있다 */
function isFlat(c,lab,w,capH){
  if(c.h<capH*.8||c.w<c.h*.25||c.w>c.h*.8||c.w<3)return false;
  var cols=colRuns(c,lab,w), n=cols.length, x, y, i;
  var lead=Math.max(cols[0],cols[1]||0);if(lead<c.h*.78)return false;
  for(i=Math.ceil(n*.45);i<n;i++)if(cols[i]>=c.h*.7)return false;
  var up=0,low=0;
  for(y=c.y0;y<=c.y1;y++)for(x=c.x0+Math.ceil(n*.5);x<=c.x1;x++)if(lab[y*w+x]===c.id){if(y<c.y0+c.h*.38)up++;else low++}
  return up===0&&low>=2;
}
/* 슬래시(/) 모양: 가늘고 비스듬하다 (위는 오른쪽, 아래는 왼쪽) */
function isSlash(c,lab,w,capH){
  if(c.h<capH*.85||c.w<2||c.w>c.h*.75||c.a>c.w*c.h*.42)return false;
  var x,y,tx=0,tn=0,bx=0,bn=0;
  for(y=c.y0;y<=c.y1;y++)for(x=c.x0;x<=c.x1;x++)if(lab[y*w+x]===c.id){if(y<c.y0+c.h*.3){tx+=x;tn++}else if(y>c.y1-c.h*.3){bx+=x;bn++}}
  return tn&&bn&&(tx/tn-bx/bn)>c.w*.45;
}
function bmp(px,w,h){
  var row=(w*3+3)&~3, size=54+row*h, b=new Uint8Array(size), v=new DataView(b.buffer), x, y, o;
  b[0]=66;b[1]=77;v.setUint32(2,size,true);v.setUint32(10,54,true);v.setUint32(14,40,true);v.setInt32(18,w,true);v.setInt32(22,h,true);v.setUint16(26,1,true);v.setUint16(28,24,true);v.setUint32(34,row*h,true);v.setInt32(38,11811,true);v.setInt32(42,11811,true);
  for(y=0;y<h;y++){o=54+(h-1-y)*row;for(x=0;x<w;x++){var g=px[y*w+x];b[o++]=g;b[o++]=g;b[o++]=g}}
  return b;
}
/* 낱말 하나를 깨끗한 흰 바탕에 크게 그린다 (그 낱말의 글자 덩어리만) */
function crop(g,lab,w,y0,ids,bx,capH){
  var S=Math.max(2,Math.min(8,44/capH)), pad=14, sw=bx.x1-bx.x0+1, sh=bx.y1-bx.y0+1, W=Math.round(sw*S)+pad*2, H=Math.round(sh*S)+pad*2, out=new Uint8Array(W*H).fill(255), src=new Float32Array((sw+2)*(sh+2)).fill(255), x, y;
  for(y=0;y<sh;y++)for(x=0;x<sw;x++){var l=lab[(y+bx.y0)*w+x+bx.x0];if(l&&ids[l])src[(y+1)*(sw+2)+x+1]=g[(y+bx.y0+y0)*w+x+bx.x0]}
  for(y=0;y<H-pad*2;y++)for(x=0;x<W-pad*2;x++){var fx=(x+.5)/S-.5+1,fy=(y+.5)/S-.5+1,ix=Math.floor(fx),iy=Math.floor(fy),ax=fx-ix,ay=fy-iy;
    ix=Math.max(0,Math.min(sw,ix));iy=Math.max(0,Math.min(sh,iy));var p=iy*(sw+2)+ix;
    var v=src[p]*(1-ax)*(1-ay)+src[p+1]*ax*(1-ay)+src[p+sw+2]*(1-ax)*ay+src[p+sw+3]*ax*ay;
    v=(v-128)*1.5+128;out[(y+pad)*W+x+pad]=v<0?0:v>255?255:v}
  return bmp(out,W,H);
}
function guessKey(list){
  var N={C:0,D:2,E:4,F:5,G:7,A:9,B:11}, K=["C","Db","D","Eb","E","F","F#","G","Ab","A","Bb","B"], sc=new Float32Array(12), i, k;
  var deg={0:"M",2:"m",4:"m",5:"M",7:"M",9:"m"};
  list.forEach(function(c,idx){var m=/^([A-G])([#b]?)(.*?)(?:\/.*)?$/.exec(c.t);if(!m)return;var r=(N[m[1]]+(m[2]==="#"?1:m[2]==="b"?11:0))%12, minor=/^m(?!aj)/.test(m[3]);
    for(k=0;k<12;k++){var d=(r-k+12)%12;if(deg[d]===(minor?"m":"M"))sc[k]+=1;else if(d in deg)sc[k]+=.35;if(d===0&&!minor&&(idx===0||idx===list.length-1))sc[k]+=1.5}});
  var b=0;for(k=1;k<12;k++)if(sc[k]>sc[b])b=k;return sc[b]>0?K[b]:"";
}
function readChords(rgba,w,h,ocr,onProgress,hintKey){
  var g=prep(rgba,w,h), th=Math.min(210,Math.max(150,otsu(g)+(45))), n=w*h, bw=new Uint8Array(n), line=new Uint8Array(n), i;
  for(i=0;i<n;i++)bw[i]=g[i]<th?1:0;
  var S=findStaves(bw,line,w,h,g), jobs=[], rows=[];
  S.forEach(function(s,si){
    var sp=s.sp, y0=Math.max(0,Math.round(Math.max(si?S[si-1].bot+sp*1.2:0,s.top-sp*7))), y1=Math.round(s.top-sp*.2);if(y1-y0<sp)return;
    var C=comps(bw,line,w,y0,y1,Math.max(0,s.x0-Math.round(sp*2)),Math.min(w-1,s.x1+Math.round(sp*2)));
    var main=C.list.filter(function(c){return c.h>=sp*.6&&c.h<=sp*2.7&&c.w<=sp*3.4&&c.w>=1&&c.y1<y1-y0-1});
    var small=C.list.filter(function(c){return c.h<sp*.6&&c.a>=2&&c.w<=sp*1.6});
    // 글자의 밑선이 같은 것끼리 줄로 묶는다
    main.sort(function(a,b){return a.y1-b.y1});
    var cl=[], cur=null;
    main.forEach(function(c){if(cur&&c.y1-cur.last<=sp*.42){cur.c.push(c);cur.last=c.y1}else{cur={c:[c],last:c.y1};cl.push(cur)}});
    cl.forEach(function(k){k.base=k.c.map(function(c){return c.y1}).sort(function(a,b){return a-b})[k.c.length>>1]});
    cl.sort(function(a,b){return b.base-a.base});   // 오선에 가까운 줄부터
    var row={s:s,y0:y0,cl:[]};
    cl.slice(0,3).forEach(function(k){
      var hs=k.c.map(function(c){return c.h}).sort(function(a,b){return a-b}), capH=Math.max(4,hs[Math.min(hs.length-1,Math.floor(hs.length*.7))]), inK={}, words=[], wd=null, prev=null;
      k.c.forEach(function(c){inK[c.id]=1});
      // 이 줄 높이에 걸친 덩어리는 크기와 상관없이 모두 모은다 (작은 위첨자 7, 올림표, 소문자, 점)
      var Z=C.list.filter(function(c){return c.a>=2&&c.y1<=k.base+capH*(inK[c.id]?.4:.95)&&c.y0>=k.base-capH*2&&c.h<=capH*2.2&&c.w<=capH*3.2&&c.y1>=k.base-capH*1.5}).sort(function(a,b){return a.x0-b.x0});
      Z.forEach(function(c){
        c.kind=c.h>=capH*.5?(isSharp(c,C.lab,w,capH)?"#":isFlat(c,C.lab,w,capH)?"b":isSlash(c,C.lab,w,capH)?"/":""):"";
        var gap=wd?c.x0-wd.x1:1e9, lim=capH*.62;
        if(wd&&(c.kind||(c.w<=capH*.6&&c.h>=capH*.8)||(prev&&(prev.kind==="#"||prev.kind==="b"))))lim=capH*1.25;
        if(wd&&gap<lim){wd.c.push(c);if(c.x1>wd.x1)wd.x1=c.x1;if(c.y0<wd.y0)wd.y0=c.y0;if(c.y1>wd.y1)wd.y1=c.y1}else{wd={c:[c],x0:c.x0,x1:c.x1,y0:c.y0,y1:c.y1};words.push(wd)}
        prev=c;
      });
      words=words.filter(function(wd){return wd.c.length<=12&&wd.c.some(function(c){return inK[c.id]})});
      words.forEach(function(wd){
        wd.capH=capH;wd.base=k.base;
        // 올림표·내림표는 모양으로 찾아 그 자리에서 나눠 읽는다
        var parts=[],cut=wd.c.filter(function(c,ci){return ci&&(c.kind==="#"||c.kind==="b"||(c.kind==="/"&&ci<wd.c.length-1))}),from=0;
        wd.seq=[];
        for(var e=0;e<=cut.length;e++){
          var to=e<cut.length?wd.c.indexOf(cut[e]):wd.c.length, ids={}, any=false, bx={x0:1e9,x1:0,y0:1e9,y1:0};
          for(var q=from;q<to;q++){var c=wd.c[q];ids[c.id]=1;any=true;if(c.x0<bx.x0)bx.x0=c.x0;if(c.x1>bx.x1)bx.x1=c.x1;if(c.y0<bx.y0)bx.y0=c.y0;if(c.y1>bx.y1)bx.y1=c.y1}
          var part={text:""};wd.seq.push(part);
          if(any)jobs.push({part:part,bmp:crop(g,C.lab,w,y0,ids,bx,capH)});
          if(e<cut.length)wd.seq.push({text:cut[e].kind});
          from=to+1;
        }
      });
      row.cl.push({base:k.base,words:words});
    });
    rows.push(row);
  });
  var done=0, total=jobs.length;
  function runAll(){
    var q=jobs.slice(), N=Math.max(1,ocr.lanes||1);
    function lane(){var j=q.shift();if(!j)return Promise.resolve();return ocr(j.bmp).then(function(t){j.part.text=String(t||"").replace(/\s+/g,"")},function(){j.part.text=""}).then(function(){done++;if(onProgress)onProgress(done,total);return lane()})}
    var L=[];for(var k=0;k<N;k++)L.push(lane());return Promise.all(L);
  }
  return runAll().then(function(){
    var out=[];
    rows.forEach(function(row){
      var s=row.s, best=null;
      row.cl.forEach(function(k){
        k.tok=[];
        k.words.forEach(function(wd){
          var raw=wd.seq.map(function(p){return p.text}).join("");
          var f=fix(raw), list=null;
          if(f){list=split(f.t)||[f.t]}else{var sp2=split(raw.replace(/^[^A-G]+/,""));if(sp2)list=sp2}
          if(!list)return;
          var tot=list.join("").length, acc=0;
          list.forEach(function(t){var a=acc/tot,b=(acc+t.length)/tot;acc+=t.length;
            k.tok.push({t:t,x:wd.x0+(wd.x1-wd.x0)*(a+b)/2,y:row.y0+k.base-wd.capH/2,capH:wd.capH,sure:!!(f&&f.sure)&&list.length===1,guess:!!(f&&f.guess),raw:raw})});
        });
        var score=0;k.tok.forEach(function(t){score+=(t.sure?1:.45)*(t.t.length>1?1.5:1)});score*=(1-.22*row.cl.indexOf(k))*Math.min(1,.15+k.tok.length/Math.max(1,k.words.length));
        k.score=score;if(!best||score>best.score+.01)best={k:k,score:score};
      });
      // 가사 줄은 늘 코드 줄보다 위(앞 오선 쪽)에 있으므로, 오선에 가장 가까우면서 코드가 읽힌 줄을 먼저 고른다
      for(var ci=0;ci<row.cl.length;ci++){var kk=row.cl[ci];if(best&&kk!==best.k&&kk.score>=best.score*.35&&(kk.tok.length>=2||kk.tok.some(function(t){return t.sure&&t.t.length>1}))){best={k:kk,score:kk.score};break}if(best&&kk===best.k)break}
      if(!best||!best.k.tok.length)return;
      var keep=best.k.tok.slice();
      row.cl.forEach(function(k){if(k===best.k||Math.abs(k.base-best.k.base)>s.sp*1.3)return;
        k.tok.forEach(function(t){if(t.t.length<2||!t.sure)return;if(keep.some(function(o){return Math.abs(o.x-t.x)<o.capH*1.6}))return;keep.push(t)})});
      keep.sort(function(a,b){return a.x-b.x});
      keep.forEach(function(t){out.push(t)});
    });
    var hs=out.map(function(t){return t.capH}).sort(function(a,b){return a-b}), cap=hs.length?hs[hs.length>>1]:10;
    var key=(hintKey&&SCALE[hintKey])?hintKey:guessKey(out);
    out.forEach(function(t){byKey(t,key)});
    return {staves:S.length,key:key,chords:out.map(function(t){return {t:t.t,x:t.x/w,y:t.y/h,h:cap*1.2/h,sure:t.sure,raw:t.raw}})};
  });
}
var api={readChords:readChords,WL:WL,fix:fix,valid:valid};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ChordAuto=api;
})(typeof self!=="undefined"?self:this);
