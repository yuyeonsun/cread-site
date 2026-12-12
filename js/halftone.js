/* 3D 점 그림 엔진
   브라우저가 3D 물체(지구·말풍선·휴대폰·고리·막대·반짝이·카메라·마이크)를 빛과 그림자까지 계산해 그리고,
   그 밝기를 잘게 나눈 점의 크기로 바꾼다. 다음 장면으로 넘어갈 때는 점이 하나씩 작아졌다가 새 모양으로 다시 커진다.
   마우스(손가락) 가까이의 점은 커지고, 물체는 마우스 쪽으로 살짝 돈다.
   WebGL 판 하나로 화면의 모든 점 그림을 차례로 그린 뒤 각자의 그림판에 옮겨 그린다. */
window.Halftone = (function () {
  const ID = { globe: 0, bubble: 1, phone: 2, ring: 3, bars: 4, spark: 5, camera: 6, mic: 7, field: 8 };
  const TONE = {
    dark: { bg: '#111111', ink: '#f4f4f4', acc: '#F07A1E', rate: .05 },
    light: { bg: '#ffffff', ink: '#111111', acc: '#F07A1E', rate: .05 },
    orange: { bg: '#F07A1E', ink: '#111111', acc: '#ffffff', rate: .03 },
    orangeDark: { bg: '#111111', ink: '#F07A1E', acc: '#ffd2ad', rate: .06 },
    field: { bg: '#F07A1E', ink: '#c9580c', acc: '#c9580c', rate: 0 }
  };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FS1 = `precision highp float;
uniform vec2 uGrid,uCenter,uRot;uniform float uTime,uA,uB,uScale;
uniform sampler2D uImgA,uImgB;uniform vec2 uFitA,uFitB;uniform float uSxA,uSxB,uMirA,uMirB,uBlend;
mat2 r2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float sdBox(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float sdTorus(vec3 p,vec2 t){vec2 q=vec2(length(p.xz)-t.x,p.y);return length(q)-t.y;}
float sdEll(vec3 p,vec3 r){float k0=length(p/r);float k1=length(p/(r*r));return k0*(k0-1.)/k1;}
float sdCap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float map(vec3 p,float id){
 if(id<.5)return length(p)-.88;
 if(id<1.5){float b=sdEll(p,vec3(1.,.74,.46));float t=sdCap(p,vec3(-.3,-.45,0.),vec3(-.78,-1.,0.),.08);return smin(b,t,.2);}
 if(id<2.5){float b=sdBox(p,vec3(.5,.96,.075),.14);vec3 q=p-vec3(.05,.02,.1);float tri=max(max(-q.x-.16,dot(vec2(q.x,abs(q.y)),vec2(.5,.866))-.1),abs(q.z)-.05);return min(b,tri);}
 if(id<3.5){vec3 q=p;q.yz=r2(1.15)*q.yz;return sdTorus(q,vec2(.74,.2));}
 if(id<4.5){float d=1e5;for(int i=0;i<4;i++){float fi=float(i);float h=.3+fi*.22;d=min(d,sdBox(p-vec3(-.69+fi*.46,-.92+h,0.),vec3(.17,h,.17),.06));}return d;}
 if(id<5.5){float a=sdEll(p,vec3(1.,.24,.24));float b=sdEll(p,vec3(.24,1.,.24));return smin(smin(a,b,.28),length(p)-.34,.2);}
 if(id<6.5){float b=sdBox(p,vec3(.92,.6,.34),.14);vec3 q=p-vec3(0.,-.02,.36);float l=max(length(q.xy)-.4,abs(q.z)-.2);float t=sdBox(p-vec3(-.42,.66,0.),vec3(.22,.12,.26),.05);return min(min(b,l),t);}
 if(id<7.5){float c=sdCap(p,vec3(0.,.12,0.),vec3(0.,.6,0.),.3);float s=sdCap(p,vec3(0.,-.3,0.),vec3(0.,-.84,0.),.055);vec3 q=p-vec3(0.,.3,0.);float u=max(sdTorus(q.xzy,vec2(.46,.05)),q.y);float base=sdBox(p-vec3(0.,-.9,0.),vec3(.4,.05,.4),.04);return min(min(c,s),min(base,u));}
 return length(p)-.8;}
mat3 rotm(){float cy=cos(uRot.x),sy=sin(uRot.x),cx=cos(uRot.y),sx=sin(uRot.y);
 return mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy)*mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx);}
float shade(vec2 uv,float id,sampler2D img,vec2 fit,float sx,float mir){
 if(id>9.5){vec2 t=vec2(uv.x/(fit.x*sx),uv.y/fit.y)*.5+.5;if(mir>.5)t.x=1.-t.x;if(t.x<0.||t.y<0.||t.x>1.||t.y>1.)return 0.;vec3 c=texture2D(img,t).rgb;float l=dot(c,vec3(.299,.587,.114));return pow(clamp((.94-l)/.86,0.,1.),1.7);}
 if(id>7.5)return (.12+.88*smoothstep(1.4,-2.6,uv.x))*(.75+.25*noise(vec3(uv*2.2,uTime*.35)));
 mat3 M=rotm();vec3 ro=vec3(0.,0.,3.3),rd=normalize(vec3(uv,-2.));float t=0.;bool hit=false;
 float dm=9.;for(int i=0;i<110;i++){vec3 q=M*(ro+rd*t);float d=map(q,id);dm=min(dm,d);if(d<.0015*t){hit=true;break;}t+=d*.85;if(t>7.)break;}
 if(!hit)return 0.;
 vec3 q=M*(ro+rd*t);vec2 e=vec2(.002,0.);
 vec3 n=normalize(vec3(map(q+e.xyy,id)-map(q-e.xyy,id),map(q+e.yxy,id)-map(q-e.yxy,id),map(q+e.yyx,id)-map(q-e.yyx,id)));
 n=n*M; vec3 L=normalize(vec3(.65,.75,.85));
 float dif=max(dot(n,L),0.),spec=pow(max(dot(reflect(rd,n),L),0.),20.),rim=pow(1.-max(dot(n,-rd),0.),2.5);
 if(id<.5){vec3 g=q;g.xz=r2(uTime*.35)*g.xz;float land=smoothstep(.48,.56,noise(g*2.4+3.)*.7+noise(g*5.)*.3);dif*=.38+.62*land;}
 if(id>1.5&&id<2.5&&q.z>.07&&abs(q.x)<.4&&abs(q.y)<.84)dif*=.3+.7*step(-.16,q.x)*step(dot(vec2(q.x-.05,abs(q.y-.02)),vec2(.5,.866)),.1);
 return clamp(.07+dif*.78+spec*.55+rim*.28,0.,1.);}
void main(){vec2 uv=(gl_FragCoord.xy-uGrid*uCenter)/(min(uGrid.x,uGrid.y)*.5*uScale);
 float a=shade(uv,uA,uImgA,uFitA,uSxA,uMirA);float b=shade(uv,uB,uImgB,uFitB,uSxB,uMirB);gl_FragColor=vec4(mix(a,b,uBlend),b,0.,1.);}`;
  const FS2 = `precision highp float;
uniform sampler2D uL;uniform vec2 uGrid,uMouse;uniform float uCell,uMix,uAcc,uTime,uAlpha,uSweep;uniform vec3 uBg,uInk,uAccC;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec2 fc=gl_FragCoord.xy;vec2 cell=floor(fc/uCell);vec2 L=texture2D(uL,(cell+.5)/uGrid).rg;
 float st=h(cell)*(.5-.38*uSweep)+(cell.x/uGrid.x)*(.3+.6*uSweep);float p=clamp((uMix-st*.75)/.25,0.,1.);
 float lum=p<.5?L.r*(1.-p*2.):L.g*(p*2.-1.);
 lum*=.9+.1*sin(uTime*2.2+cell.x*.17+cell.y*.11);
 float md=distance(fc,uMouse);lum*=1.+.9*exp(-md*md/(uCell*uCell*70.));
 float r=sqrt(clamp(lum,0.,1.25))*uCell*.53;float d=distance(fc,(cell+.5)*uCell);
 float a=clamp(r-d+.6,0.,1.)*step(.03,lum);
 vec3 ink=h(cell+7.3)<uAcc?uAccC:uInk;gl_FragColor=vec4(mix(uBg,ink,a),uAlpha);}`;

  let gl, glc, P1, P2, buf, fbo, ftex, fsize = '', ok = true;
  const texCache = new Map();
  function sh(t, s) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  function prog(fs) { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); p.u = {}; return p; }
  function U(p, n) { return p.u[n] ?? (p.u[n] = gl.getUniformLocation(p, n)); }
  function init() {
    if (gl || !ok) return ok;
    try {
      glc = document.createElement('canvas'); gl = glc.getContext('webgl', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
      if (!gl) throw new Error('no webgl');
      P1 = prog(FS1); P2 = prog(FS2);
      buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      ftex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, ftex);
      [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST));
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
      fbo = gl.createFramebuffer();
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    } catch (e) { ok = false; console.warn('점 그림을 그릴 수 없어 기본 그림으로 보여 줍니다', e); }
    return ok;
  }
  function tex(img) {
    if (!img) return null; if (texCache.has(img)) return texCache.get(img);
    if (!img.complete || !img.naturalWidth) return null;
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    texCache.set(img, t); return t;
  }
  const fitOf = img => { if (!img || !img.naturalWidth) return [1, 1]; const a = img.naturalWidth / img.naturalHeight; return a > 1 ? [1, 1 / a] : [a, 1]; };

  function draw(v, now) {
    const c = v.canvas, dpr = Math.min(LOW ? 1 : 1.5, devicePixelRatio || 1);
    const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
    if (!w || !h) return;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    if (glc.width < w || glc.height < h) { glc.width = Math.max(glc.width, w); glc.height = Math.max(glc.height, h); }
    const cell = v.o.cell * dpr * (c.clientWidth < 600 ? .8 : 1), gx = Math.ceil(w / cell), gy = Math.ceil(h / cell), key = gx + 'x' + gy;
    gl.bindTexture(gl.TEXTURE_2D, ftex);
    if (key !== fsize) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gx, gy, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); fsize = key; }
    const s = v.state(now), A = v.o.scenes[s.a], B = v.o.scenes[s.b];
    // 1단계: 장면 밝기를 칸마다 계산
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ftex, 0);
    gl.viewport(0, 0, gx, gy); gl.useProgram(P1); bindQuad(P1);
    const ia = A.img ? tex(A.img) : null, ib = B.img ? tex(B.img) : null;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ia); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, ib); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(U(P1, 'uImgA'), 1); gl.uniform1i(U(P1, 'uImgB'), 2);
    gl.uniform2fv(U(P1, 'uFitA'), fitOf(A.img)); gl.uniform2fv(U(P1, 'uFitB'), fitOf(B.img));
    gl.uniform1f(U(P1, 'uSxA'), s.sxA || 1); gl.uniform1f(U(P1, 'uSxB'), s.sxB || 1); gl.uniform1f(U(P1, 'uMirA'), A.mirror ? 1 : 0); gl.uniform1f(U(P1, 'uMirB'), B.mirror ? 1 : 0); gl.uniform1f(U(P1, 'uBlend'), s.blend || 0);
    gl.uniform2f(U(P1, 'uGrid'), gx, gy);
    const ctr = (c.clientWidth < 768 && v.o.centerM) || v.o.center;
    gl.uniform2f(U(P1, 'uCenter'), ctr[0], 1 - ctr[1]);
    gl.uniform1f(U(P1, 'uScale'), ((c.clientWidth < 768 && v.o.scaleM) || v.o.scale) * (s.zoom || 1));
    gl.uniform1f(U(P1, 'uA'), A.img && ia ? 10 : (A.img ? 99 : ID[A.shape])); gl.uniform1f(U(P1, 'uB'), B.img && ib ? 10 : (B.img ? 99 : ID[B.shape]));
    gl.uniform1f(U(P1, 'uTime'), now / 1000);
    gl.uniform2f(U(P1, 'uRot'), Math.sin(now / 1000 * .55 + v.seed) * .62 + v.mx * .8, .22 + Math.sin(now / 1000 * .37 + v.seed) * .12 + v.my * .5);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // 2단계: 밝기를 점 크기로
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(P2); bindQuad(P2);
    gl.bindTexture(gl.TEXTURE_2D, ftex); gl.uniform1i(U(P2, 'uL'), 0);
    gl.uniform2f(U(P2, 'uGrid'), gx, gy); gl.uniform1f(U(P2, 'uCell'), cell); gl.uniform1f(U(P2, 'uMix'), s.mix);
    gl.uniform1f(U(P2, 'uTime'), now / 1000); gl.uniform1f(U(P2, 'uAlpha'), 1); gl.uniform1f(U(P2, 'uSweep'), v.o.sweep || 0);
    gl.uniform3fv(U(P2, 'uBg'), s.bg); gl.uniform3fv(U(P2, 'uInk'), s.ink); gl.uniform3fv(U(P2, 'uAccC'), s.acc); gl.uniform1f(U(P2, 'uAcc'), s.rate);
    gl.uniform2f(U(P2, 'uMouse'), v.px * dpr, h - v.py * dpr);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    v.ctx.drawImage(glc, 0, glc.height - h, w, h, 0, 0, w, h);
  }
  function bindQuad(p) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); const l = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); }

  /* 마우스 */
  const ptr = { x: -1e4, y: -1e4 };
  addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { ptr.x = ptr.y = -1e4; });

  const views = new Set(); let raf = 0;
  const LOW = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const lerp = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  let fr = 0;
  function loop(now) {
    raf = 0; let any = false;
    if (LOW && (fr++ & 1)) { raf = requestAnimationFrame(loop); return; }  // 휴대폰은 1초에 30번만 그림
    for (const v of views) if (v.on) {
      const r = v.canvas.getBoundingClientRect();
      v.px = ptr.x - r.left; v.py = ptr.y - r.top;
      const inside = v.px > -80 && v.py > -80 && v.px < r.width + 80 && v.py < r.height + 80;
      const tx = inside ? (v.px / r.width - .5) : 0, ty = inside ? (v.py / r.height - .5) : 0;
      v.mx += (tx - v.mx) * .05; v.my += (ty - v.my) * .05;
      if (!inside) { v.px = v.py = -1e4; }
      draw(v, now); any = true;
    }
    if (any && !still) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

  function view(canvas, opt) {
    const o = Object.assign({ scenes: [{ shape: 'globe', tone: 'dark' }], hold: 2600, dur: 1300, cell: 9, center: [.5, .5], scale: .78, auto: true, onScene: null }, opt);
    o.scenes = o.scenes.map(sc => Object.assign({}, TONE[sc.tone || 'dark'], sc));
    const v = { ang: 0, ta: 0, ma: 0, mb: 0, mm: 0, seed: Math.random() * 6, canvas, o, ctx: canvas.getContext('2d'), on: false, mx: 0, my: 0, px: -1e4, py: -1e4, cur: 0, nxt: 0, t0: 0 };
    if (!init()) { canvas.classList.add('ht-off'); return { go() {}, next() {}, el: canvas }; }
    o.scenes.forEach(sc => sc.img && !sc.img.complete && sc.img.addEventListener('load', kick));
    v.state = now => {
      if (o.turn) {  // 정면→옆→뒤→반대 옆→정면: 몸 폭이 좁아졌다 넓어지며 도는 것처럼
        v.ang += (v.ta - v.ang) * .09; if (Math.abs(v.ta - v.ang) > .05) kick();
        const n = o.scenes.length, seg = 360 / n, th = ((v.ang % 360) + 360) % 360, k = Math.floor(th / seg) % n, f = (th - k * seg) / seg;
        const A = o.scenes[k], sm = x => x * x * (3 - 2 * x);
        return { a: k, b: (k + 1) % n, mix: 0, blend: sm(Math.min(1, Math.max(0, (f - .28) / .44))), sxA: .35 + .65 * Math.cos(f * Math.PI / 2), sxB: .35 + .65 * Math.sin(f * Math.PI / 2), bg: hex(A.bg), ink: hex(A.ink), acc: hex(A.acc), rate: A.rate };
      }
      if (o.manual) { const A = o.scenes[v.ma], B = o.scenes[v.mb], ct = v.mm; return { a: v.ma, b: v.mb, mix: v.mm, bg: lerp(hex(A.bg), hex(B.bg), ct), ink: lerp(hex(A.ink), hex(B.ink), ct), acc: lerp(hex(A.acc), hex(B.acc), ct), rate: A.rate + (B.rate - A.rate) * ct }; }
      let k = o.scenes.length < 2 ? 1 : (now - v.t0) / o.dur;
      if (k >= 1 && v.cur !== v.nxt) { v.cur = v.nxt; o.onScene && o.onScene(v.cur, o.scenes[v.cur]); }
      if (o.auto && !still && o.scenes.length > 1 && k >= 1 + o.hold / o.dur) { go((v.cur + 1) % o.scenes.length, now); k = 0; }
      const m = v.cur === v.nxt ? 0 : ease(Math.min(1, Math.max(0, k)));
      const A = o.scenes[v.cur], B = o.scenes[v.nxt], ct = Math.min(1, Math.max(0, (m - .25) / .5));
      return { a: v.cur, b: v.nxt, mix: m, bg: lerp(hex(A.bg), hex(B.bg), ct), ink: lerp(hex(A.ink), hex(B.ink), ct), acc: lerp(hex(A.acc), hex(B.acc), ct), rate: A.rate + (B.rate - A.rate) * ct, zoom: 1 };
    };
    function go(i, now) {
      now = now || performance.now();
      if (i === v.cur && v.cur === v.nxt) return;
      if (v.cur !== v.nxt) v.cur = v.nxt;
      v.nxt = i; v.t0 = now;
      o.onStart && o.onStart(i, o.scenes[i]);
      kick();
    }
    views.add(v);
    new IntersectionObserver(es => es.forEach(e => { v.on = e.isIntersecting; if (v.on) { if (!v.t0) { v.t0 = performance.now(); o.onScene && o.onScene(0, o.scenes[0]); o.onStart && o.onStart(0, o.scenes[0]); } kick(); } }), { rootMargin: '100px' }).observe(canvas);
    addEventListener('resize', kick);
    return { turnTo(d) { v.ta = d; kick(); }, scrub(a, b, m) { v.ma = a; v.mb = b; v.mm = m; kick(); }, go: i => go(i), next: () => go((v.nxt + 1) % o.scenes.length), el: canvas, get index() { return v.nxt; } };
  }
  return { view, TONE };
})();
