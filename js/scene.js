/* The view through the windshield. Raw WebGL2: a sky with the Earth in it, fields coloured by temperature,
   the road (drawn from the climate model's percentiles), and a roadside that shows how the world is powered. */
import { GLSL as HEAT, css } from './ramp.js';
import { SHAPES } from './shapes.js';

export const T0 = 1.4, SX = 10.8, FIRST_YEAR = 2024, NOW = 2026, LAST_YEAR = 2100, N = 77, D0 = 24;
const X = t => (t - T0) * SX, Z = y => NOW - y;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const SUN = (() => { const v = [-0.62, 0.52, 0.42], l = Math.hypot(...v); return v.map(x => x / l); })();
const vec = a => `vec3(${a.map(v => v.toFixed(4))})`;

const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform vec4 uP; uniform vec2 uC; uniform vec3 uCam; uniform float uTime, uHot;
const float A=-1.00133422, B=-2.00133422;
vec4 proj(vec3 p){vec3 q=p-uCam;return vec4(q.x*uP.x+uC.x*q.z,q.y*uP.y+uC.y*q.z,A*q.z+B,-q.z);}
float hash(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*p.y*17.);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec3 hazeCol(){return mix(vec3(.90,.89,.80),vec3(.93,.74,.50),uHot);}
float fogAt(float d){return 1.-exp(-pow(d/250.,2.2));}
float hills(vec2 p){float d=max(-24.-p.x,p.x-46.);float s=smoothstep(0.,70.,d);
 float n=.55+.25*sin(p.x*.051+p.y*.037)+.2*sin(p.x*.023-p.y*.061+1.7)+.12*sin(p.y*.13+p.x*.09);
 float b=smoothstep(-92.,-230.,p.y);return s*22.*n+b*(1.-s)*9.*(.4+.6*sin(p.x*.031+2.)*sin(p.x*.0123+p.y*.01));}
