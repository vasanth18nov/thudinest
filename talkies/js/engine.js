// Talkies face engine. One WebGL2 context draws the backdrop, then each character
// through an inverse warp (jaw, eyelids, gaze, head turn, breathing), then a grade.
const VS = `#version 300 es
in vec2 a; out vec2 f; uniform vec2 res; uniform float flip;
void main(){ gl_Position=vec4(a,0.,1.); vec2 t=a*.5+.5; f=vec2(t.x,mix(1.-t.y,t.y,flip))*res; }`;

const BG = `#version 300 es
precision highp float; in vec2 f; out vec4 o;
uniform sampler2D tex; uniform vec2 res, isz, pan; uniform float zoom, blur, dim;
void main(){
  float s=max(res.x/isz.x,res.y/isz.y)*zoom;
  vec2 c=(f-res*.5)/s+isz*.5+pan*isz;
  vec3 acc=vec3(0.); float ws=0.;
  float r=blur*res.y/1920./s; float lod=max(0.,log2(max(r,1e-3)*.42));
  for(int i=0;i<28;i++){
    float k=sqrt((float(i)+.5)/28.)*r, a=float(i)*2.39996;
    vec3 t=textureLod(tex,(c+k*vec2(cos(a),sin(a)))/isz,lod).rgb;
    float w=1.+3.*pow(max(t.r,max(t.g,t.b)),6.); acc+=t*w; ws+=w; }
  o=vec4(acc/ws*dim,1.);
}`;