${HEAT}`;

const SKY_V = `${COMMON} in vec2 aPos;out vec2 v;void main(){v=aPos;gl_Position=vec4(aPos,0.,1.);}`;
const SKY_F = `${COMMON} in vec2 v;out vec4 o;uniform vec2 uRes;uniform vec4 uEarth;uniform vec2 uSpin;uniform float uHorizon,uSpace,uWarm,uEarthOn;uniform sampler2D uPat,uLand;
void main(){vec2 px=vec2(v.x*.5+.5,.5-v.y*.5)*uRes;float h=clamp((uHorizon-px.y)/max(uHorizon,1.),0.,1.);
 vec3 top=mix(vec3(.17,.47,.68),vec3(.52,.50,.46),uHot*.8),c=mix(hazeCol(),mix(vec3(.55,.76,.82),vec3(.86,.70,.52),uHot),smoothstep(0.,.35,h));c=mix(c,top,smoothstep(.2,1.,h));
 vec2 cp=vec2(px.x/uRes.y*2.2+uTime*.004,pow(1.-h,1.6)*7.);float cl=noise(cp*vec2(1.2,1.6))*.55+noise(cp*vec2(3.,3.6))*.3+noise(cp*vec2(7.,8.))*.15;
 c=mix(c,mix(vec3(1.,.99,.96),vec3(.97,.86,.70),uHot),smoothstep(.56,.80,cl)*.75*smoothstep(.02,.2,h)*(1.-.5*uHot));
 float sun=length((px-vec2(uRes.x*.06,uHorizon*.45))/uRes.y);c+=vec3(1.,.85,.6)*.35*exp(-sun*sun*14.);
 vec3 sp=mix(vec3(.035,.06,.10),vec3(.015,.025,.05),h);vec2 g=floor(px/3.);float st=step(.9975,hash(g+3.))*(.4+.6*hash(g+9.));c=mix(c,sp+st*.8,uSpace);
 vec2 d=(px-uEarth.xy)/uEarth.z;float r=length(d),aa=1.3/uEarth.z;
 float halo=exp(-max(r-1.,0.)*mix(9.,16.,uSpace))*step(1.-aa,r);c=mix(c,mix(vec3(1.,.98,.92),vec3(.45,.72,.95),uSpace),halo*.38*uEarthOn);
 if(r<1.+aa){vec3 n=vec3(d.x,-d.y,sqrt(max(0.,1.-r*r)));float ct=cos(uSpin.y),stt=sin(uSpin.y);vec3 m=vec3(n.x,n.y*ct+n.z*stt,n.z*ct-n.y*stt);
  float lat=asin(clamp(m.y,-1.,1.)),lon=atan(m.x,m.z)+uSpin.x;vec2 uv=vec2(lon/6.2831853+.5,.5-lat/3.14159265);
  float gx=dFdx(uv.x),gy=dFdy(uv.x);vec2 fx=vec2(gx-floor(gx+.5),dFdx(uv.y)),fy=vec2(gy-floor(gy+.5),dFdy(uv.y));
  float land=textureGrad(uLand,uv,fx,fy).r;float loc=textureLod(uPat,vec2(uv.x+.5,1.-uv.y),0.).r*3.984375*uWarm;
  vec3 hc=heat(loc),sea=mix(hc,vec3(.09,.22,.33),.50),col=mix(sea,hc*1.06+.02,smoothstep(.35,.65,land));
  float coast=1.-smoothstep(.0,.22,abs(land-.5));col=mix(col,vec3(1.),coast*.34);
  float li=clamp(dot(n,normalize(vec3(-.55,.5,.75))),0.,1.);col*=.42+.72*li;col+=pow(1.-n.z,3.)*vec3(.35,.5,.6)*.5*li;
  c=mix(c,mix(col,c,(1.-uSpace)*.10),clamp((1.-r)/aa,0.,1.)*uEarthOn);}
 o=vec4(c,1.);}`;

const GROUND_V = `${COMMON} in vec2 aPos;out vec3 w;uniform float uWide;void main(){float d=3.*pow(330.,aPos.y);vec3 p=vec3(uCam.x+(aPos.x*uWide)*(d+8.),0.,uCam.z-d);p.y=hills(p.xz);w=p;gl_Position=proj(p);}`;
const GROUND_F = `${COMMON} in vec3 w;out vec4 o;uniform sampler2D uBand;uniform float uGhost,uStart;
vec4 band(int r,float i){int a=clamp(int(floor(i)),0,${N - 1}),b=min(a+1,${N - 1});return mix(texelFetch(uBand,ivec2(a,r),0),texelFetch(uBand,ivec2(b,r),0),clamp(i-float(a),0.,1.));}
float line(float d,float hw,float f){return clamp((hw-abs(d))/f+.5,0.,1.)*min(1.,2.*hw/f+.25);}
void main(){float T=w.x/${SX.toFixed(1)}+${T0.toFixed(1)},yr=${NOW.toFixed(1)}-w.z,dist=length(w-uCam),fx=fwidth(w.x)+1e-5,fz=fwidth(w.z)+1e-5,flat_=1.-smoothstep(.2,1.5,w.y);
 float q=T*2.,cell=floor(q),dec=floor(yr/10.);vec2 id=vec2(cell,dec);float r1=hash(id+7.3),r2=hash(id.yx+2.1);
 float tq=clamp(cell/2.+.25,-1.,5.2);vec3 c=heat(mix(tq,clamp(T,-1.,5.2),.35));
 c=mix(c,c*vec3(.80,.88,.72),step(.5,r1)*.55);c*=.90+.2*r2;
 float dry=smoothstep(1.7,2.6,T),far=clamp(1.-fx*3.,0.,1.);
 float ang=r1>.5?w.x:w.x*.96+w.z*.28;float fur=sin(ang*(7.+4.*r2));c*=1.+.085*fur*far*(1.-dry);
 float rip=sin(w.x*3.+noise(w.xz*.35)*9.+w.z*.8);c*=1.+.05*rip*far*dry;
 c*=.90+.2*noise(w.xz*.55)*mix(.6,1.,far)+.10*(noise(w.xz*2.7)-.5)*far;
 if(T>2.9&&dist<130.){vec2 g=w.xz*.55,i=floor(g),f=fract(g);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o2=vec2(x,y),h2=vec2(hash(i+o2),hash(i+o2+31.7))*.8+.1;float dd=length(o2+h2-f);if(dd<a){b=a;a=dd;}else if(dd<b)b=dd;}
  c*=1.-.42*(1.-smoothstep(.0,.09+fx*.5,b-a))*smoothstep(2.9,3.6,T)*clamp(1.2-fx*2.,0.,1.);}
 float hx=(fract(q+.5)-.5)/2.*${SX.toFixed(1)},hz=(fract(yr/10.+.5)-.5)*10.;
 vec3 hedge=mix(vec3(.20,.36,.22),vec3(.45,.26,.17),dry);float he=max(line(hx,.13,fx),line(hz,.13,fz))*flat_;c=mix(c,hedge,he*.62);
 float lim=max(line(w.x-X_15,.10,fx),line(w.x-X_20,.10,fx))*step(fract(yr*.5),.55)*step(yr,${LAST_YEAR}.);c=mix(c,vec3(.80,.07,.14),lim*.9);
 float i=yr-${FIRST_YEAR}.;vec4 p=band(0,i);vec4 p2=band(1,i);float mid=(p.z-${T0.toFixed(1)})*${SX.toFixed(1)};
 float L=min((p.y-${T0.toFixed(1)})*${SX.toFixed(1)},mid-1.15),R=max((p.w-${T0.toFixed(1)})*${SX.toFixed(1)},mid+1.15),SL=min((p.x-${T0.toFixed(1)})*${SX.toFixed(1)},L-.7),SR=max((p2.x-${T0.toFixed(1)})*${SX.toFixed(1)},R+.7);
 float on=clamp((${LAST_YEAR}.-yr)/fz+.5,0.,1.);
 float sh=clamp(min(w.x-SL,SR-w.x)/fx+.5,0.,1.)*on;vec3 grav=vec3(.70,.67,.60)*(.88+.24*noise(w.xz*5.)*far);c=mix(c,grav,sh*.80);
 float rd=clamp(min(w.x-L,R-w.x)/fx+.5,0.,1.)*on;vec3 asp=vec3(.215,.228,.24)*(.86+.28*mix(.5,noise(w.xz*vec2(9.,3.)),far))*(1.-.10*exp(-pow(abs(abs(w.x-mid)-.45)*3.,2.)));c=mix(c,asp,rd);
 float ed=max(line(w.x-L-.14,.065,fx),line(R-.14-w.x,.065,fx))*rd;c=mix(c,vec3(.95),ed*.92);
 float dash=mix(step(fract(yr),.55),.55,clamp(fz*1.6-.3,0.,1.));float cl=line(w.x-mid,.085,fx)*dash*on;c=mix(c,vec3(1.,.80,.12),cl);
 float gx=(p2.y-${T0.toFixed(1)})*${SX.toFixed(1)};float gh=line(w.x-gx,.11,fx)*step(.42,fract(yr*.5+.2))*on*step(${NOW}.,yr);c=mix(c,vec3(1.),gh*uGhost);
 float fin=clamp((2.6-abs(yr-${LAST_YEAR}.-1.))/fz+.5,0.,1.)*clamp(min(w.x-SL,SR-w.x)/fx+.5,0.,1.);vec2 ck=floor(vec2((w.x-mid)/1.3,(yr-${LAST_YEAR}.-1.)/1.733));c=mix(c,vec3(mod(ck.x+ck.y,2.)>.5?.97:.08),fin);
 vec3 n=normalize(cross(dFdx(w),dFdy(w)));if(n.y<0.)n=-n;float li=clamp(dot(n,${vec(SUN)}),0.,1.);c*=mix(.62+.75*li,1.06,flat_);
 if(w.y>1.){float tr=noise(w.xz*.55)*.6+noise(w.xz*1.7)*.4;c=mix(c,c*vec3(.55,.66,.55),smoothstep(.5,.62,tr)*(1.-dry)*.8);}
 c*=mix(vec3(1.),vec3(1.06,.97,.88),uHot);o=vec4(mix(c,hazeCol(),fogAt(dist)),1.);}`.replace('X_15', X(1.5).toFixed(3)).replace('X_20', X(2).toFixed(3));

const PROP_V = `${COMMON} in vec3 aPos,aNor,aCol;in float aSpin;in vec4 iPos;in vec4 iTint;out vec3 col;out float fd;uniform float uShadow;uniform float uHub;
void main(){vec3 p=aPos,n=aNor;if(aSpin>.5){float a=uTime*1.5+iTint.w*6.28,c=cos(a),s=sin(a);p.y-=uHub;p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c);p.y+=uHub;}
 float a=iPos.w,c=cos(a),s=sin(a);p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c);n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c);p*=iPos.z;p.xz+=iPos.xy;
 if(uShadow>.5){p.xz-=${vec(SUN)}.xz/${SUN[1].toFixed(4)}*p.y*.8;p.y=.03;}
 float li=clamp(dot(n,${vec(SUN)}),0.,1.);col=aCol*iTint.rgb*(vec3(.55,.60,.66)+vec3(.62,.56,.46)*li+vec3(.08)*n.y);fd=length(p-uCam);gl_Position=proj(p);}`;
const PROP_F = `${COMMON} in vec3 col;in float fd;out vec4 o;uniform float uShadow;void main(){if(uShadow>.5)o=vec4(.05,.08,.12,.30*(1.-fogAt(fd)));else o=vec4(mix(col*mix(vec3(1.),vec3(1.05,.96,.86),uHot),hazeCol(),fogAt(fd)),1.);}`;

const PUFF_V = `${COMMON} in vec2 aPos;in vec4 iPos;in vec4 iTint;out vec2 v;out vec4 k;void main(){float t=fract(uTime*.11+iTint.w);v=aPos;float s=iPos.w*(.28+1.5*t);vec3 p=vec3(iPos.x+t*2.6*iPos.w+sin(iTint.w*40.)*.15,iPos.z+t*3.4*iPos.w,iPos.y-t*1.2);p.xy+=aPos*s;
 k=vec4(mix(iTint.rgb,hazeCol(),fogAt(length(p-uCam))*.9),(1.-t)*smoothstep(0.,.08,t)*.75);gl_Position=proj(p);}`;
const PUFF_F = `${COMMON} in vec2 v;in vec4 k;out vec4 o;void main(){float r=length(v),a=k.a*smoothstep(1.,.25,r+.25*(noise(v*3.+k.a*9.)-.5));o=vec4(k.rgb*(1.05-.25*v.y*-.6)*a,a);}`;
const SIGN_V = `${COMMON} in vec2 aPos;in vec4 iPos;in vec4 iTint;in vec2 iSize;out vec2 uv;out float fd;void main(){uv=mix(iTint.xy,iTint.zw,vec2(aPos.x*.5+.5,.5-aPos.y*.5));vec3 p=iPos.xyz+vec3(aPos.x*.5*iSize.x,(aPos.y*.5+.5)*iSize.y,0.);fd=length(p-uCam);gl_Position=proj(p);}`;
const SIGN_F = `${COMMON} in vec2 uv;in float fd;out vec4 o;uniform sampler2D uAtlas;void main(){vec4 c=texture(uAtlas,uv,-.6);if(c.a<.02)discard;float f=fogAt(fd)*.45;o=vec4(mix(c.rgb,hazeCol()*c.a,f),c.a);}`;
const RIB_V = `${COMMON} in vec2 aPos;void main(){gl_Position=proj(vec3(aPos.x,.02,aPos.y));}`;
const RIB_F = `${COMMON} out vec4 o;uniform vec4 uInk;void main(){o=vec4(uInk.rgb*uInk.a,uInk.a);}`;

/* ---------- sign faces, painted once into one picture ---------- */
const CELL = 256, COLS = 8, ROWS = 4;
const FONT = 'Overpass, "Highway Gothic", Arial, sans-serif';
function paintSign(g, slot, kind, text, sub) {
  const x = slot % COLS * CELL, y = Math.floor(slot / COLS) * CELL; g.save(); g.beginPath(); g.rect(x, y, CELL, CELL); g.clip(); g.clearRect(x, y, CELL, CELL); g.translate(x, y); g.textAlign = 'center'; g.textBaseline = 'middle';
  if (kind === 'stone') {
    const body = r => { g.beginPath(); g.moveTo(48, 252); g.lineTo(48, 104); g.bezierCurveTo(48, 4, 208, 4, 208, 104); g.lineTo(208, 252); g.closePath(); };
    body(); g.fillStyle = '#f7f6f1'; g.fill(); g.save(); g.clip(); g.fillStyle = '#ffc61a'; g.fillRect(0, 0, CELL, 100); g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(190, 0, 30, CELL); g.restore(); body(); g.lineWidth = 5; g.strokeStyle = '#2b2b2b'; g.stroke();
    g.fillStyle = '#161616'; g.font = `800 74px ${FONT}`; g.fillText(text, 128, 178, 150);
  } else if (kind === 'limit') {
    g.fillStyle = '#7c8286'; g.fillRect(121, 170, 14, 86); g.beginPath(); g.arc(128, 94, 90, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(128, 94, 77, 0, 7); g.lineWidth = 24; g.strokeStyle = '#c8102e'; g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${text.length > 2 ? 74 : 92}px ${FONT}`; g.fillText(text, 128, 101);
  } else if (kind === 'board') {
    g.fillStyle = '#7c8286'; g.fillRect(60, 120, 12, 136); g.fillRect(184, 120, 12, 136); g.beginPath(); g.roundRect(8, 24, 240, 132, 16); g.fillStyle = '#00694e'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.beginPath(); g.roundRect(15, 31, 226, 118, 11); g.stroke();
    g.fillStyle = '#fff'; g.font = `700 40px ${FONT}`; g.fillText(text, 128, 68, 210); g.font = `800 58px ${FONT}`; g.fillText(sub, 128, 118, 210);
  } else if (kind === 'flag') {
    g.fillStyle = '#20262b'; g.fillRect(122, 30, 12, 226); g.beginPath(); g.moveTo(134, 32); g.lineTo(240, 76); g.lineTo(134, 122); g.closePath(); g.fillStyle = '#ffc61a'; g.fill(); g.fillStyle = '#111'; g.font = `800 40px ${FONT}`; g.fillText(text, 166, 80, 60);
  }
  g.restore();
}