const CH = `#version 300 es
precision highp float; in vec2 f; out vec4 o;
uniform sampler2D tex, texb; uniform float mixb; uniform vec2 res; uniform vec4 place; uniform float asp;
uniform vec2 eL,eR,nose,mL,mM,mR,chin,neck,earL,earR; uniform float eyeR;
uniform vec4 head; uniform float breath,jaw,wide,blinkL,blinkR,browL,browR,furrow,squint,smile,sneer,startle,feather,still,over,scene,gain,flipx,shade; uniform vec2 gaze,ears; uniform vec4 crop;
uniform int teeth; uniform vec3 tint, rim; uniform float shadow;
vec2 rot(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }
vec4 samp(vec2 q,float b){ vec2 uv=(q-crop.xy)/crop.zw; if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) return vec4(0.); float l=max(0.,log2(float(textureSize(tex,0).y)/(place.x*crop.w))+b); vec4 k=textureLod(tex,uv,l); return mixb>0.?mix(k,textureLod(texb,uv,l),mixb):k; }
float alo(vec2 q,float l){ vec2 uv=(q-crop.xy)/crop.zw; vec2 e=step(vec2(0.),uv)*step(uv,vec2(1.)); return textureLod(tex,clamp(uv,0.,1.),l).a*e.x*e.y; }
float shade8(vec2 so){ float a=0.; for(int i=0;i<12;i++){ float k=sqrt((float(i)+.5)/12.)*.045, t=float(i)*2.39996; a+=alo(so+k*vec2(cos(t),sin(t)),4.); } return a/12.; }
float bump(vec2 q,vec2 c,float r){ vec2 d=(q-c)/r; return exp(-dot(d,d)); }
float eye(inout vec2 q,vec2 c,vec2 ex,vec2 ey,float bl){
  vec2 r=q-c; float x=dot(r,ex)/eyeR, y=dot(r,ey)/eyeR;
  float h=sqrt(max(0.,1.-x*x*.82)); if(abs(x)>=1.1||abs(y)>2.6) return 0.;
  h*=1.-smoothstep(.85,1.1,abs(x));
  float inE=smoothstep(1.05,.55,length(vec2(x,y*1.25)));
  float yt=-.74*h, yb=.62*h, L=mix(yt,yb,bl), top=yt-.95*max(h,.25);
  float ny=y;
  if(y>top&&y<L) ny=top+(y-top)*(yt-top)/max(L-top,1e-4);
  else if(y>=L) { vec2 g=gaze*inE*.16; q-=(ex*g.x+ey*g.y)*eyeR; }
  float sq=clamp(squint,0.,1.), lb=mix(yb,yt,sq*.42), bot=yb+.95*max(h,.25);
  if(y>lb&&y<bot&&y>=L) ny=bot-(bot-y)*(bot-yb)/max(bot-lb,1e-4);
  ny=mix(y,ny,1.-smoothstep(.62,1.08,abs(x)));
  q+=ey*(ny-y)*eyeR;
  return smoothstep(.0,.25,bl)*smoothstep(.16,.0,abs(y-L))*h;
}
float tri(float x,float c,float w,float z,float len,float aa){ float k=clamp(z/len,0.,1.); float hw=w*(1.-k*k*.95); return smoothstep(aa,-aa,abs(x-c-(c>0.?-1.:1.)*k*k*w*.35)-hw)*smoothstep(aa,-aa,z-len); }
void main(){
  float s=place.x, px=1./s; vec2 p=(f-place.yz)/s; 
  if(flipx>.5) p.x=asp-p.x;
  if(still>.5){ // the chair: a fixed picture, no movement of any kind
    vec2 uv=p/vec2(asp,1.); vec4 k=samp(p,-.6);
    if(shadow>0.){ vec2 so=p-vec2(-.012,.02); o=vec4(0.,0.,0.,shade8(so)*shadow); return; }
    vec3 q3=k.rgb*tint+rim*k.a*pow(clamp(1.-alo(p+vec2(-.015,-.022),4.5),0.,1.),1.6);
    if(feather>0.){ float e=smoothstep(0.,feather,uv.x)*smoothstep(1.,1.-feather,uv.x); q3*=e; k.a*=e; }
    o=vec4(q3,k.a); return; }
  vec2 pb=vec2(asp*.5,1.05); p=rot(p-pb,-place.w)+pb;
  vec2 ex=normalize(eR-eL), ey=vec2(-ex.y,ex.x), em=(eL+eR)*.5;
  float fh=length(mM-em); vec2 fc=mix(em,mM,.4); float fr=fh*1.55;
  float cn=max(length(neck-chin),fh*.35);
  // head turn and tilt around the neck
  float w=1.; // the head is its own layer, so it moves as one piece and the body never follows
  vec2 q=neck+rot(p-neck,-head.x*w); q.y+=head.w*fh*w;
  vec2 d=q-fc; float dome=sqrt(max(0.,1.-dot(d,d)/(fr*fr)));
  vec2 nd=(q-mix(nose,mM,.35))/(fh*.62); float muz=exp(-dot(nd,nd));
  vec2 turn=vec2(head.y,head.z)*fh*(.20*dome+.17*muz-.05); q-=turn*w;
  // brows
  vec2 b1=(q-(eL-ey*eyeR*1.9))/(eyeR*1.5), b2=(q-(eR-ey*eyeR*1.9))/(eyeR*1.5);
  q+=ey*eyeR*.55*(browL*exp(-dot(b1,b1))+browR*exp(-dot(b2,b2)));
  { float g1=bump(q,mix(eL,em,.34)-ey*eyeR*1.35,eyeR*1.25), g2=bump(q,mix(eR,em,.34)-ey*eyeR*1.35,eyeR*1.25); // knit the brows
    q-=(ex*(g1-g2)*.42+ey*(g1+g2)*.46)*furrow*eyeR; }
  { float a=length(earL-em)*.24, g1=bump(q,earL,a), g2=bump(q,earR,a); q-=ex*(ears.x*g1-ears.y*g2)*a*.42-ey*(abs(ears.x)*g1+abs(ears.y)*g2)*a*.16; }
  { float g1=bump(q,eL,eyeR*1.5), g2=bump(q,eR,eyeR*1.5); q-=((q-eL)*g1+(q-eR)*g2)*.17*startle; }
  { float mw=length(mR-mL)*.5; float g1=bump(q,mL-ex*mw*.15,mw*.80), g2=bump(q,mR+ex*mw*.15,mw*.80); // corners up and out
    q-=(ex*(g2-g1)*.24-ey*(g1+g2)*.40)*mw*smile; float c1=bump(q,mix(eL,mL,.55)-ex*mw*.3,mw*.9), c2=bump(q,mix(eR,mR,.55)+ex*mw*.3,mw*.9); q+=ey*(c1+c2)*mw*.10*smile;
    float n1=bump(q,nose-ex*mw*.62,mw*.5), n2=bump(q,nose+ex*mw*.62,mw*.5); q+=ey*(n1+n2)*mw*.15*sneer; }
  float lash=eye(q,eL,ex,ey,blinkL)+eye(q,eR,ex,ey,blinkR);
  // mouth
  vec2 r=q-mM; float u=dot(r,ex), v=dot(r,ey), veil=0.; vec2 q0=q;
  float WL=max(dot(mM-mL,ex),.01), WR=max(dot(mR-mM,ex),.01), W=u<0.?WL:WR;
  float ws=1.+wide*.13; float un=u/(W*ws);
  { float g=exp(-pow(v/(fh*.45),2.))*exp(-pow(max(abs(un)-1.,0.)*2.2,2.)); u=mix(u,u/ws,g); }
  float vc=u<0.?dot(mL-mM,ey):dot(mR-mM,ey); float l=vc*min(un*un,1.)+W*.010*(sin(un*47.+1.3)*.6+sin(un*113.)*.4)*smoothstep(1.,.8,abs(un))*smoothstep(0.,.2,jaw);
  float C=max(dot(chin-mM,ey),fh*.15), A=jaw*C*gain;
  float P=pow(max(0.,1.-un*un),.72), nsd=max(dot(mM-nose,ey),fh*.12);
  float lift=A*.15*P, yT=l-lift, yB=l+A*P, inside=0., vs=v;
  if(v<yT){ vs=v+lift*smoothstep(l-nsd*1.1,yT,v); }
  else {
    float lo=l, hi=max(v,l), fade=over>.5?C*40.:max(C*1.1,A*2.1), G=1.-smoothstep(.55,1.75,abs(un));
    for(int i=0;i<11;i++){ float m=(lo+hi)*.5, z=m-l; float J=mix(P,G,smoothstep(0.,C*.9,z))*(1.-smoothstep(C*.95,C*.95+fade,z)); if(m+A*J>v) hi=m; else lo=m; }
    vs=(lo+hi)*.5;
    if(over>.5){ float zb=C*1.06*sqrt(max(0.,1.-un*un/3.4)); veil=smoothstep(-C*.10,C*.10,vs-l-zb)*step(l,v); } // the beard slides over the collar
    inside=smoothstep(-px*.4,px*1.6,v-yT)*smoothstep(-px*.4,px*1.6,yB-v)*step(abs(un),1.);
  }
  q=mM+ex*u+ey*vs;
  vec4 c=samp(q,-.6); if(veil>0.) c=mix(c,samp(q0,-.6),veil);
  if(shadow>0.){ vec2 so=p-vec2(-.012,.02); o=vec4(0.,0.,0.,shade8(so)*shadow); return; }
  c.rgb*=1.-lash*.55;
  if(inside>0.){
    float hm=max(A*1.15,1e-4), t=(v-yT)/max(yB-yT,1e-4), aw=(WL+WR)*.5, aa=px*1.2/aw;
    vec3 m=mix(vec3(.20,.045,.045),vec3(.045,.008,.010),smoothstep(.0,.55,t)); m=mix(m,vec3(.11,.02,.022),smoothstep(.75,1.,t));
    float cy=A+hm*.10; vec2 tq=vec2(un/.66,(v-cy)/(hm*.62)); float td=length(tq);
    vec3 tc=mix(vec3(.80,.36,.36),vec3(.42,.12,.13),smoothstep(.2,1.,td))*(1.-.22*exp(-un*un*220.))*(.9+.1*sin(v*900.)*sin(u*700.));
    m=mix(m,tc,smoothstep(1.02,.86,td)*smoothstep(.10,.32,jaw*gain));
    float hide=1.-smoothstep(.10,.55,jaw*gain); float zt=(v-yT)/aw+.26*hide, zb=(yB-v)/aw+.2*hide, a1=abs(un); vec3 tcU=vec3(.93,.88,.76);
    if(teeth==1){
      float inc=smoothstep(aa,-aa,a1-.30)*smoothstep(aa,-aa,zt-.085-.012*cos(un*62.))*(.72+.28*smoothstep(.0,.35,abs(sin(un*31.))));
      float can=max(tri(un,.44,.085,zt,.34,aa),tri(un,-.44,.085,zt,.34,aa));
      float inl=smoothstep(aa,-aa,a1-.24)*smoothstep(aa,-aa,zb-.075-.01*cos(un*62.))*.8;
      float cal=max(tri(un,.34,.07,zb,.24,aa),tri(un,-.34,.07,zb,.24,aa));
      m=mix(m,tcU*(.55+.45*smoothstep(0.,.10,zt)),max(inc,can)); m=mix(m,tcU*.82,max(inl,cal)*smoothstep(.12,.35,jaw*gain));
    } else if(teeth==2){
      float up=smoothstep(aa,-aa,a1-.74)*smoothstep(aa,-aa,zt-.19+.05*a1)*(.86+.14*smoothstep(.0,.22,abs(sin(un*15.))));
      float lw=smoothstep(aa,-aa,a1-.6)*smoothstep(aa,-aa,zb-.10)*(.8+.2*smoothstep(.0,.22,abs(sin(un*19.))));
      m=mix(m,tcU*lw*.7,step(.01,lw)*smoothstep(.2,.45,jaw*gain)); m=mix(m,tcU*(.6+.4*smoothstep(0.,.10,zt)),up);
    }
    m*=mix(.35,1.,smoothstep(0.,.16,zt))*mix(.55,1.,smoothstep(0.,.05,zb))*(1.-.35*a1*a1)*shade;
    float ca=max(c.a,.0001); c=mix(c,vec4(m,1.)*max(ca,step(.4,ca)),inside);
  }
  { float aw=(WL+WR)*.5, dl=max(yT-v,v-yB)/aw, k=smoothstep(0.,.12,jaw)*smoothstep(1.06,.9,abs(un)); // soft dark lip edge
    if(dl>=0.) c.rgb*=1.-k*(v>=yB?.62:.45)*exp(-dl*dl*(v>=yB?420.:900.)); }
  vec3 col=c.rgb*tint; vec2 uv=q/vec2(asp,1.);
  if(scene<.5){ float e=alo(q+vec2(-.015,-.022),4.5); col+=rim*c.a*pow(clamp(1.-e,0.,1.),1.6); }
  if(feather>0.){ float e=smoothstep(0.,feather,uv.x)*smoothstep(1.,1.-feather,uv.x); col*=e; c.a*=e; }
  o=vec4(col,c.a);
}`;

const POST = `#version 300 es
precision highp float; in vec2 f; out vec4 o; uniform sampler2D tex; uniform vec2 res; uniform float t,vig,sat,con,fade,grain; uniform vec3 lo,hi;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 uv=f/res; vec3 c=texture(tex,uv).rgb; float l=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(l),c,sat); c=(c-.5)*con+.5; c*=mix(lo,hi,smoothstep(0.,.8,l));
  vec2 d=(uv-.5)*vec2(res.x/res.y>1.?1.:.9,1.); c*=1.-vig*smoothstep(.28,.85,length(d));
  c+=(h(floor(f*1080./min(res.x,res.y))+fract(t)*719.)-.5)*grain; o=vec4(clamp(c,0.,1.)*fade,1.); }`;

const PL = `#version 300 es
precision highp float; in vec2 f; out vec4 o; uniform sampler2D tex; uniform vec2 res; uniform vec4 box; uniform float soft;
void main(){ vec2 u=(f-box.xy)/box.zw; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) discard; vec4 c=vec4(0.); for(int i=0;i<9;i++){ float a=float(i)*2.39996; c+=textureLod(tex,u+soft*sqrt(float(i)/9.)*vec2(cos(a),sin(a))*vec2(.2,1.),1.); } o=c/9.*.92; }`;