export function createScene(canvas, data) {
  const gl = canvas.getContext('webgl2', { antialias: true, stencil: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!data.keep });
  if (!gl) throw new Error('This view needs WebGL 2, which this browser does not offer.');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const program = (v, f, attrs) => {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u };
  };
  const PA = ['aPos', 'aNor', 'aCol', 'aSpin', 'iPos', 'iTint', 'iSize'];
  const P = { sky: program(SKY_V, SKY_F, PA), ground: program(GROUND_V, GROUND_F, PA), prop: program(PROP_V, PROP_F, PA), puff: program(PUFF_V, PUFF_F, PA), sign: program(SIGN_V, SIGN_F, PA), rib: program(RIB_V, RIB_F, PA) };
  const buffer = (d, use = gl.STATIC_DRAW, kind = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, d, use); return b; };
  const attr = (i, n, stride, off, div = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(i, div); };
  const texture = (unit, wrapS, min, mag = gl.LINEAR) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag); return t; };

  // quad, shared by sky, puffs and signs
  const quad = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  const skyVao = gl.createVertexArray(); gl.bindVertexArray(skyVao); gl.bindBuffer(gl.ARRAY_BUFFER, quad); attr(0, 2, 0, 0);
  // ground grid: columns spread with distance, rows get closer to each other near the car
  const GX = 150, GY = 150, g = new Float32Array((GX + 1) * (GY + 1) * 2), gi = new Uint32Array(GX * GY * 6); let k = 0;
  for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) { g[k++] = i / GX * 2 - 1; g[k++] = j / GY; }
  k = 0; for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const a = j * (GX + 1) + i, b = a + 1, c = a + GX + 1, d = c + 1; gi.set([a, b, c, b, d, c], k); k += 6; }
  const groundVao = gl.createVertexArray(); gl.bindVertexArray(groundVao); buffer(g); attr(0, 2, 0, 0); buffer(gi, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);

  // textures: 0 percentiles, 1 regional pattern, 2 land, 3 signs
  const bandTex = texture(0, gl.CLAMP_TO_EDGE, gl.NEAREST, gl.NEAREST), bandData = new Float32Array(N * 2 * 4);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  texture(1, gl.REPEAT, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 180, 90, 0, gl.RED, gl.UNSIGNED_BYTE, data.pattern.subarray(0, 180 * 90));
  texture(2, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, data.land); gl.generateMipmap(gl.TEXTURE_2D);
  const atlas = document.createElement('canvas'); atlas.width = CELL * COLS; atlas.height = CELL * ROWS; const ag = atlas.getContext('2d');
  const atlasTex = texture(3, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR); let atlasDirty = true;
  const YEARS = [2030, 2040, 2050, 2065, 2080], LIMITS = [1.5, 2, 3, 4];
  const paintAll = () => { YEARS.forEach((y, i) => paintSign(ag, i, 'stone', String(y))); LIMITS.forEach((t, i) => paintSign(ag, 8 + i, 'limit', t + '°')); atlasDirty = true; };

  // roadside models
  const kinds = {}, MAX = 260;
  for (const name in SHAPES) {
    const v = new Float32Array(SHAPES[name]()), vao = gl.createVertexArray(); gl.bindVertexArray(vao); buffer(v); attr(0, 3, 40, 0); attr(1, 3, 40, 12); attr(2, 3, 40, 24); attr(3, 1, 40, 36);
    const inst = new Float32Array(MAX * 8), buf = buffer(inst, gl.DYNAMIC_DRAW); attr(4, 4, 32, 0, 1); attr(5, 4, 32, 16, 1); kinds[name] = { vao, n: v.length / 10, inst, buf, count: 0 };
  }
  const flatVao = (size, max) => { const vao = gl.createVertexArray(), inst = new Float32Array(max * size); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, quad); attr(0, 2, 0, 0); const buf = buffer(inst, gl.DYNAMIC_DRAW); attr(4, 4, size * 4, 0, 1); attr(5, 4, size * 4, 16, 1); if (size > 8) attr(6, 2, size * 4, 32, 1); return { vao, inst, buf, count: 0 }; };
  const puffs = flatVao(8, 900), signs = flatVao(10, 40);
  const ribVao = gl.createVertexArray(), ribBuf = gl.createBuffer(); gl.bindVertexArray(ribVao); gl.bindBuffer(gl.ARRAY_BUFFER, ribBuf); attr(0, 2, 0, 0); let ribbons = [];

  // ---------- what moves ----------
  const ROWS5 = [0, 1, 2, 3, 4].map(() => new Float32Array(N)), VEL = ROWS5.map(a => new Float32Array(a)); let goal = null, first = true, moving = true;
  const mix_ = {}, mixGoal = {}; const SERIES = ['turb', 'solar', 'coal', 'gas', 'nuc', 'cap', 'tree'];
  for (const s of SERIES) { mix_[s] = new Float32Array(N); mixGoal[s] = new Float32Array(N); }
  const v = { year: NOW, arrive: 0, spin: [1.35, 0.32], spinVel: 0.05, ghost: 0, ghostGoal: 0, mid: null, zero: null, warm: 2.8, flags: [], earthOn: 1, sway: 0, shift: 0, time: 0 };
  let W = 1, H = 1, dpr = 1, quality = 1, view = { horizon: 300, floor: 600, left: 0 };
  let cam = { x: 0, y: 5, z: D0, f: 1000, px: 500, py: 300 };

  const sampleYear = (a, y) => { const i = clamp(y - FIRST_YEAR, 0, N - 1), j = Math.floor(i), k = Math.min(j + 1, N - 1); return mix(a[j], a[k], i - j); };
  const rnd = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

  function setRoad(r, { snap } = {}) {
    goal = r.bands; const s = r.sim;
    for (let i = 0; i < N; i++) {
      const d = s.demand[i];
      mixGoal.turb[i] = s.sunwind[i] / d * 4.9; mixGoal.solar[i] = s.sunwind[i] / d * 2.5; mixGoal.coal[i] = s.coal[i] / d * 6.2; mixGoal.gas[i] = s.gas[i] / d * 4.2; mixGoal.nuc[i] = s.nuclear[i] / d * 8; mixGoal.cap[i] = s.removed[i] / 4; mixGoal.tree[i] = clamp(8.5 - s.land[i] * 1.35, 1, 14);
    }
    v.zero = r.zero; v.warm = goal[2][N - 1];
    if (snap || first) { ROWS5.forEach((a, b) => { a.set(goal[b]); VEL[b].fill(0); }); for (const k of SERIES) mix_[k].set(mixGoal[k]); first = false; }
    moving = true;
  }
  function springs(dt) {
    if (!goal || !moving) return; let most = 0;
    if (calm.matches) { ROWS5.forEach((a, b) => a.set(goal[b])); for (const k of SERIES) mix_[k].set(mixGoal[k]); moving = false; return; }
    for (let s = 0; s < 3; s++) { const h = dt / 3; for (let b = 0; b < 5; b++) { const a = ROWS5[b], ve = VEL[b], go = goal[b]; for (let i = 0; i < N; i++) { const st = 150 - i * 1.1, da = 13 - i * 0.06; ve[i] += ((go[i] - a[i]) * st - ve[i] * da) * h; a[i] += ve[i] * h; } } }
    const f = 1 - Math.exp(-dt * 5); for (const k of SERIES) { const a = mix_[k], go = mixGoal[k]; for (let i = 0; i < N; i++) { const d = go[i] - a[i]; a[i] += d * f; most = Math.max(most, Math.abs(d) * 0.1); } }
    for (let b = 0; b < 5; b++) for (let i = 0; i < N; i += 4) most = Math.max(most, Math.abs(goal[b][i] - ROWS5[b][i]), Math.abs(VEL[b][i]) * 0.1);
    if (most < 5e-4) { ROWS5.forEach((a, b) => a.set(goal[b])); moving = false; }
  }
  const roadAt = y => { const m = X(sampleYear(ROWS5[2], y)), l = Math.min(X(sampleYear(ROWS5[1], y)), m - 1.15), r = Math.max(X(sampleYear(ROWS5[3], y)), m + 1.15); return { m, l: Math.min(X(sampleYear(ROWS5[0], y)), l - 0.7), r: Math.max(X(sampleYear(ROWS5[4], y)), r + 0.7) }; };

  function placeRoadside() {
    for (const k in kinds) kinds[k].count = 0; puffs.count = 0;
    const small = clamp((1240 / cam.f) ** 0.35, 1, 1.35), ahead = v.year - 3;
    const put = (k, x, y, s, rot, tint, ph) => { const m = kinds[k]; if (m.count >= MAX || s < 0.03) return; m.inst.set([x, Z(y), s, rot, ...tint, ph], m.count++ * 8); };
    const one = [1, 1, 1];
    for (let r = 0; r < 15; r++) {
      const y0 = 2029 + r * 5; if (y0 + 4 < ahead) continue; const j = Math.min(N - 1, y0 - FIRST_YEAR), a = n => mix_[n][j], near = 0.72 + 0.28 * clamp((y0 - v.year) / 40), S = small * near;
      const side = (y, i, off) => { const e = roadAt(y); return i % 2 ? e.r + off : e.l - off; };
      for (let i = 0; i < 5; i++) put('turbine', side(y0, i, (i % 2 ? 4.4 : 6.4) + i * 2.6 + rnd(r, i) * 1.5), y0, smooth(a('turb') - i) * S * (0.95 + 0.2 * rnd(i, r)), 0.25, one, rnd(r, i + 9));
      for (let i = 0; i < 3; i++) put('solar', side(y0 + 1.6, i + 1, 2.9 + i * 2.2), y0 + 1.6, smooth(a('solar') - i) * S * 0.95, 0.1, one, 0);
      for (let i = 0; i < 3; i++) {
        const x = side(y0 + 2.9, i + 1, 5.4 + i * 2.6), s = smooth(a('coal') - i) * S; put('coal', x, y0 + 2.9, s, i % 2 ? 0 : 0.0, one, 0);
        if (s > 0.15) for (let q = 0; q < 10; q++) if (puffs.count < 900) puffs.inst.set([x + (q % 2 ? 1.1 : 0.4) * s, Z(y0 + 2.9) - 0.4 * s, 4.1 * s, s, 0.36, 0.34, 0.35, (q / 10 + rnd(r, i)) % 1], puffs.count++ * 8);
      }
      for (let i = 0; i < 2; i++) {
        const x = side(y0 + 3.9, i, 2.7 + i), s = smooth(a('gas') - i) * S * 0.95; put('gas', x, y0 + 3.9, s, 0, one, 0);
        if (s > 0.15) for (let q = 0; q < 4; q++) if (puffs.count < 900) puffs.inst.set([x + 0.45 * s, Z(y0 + 3.9), 2.5 * s, s * 0.5, 0.86, 0.86, 0.85, (q / 4 + rnd(r, i + 5)) % 1], puffs.count++ * 8);
      }
      for (let i = 0; i < 3; i++) {
        const x = side(y0 + 4.4, i, 9.5 + i * 1.5), s = smooth(a('nuc') - i) * S; put('nuclear', x, y0 + 4.4, s, i % 2 ? 0 : Math.PI, one, 0);
        if (s > 0.15) for (let q = 0; q < 4; q++) if (puffs.count < 900) puffs.inst.set([x, Z(y0 + 4.4), 3.6 * s, s * 0.8, 1, 1, 1, (q / 4 + rnd(r, i + 2)) % 1], puffs.count++ * 8);
      }
      for (let i = 0; i < 3; i++) put('capture', side(y0 + 0.8, i, 3.2 + i * 1.8), y0 + 0.8, smooth(a('cap') - i) * S * 1.05, 0.05, one, 0);
      for (let i = 0; i < 14; i++) {
        const y = y0 + rnd(i, r) * 5, off = 1.5 + rnd(r + 3, i) * 15, x = side(y, i, off), t = x / SX + T0, dry = smooth((t - 2) / 1.4), g = 0.85 + 0.3 * rnd(i + 4, r);
        put('tree', x, y, smooth(a('tree') - i) * S * (0.7 + 0.6 * rnd(i, r + 8)) * (1 - 0.35 * dry), rnd(i, r) * 6, [mix(0.23, 0.50, dry) * g, mix(0.45, 0.36, dry) * g, mix(0.24, 0.20, dry) * g], 0);
      }
    }
    // signs, furthest first
    const list = [], big = clamp((1240 / cam.f) ** 0.6, 1, 1.7), size = y => ((Z(v.year) - Z(y) + D0) / D0) ** 0.62 * big;
    const sign = (slot, x, y, w, h = w) => { if (y > v.year - 6) list.push([y, slot, x, w * size(y), h * size(y)]); };
    YEARS.forEach((y, i) => { sign(i, roadAt(y).l - 0.75 * size(y), y - 0.2, 1.4); });
    LIMITS.forEach((t, i) => sign(8 + i, X(t), 2103.7, 2.4));
    if (v.zero && v.zero < 2099) sign(16, roadAt(v.zero).r + 1.5 * size(v.zero), v.zero, 2.3);
    v.flags.forEach((f, i) => sign(17 + i, X(f.t) + 0.0, f.year ?? 2099.4, 2.4));
    list.sort((a, b) => b[0] - a[0]); signs.count = 0;
    for (const [y, slot, x, w, h] of list) { const u = slot % COLS / COLS, q = Math.floor(slot / COLS) / ROWS, e = 1.5 / CELL; signs.inst.set([x, 0, Z(y), 0, u + e / COLS, q + e / ROWS, u + (1 - e) / COLS, q + (1 - e) / ROWS, w, h], signs.count++ * 10); }
  }

  let zeroPainted = null;
  function earth() {
    const a = smooth(v.arrive), r0 = Math.min(H * 0.20, W * 0.19, view.horizon * 0.52), m = goal ? cam.px + (X(ROWS5[2][N - 1]) - cam.x) * cam.f / (D0 + 74 - (v.year - NOW)) : W / 2;
    const A = view.arrive || { x: W / 2, y: H * 0.36, r: Math.min(W, H) * 0.3 };
    return { x: mix(mix(W / 2, m, 0.35), A.x, a), y: mix(view.horizon - r0 * 0.72, A.y, a), r: mix(r0, A.r, a) };
  }
  function camera() {
    const a = smooth(v.arrive), f = Math.min(1650, 310 + 0.648 * W), y = v.year, t = goal ? sampleYear(ROWS5[2], y) : T0, tEnd = goal ? ROWS5[2][N - 1] : T0;
    const horizon = mix(view.horizon, H * 1.25, a), h = (view.floor - view.horizon) * D0 / f, reach = D0 + Math.max(4, 2100 - y);
    const pull = -(X(tEnd) - X(t)) * f / reach * (W > 760 ? 0.22 : 0.62);
    cam = { x: X(t), y: h, z: D0 + NOW - y, f, px: W / 2 + (view.left || 0) + pull + v.sway * 14, py: horizon };
  }

  function draw(dt = 0.016) {
    v.time += calm.matches ? 0 : dt; springs(dt); v.ghost += (v.ghostGoal - v.ghost) * (1 - Math.exp(-dt * 6));
    if (!v.hold) v.spin[0] += (calm.matches ? 0 : v.spinVel) * dt;
    camera(); if (goal) placeRoadside();
    if (v.zero !== zeroPainted) { zeroPainted = v.zero; if (v.zero) { paintSign(ag, 16, 'board', 'Net zero', String(v.zero)); atlasDirty = true; } }
    if (atlasDirty) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, atlasTex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); atlasDirty = false; }
    for (let i = 0; i < N; i++) { const o = i * 4, q = (N + i) * 4; bandData[o] = ROWS5[0][i]; bandData[o + 1] = ROWS5[1][i]; bandData[o + 2] = ROWS5[2][i]; bandData[o + 3] = ROWS5[3][i]; bandData[q] = ROWS5[4][i]; bandData[q + 1] = v.today ? v.today[i] : ROWS5[2][i]; }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bandTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, 2, 0, gl.RGBA, gl.FLOAT, bandData);

    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    const hot = clamp((sampleYear(ROWS5[2], v.year) * 0.5 + ROWS5[2][N - 1] * 0.5 - 1.5) / 2.0), E = earth(), a = smooth(v.arrive);
    const use = p => { gl.useProgram(p.p); const u = p.u; gl.uniform4f(u.uP, 2 * cam.f / W, 2 * cam.f / H, 0, 0); gl.uniform2f(u.uC, 1 - 2 * cam.px / W, 2 * cam.py / H - 1); gl.uniform3f(u.uCam, cam.x, cam.y, cam.z); if (u.uTime) gl.uniform1f(u.uTime, v.time); if (u.uHot) gl.uniform1f(u.uHot, hot * (1 - a)); return u; };
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    let u = use(P.sky); gl.uniform2f(u.uRes, W, H); gl.uniform4f(u.uEarth, E.x, E.y, E.r, 0); gl.uniform2f(u.uSpin, v.spin[0], v.spin[1]); gl.uniform1f(u.uHorizon, cam.py); gl.uniform1f(u.uSpace, a); gl.uniform1f(u.uWarm, goal ? ROWS5[2][N - 1] : 1.4); gl.uniform1f(u.uEarthOn, v.earthOn); gl.uniform1i(u.uPat, 1); gl.uniform1i(u.uLand, 2);
    gl.bindVertexArray(skyVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (a < 0.999) {
      gl.enable(gl.DEPTH_TEST); u = use(P.ground); gl.uniform1i(u.uBand, 0); gl.uniform1f(u.uGhost, v.ghost); gl.uniform1f(u.uWide, W / cam.f * 0.5 * 1.25 + Math.abs(cam.px - W / 2) / cam.f); gl.bindVertexArray(groundVao); gl.drawElements(gl.TRIANGLES, gi.length, gl.UNSIGNED_INT, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (ribbons.length) { u = use(P.rib); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(ribVao); for (const r of ribbons) { gl.uniform4f(u.uInk, ...r.ink); gl.drawArrays(gl.TRIANGLE_STRIP, r.at, r.n); } gl.enable(gl.DEPTH_TEST); }
      u = use(P.prop); gl.uniform1f(u.uHub, 5.02);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(u.uShadow, 1); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.depthMask(false);
      for (const k in kinds) { const m = kinds[k]; if (!m.count) continue; gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.inst, 0, m.count * 8); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, m.count); }
      gl.disable(gl.STENCIL_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.uniform1f(u.uShadow, 0);
      for (const k in kinds) { const m = kinds[k]; if (!m.count) continue; gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, m.count); }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      if (puffs.count) { use(P.puff); gl.bindVertexArray(puffs.vao); gl.bindBuffer(gl.ARRAY_BUFFER, puffs.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, puffs.inst, 0, puffs.count * 8); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, puffs.count); }
      if (signs.count) { u = use(P.sign); gl.uniform1i(u.uAtlas, 3); gl.bindVertexArray(signs.vao); gl.bindBuffer(gl.ARRAY_BUFFER, signs.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, signs.inst, 0, signs.count * 10); gl.disable(gl.DEPTH_TEST); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, LIMITS.length); gl.enable(gl.DEPTH_TEST); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, signs.count); }
      gl.depthMask(true);
    }
  }
  /* thin extra roads on the ground: [{path: temperatures from 2024, ink: [r,g,b,a], width}] */
  function setRibbons(list) {
    const out = []; ribbons = []; let at = 0;
    for (const { path, ink, width = 0.16 } of list) { let n = 0; for (let i = 2; i < N; i++) { const x = X(path[i]), w = width * (1 + i / 40); out.push(x - w, Z(FIRST_YEAR + i), x + w, Z(FIRST_YEAR + i)); n += 2; } ribbons.push({ at, n, ink }); at += n; }
    gl.bindBuffer(gl.ARRAY_BUFFER, ribBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.DYNAMIC_DRAW);
  }
  function setFlags(list) { v.flags = list; list.forEach((f, i) => paintSign(ag, 17 + i, 'flag', f.text || '')); atlasDirty = true; }
  function resize(w, h, layout) { W = w; H = h; view = layout; dpr = Math.min(devicePixelRatio || 1, 1.75) * quality; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  const project = (year, t, up = 0) => { const d = cam.z - Z(year); return d < 1 ? null : { x: cam.px + (X(t) - cam.x) * cam.f / d, y: cam.py + (cam.y - up) * cam.f / d, scale: cam.f / d }; };
  const tempAt = (px, year = 2100) => { const d = cam.z - Z(year); return (cam.x + (px - cam.px) * d / cam.f) / SX + T0; };
  function earthPick(px, py) {
    const E = earth(), dx = (px - E.x) / E.r, dy = -(py - E.y) / E.r, r = dx * dx + dy * dy; if (r > 1) return null;
    const z = Math.sqrt(1 - r), c = Math.cos(v.spin[1]), s = Math.sin(v.spin[1]), y = dy * c + z * s, zz = z * c - dy * s, lon = Math.atan2(dx, zz) + v.spin[0];
    return { lat: Math.asin(y) * 57.29578, lon: ((lon * 57.29578 + 540) % 360 + 360) % 360 - 180 };
  }
  function earthPoint(lat, lon) {
    const E = earth(), la = lat / 57.29578, lo = lon / 57.29578 - v.spin[0], x = Math.cos(la) * Math.sin(lo), y0 = Math.sin(la), z0 = Math.cos(la) * Math.cos(lo), c = Math.cos(v.spin[1]), s = Math.sin(v.spin[1]);
    return { x: E.x + x * E.r, y: E.y - (y0 * c - z0 * s) * E.r, front: z0 * c + y0 * s > 0.08 };
  }
  paintAll();
  let real = null;
  /* draw at another size for a moment (the postcard), then come back */
  function resizeFor(w, h, back) { if (back) { resize(w, h, real); real = null; return; } real = view; const q = quality; quality = 1.4 / Math.min(devicePixelRatio || 1, 1.75); resize(w, h, { horizon: h * 0.40, floor: h * 1.02 }); quality = q; }
  return { v, draw, resize, resizeFor, setRoad, setRibbons, setFlags, project, tempAt, earth, earthPick, earthPoint, repaint: paintAll, roadMid: y => sampleYear(ROWS5[2], y), setQuality(q) { quality = q; resize(W, H, view); }, get quality() { return quality; }, get moving() { return moving; }, css };
}