export class Engine {
  constructor(canvas) {
    this.canvas = canvas || document.createElement('canvas');
    const gl = this.gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: true });
    if (!gl) throw new Error('This browser has no WebGL 2. Try a current Chrome, Edge or Safari.');
    this.p = {}; for (const [k, fs] of Object.entries({ bg: BG, ch: CH, post: POST, pl: PL })) this.p[k] = this.prog(VS, fs);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); this.fw = 0;
  }
  prog(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error('Shader: ' + gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Link: ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; }
    return { p, u };
  }
  set(P, vals) {
    const gl = this.gl;
    for (const k in vals) { const e = P.u[k]; if (!e) continue; const v = vals[k], l = e[0];
      if (e[1] === gl.FLOAT) gl.uniform1f(l, v); else if (e[1] === gl.INT || e[1] === gl.SAMPLER_2D) gl.uniform1i(l, v);
      else if (e[1] === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (e[1] === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (e[1] === gl.FLOAT_VEC4) gl.uniform4fv(l, v); }
  }
  texture(src, w, h) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return { t, w: w || src.width, h: h || src.height };
  }
  free(t) { if (t) this.gl.deleteTexture(t.t); }
  size(w, h) {
    const gl = this.gl; if (this.fw === w && this.fh === h) return;
    this.canvas.width = this.fw = w; this.canvas.height = this.fh = h;
    if (this.fbt) { gl.deleteTexture(this.fbt); gl.deleteFramebuffer(this.fb); }
    this.fbt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.fbt);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.fbt, 0);
  }
  use(P, tex, res, flip) { const gl = this.gl; gl.useProgram(P.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); this.set(P, { tex: 0, res, flip: flip ? 1 : 0 }); }
  // frame: { w,h,t, bg:{tex,zoom,pan,blur,dim}, chars:[{tex,rig,place,...}], grade }
  render(F) {
    const gl = this.gl, res = [F.w, F.h]; this.size(F.w, F.h);
    gl.viewport(0, 0, F.w, F.h); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.disable(gl.BLEND);
    // the off screen pass is stored upside down so the last pass can read it straight
    if (F.bg && F.bg.tex) {
      this.use(this.p.bg, F.bg.tex.t, res, 1); this.set(this.p.bg, { isz: [F.bg.tex.w, F.bg.tex.h], pan: F.bg.pan || [0, 0], zoom: F.bg.zoom || 1, blur: F.bg.blur || 0, dim: F.bg.dim ?? 1 });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else { const c = F.clear || [.1, .1, .12]; gl.clearColor(c[0], c[1], c[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (F.sign) { const g = F.sign, h = g.w * g.tex.h / g.tex.w; this.use(this.p.pl, g.tex.t, res, 1); this.set(this.p.pl, { box: [(F.w - g.w) / 2 + (g.dx || 0), g.y - h / 2, g.w, h], soft: .035 }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    for (const c of F.chars || []) {
      const r = c.rig, L = c.layers; this.use(this.p.ch, L.head.t, res, 1);
      const v = { asp: c.asp, place: c.place, eL: r.eyeL, eR: r.eyeR, nose: r.nose, mL: r.mouthL, mM: r.mouthM, mR: r.mouthR, chin: r.chin, neck: r.neck, eyeR: r.eyeSize,
        gain: r.open ?? .7, teeth: r.teeth ?? 1, scene: 0, flipx: 0, shade: c.shade ?? 1, tint: c.tint || [1, 1, 1], rim: c.rim || [0, 0, 0], feather: c.feather || 0, over: c.over || 0,
        head: c.head || [0, 0, 0, 0], breath: 0, jaw: c.jaw || 0, wide: c.wide || 0, blinkL: c.blink || 0, blinkR: c.blink || 0, browL: c.browL || 0, browR: c.browR || 0, furrow: c.furrow || 0, squint: c.squint || 0, smile: c.smile || 0, sneer: c.sneer || 0, startle: c.startle || 0, ears: c.ears || [0, 0], earL: r.earL || [-9, -9], earR: r.earR || [-9, -9], gaze: c.gaze || [0, 0] };
      const put = (x, still, shadow) => { if (!x) return; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, x.b || x.t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x.t); this.set(this.p.ch, { ...v, texb: 1, mixb: x.mix || 0, crop: x.crop, still, shadow, rim: still === 1 && x === L.front ? [0, 0, 0] : v.rim }); gl.drawArrays(gl.TRIANGLES, 0, 3); };
      if (c.film) { put(c.film, 1, 0); put(L.head, 0, 0); continue; } // real footage over the still room
      put(c.chair, 1, .42); put(L.head, 0, .42); // soft shadows on the backdrop
      put(c.chair, 1, 0); put(L.body, 1, 0); put(L.head, 0, 0); put(L.front, 1, 0);
    }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.use(this.p.post, this.fbt, res, 0); const g = F.grade || {};
    this.set(this.p.post, { t: F.t || 0, vig: g.vig ?? .45, sat: g.sat ?? 1, con: g.con ?? 1.04, lo: g.lo || [1, 1, 1], hi: g.hi || [1, 1, 1], grain: g.grain ?? .035, fade: F.fade ?? 1 });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return this.canvas;
  }
}
