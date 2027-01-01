import { FACE_H, FACE_W, drawFace, moods, type Face, type Mood } from "@/components/home/face";

/**
 * Paper on a mat, in WebGL, no library. Every sheet is one grid of points; the shader bends it, folds it into facets when it is
 * crushed, and rips it along a ragged line with the fibres showing. Units: a page is 1 wide, and z points at you.
 */
const NX = 44, NY = 62, H = 1.4142;
const COMMON = `precision highp float;
uniform float uCrush,uSeed,uCrease;
float tri(float x){return abs(fract(x)*2.-1.);}
float folds(vec2 p){float h=0.,a=1.;vec2 q=p*1.15+uSeed;for(int i=0;i<5;i++){float t=float(i)*2.399+uSeed;vec2 d=vec2(cos(t),sin(t));h+=a*tri(dot(q,d)*(.9+float(i)*.62)+float(i)*.37);a*=.68;}return h*.36;}
float line(float x){float s=uSeed*17.;return .588+.010*sin(x*21.+s)+.008*sin(x*47.+s*2.)+.006*sin(x*113.+s*3.)+.0035*sin(x*271.+s);}`;
const VERT = `${COMMON}
attribute vec2 aUv;uniform vec2 uView,uPos;uniform float uZ,uTurn,uSize,uShadow,uRip,uLift,uSide;uniform vec2 uPull,uTilt,uJit;varying vec2 vUv;varying vec3 vP;varying float vH;
void main(){vUv=aUv;vec2 p=(aUv-.5)*vec2(1.,-${H});float z=0.;
 if(uSide>0.){float tip=mix(-.62,.62,uRip),w=smoothstep(tip+.16,tip-.22,p.x);float a=-.30*uRip*w;vec2 c=vec2(tip,line(aUv.x));vec2 q=p-c;p=c+mat2(cos(a),sin(a),-sin(a),cos(a))*q;p.y-=.05*w*uRip;z+=.10*w*uRip*(1.-smoothstep(-.7,.6,p.y)*.4)+.05*sin(3.14*clamp((p.x-tip)*2.+.5,0.,1.))*uRip;}
 float pull=length(uPull);if(pull>.001){vec2 d=uPull/pull;float s=dot(p,d)+.18;float bend=max(0.,s);z+=pull*bend*bend*.62;p-=d*bend*bend*pull*.12;}
 float h=folds(p);vH=h;
 if(uCrush>0.){float c1=smoothstep(0.,.55,uCrush),c2=smoothstep(.38,1.,uCrush);vec2 g=vec2(folds(p+vec2(.31,0.))-h,folds(p+vec2(0.,.31))-h);vec3 flat3=vec3(p*(1.-c1*.42)-g*c1*.30,z+(h-.45)*c1*.55);float lon=p.x*5.6,lat=p.y*2.05;float r=.34+.17*(h-.5)+.03*tri(lon*1.7+uSeed);vec3 ball=vec3(cos(lat)*sin(lon),sin(lat),cos(lat)*cos(lon))*r;ball.z+=.12;vec3 q=mix(flat3,ball,c2);p=q.xy;z=q.z;}
 else z+=(h-.5)*uCrease*.045;
 z+=dot(p,uTilt);p*=uSize;z*=uSize;float a=uTurn;p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;z=max(z,-.02)+uZ+uLift;
 vP=vec3(p,z);p+=uPos;
 if(uShadow>0.){float k=max(z,0.)+.012;p+=vec2(.34,-.55)*k+uJit*(k*.55+.006);z=0.;}
 float persp=1./(1.-z*.34);gl_Position=vec4(p*persp/uView,-z*.2+(uShadow>0.?.09:0.),1.);}`;
const FRAG = `#extension GL_OES_standard_derivatives : enable
${COMMON}
uniform sampler2D uPage,uFace;uniform vec4 uBox;uniform float uShadow,uSide,uFaceOn,uRipped,uDim;varying vec2 vUv;varying vec3 vP;varying float vH;
void main(){float y=(.5-vUv.y)*${H},l=line(vUv.x),d=l-y;if(uSide>0.&&d<0.)discard;if(uSide<0.&&d>0.)discard;
 if(uShadow>0.){gl_FragColor=vec4(0.,.02,.01,uShadow);return;}
 vec3 col=texture2D(uPage,vUv).rgb;
 if(uFaceOn>0.){vec2 f=(vUv-uBox.xy)/uBox.zw;if(f.x>0.&&f.y>0.&&f.x<1.&&f.y<1.){vec4 t=texture2D(uFace,f);col=mix(col,t.rgb/max(t.a,.001),t.a*uFaceOn);}}
 float fringe=.011+.006*sin(vUv.x*140.+uSeed*9.)+.004*sin(vUv.x*371.);if(uSide!=0.&&uRipped>.0&&abs(d)<fringe)col=vec3(.985,.98,.965)-.05*fract(sin(dot(floor(vUv*900.),vec2(12.9,78.2)))*43758.5);
 vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));if(n.z<0.&&uCrush<.02)n=-n;if(!gl_FrontFacing)col=mix(col,vec3(.93,.93,.915),.82);
 float cr=max(uCrease,smoothstep(0.,.3,uCrush));if(cr>0.){vec2 p=(vUv-.5)*vec2(1.,-${H});float e=.006;vec2 g=vec2(folds(p+vec2(e,0.))-folds(p-vec2(e,0.)),folds(p+vec2(0.,e))-folds(p-vec2(0.,e)))/e;float k=length(dFdx(g))+length(dFdy(g));n=normalize(n+vec3(-g*mix(.045,.1,uCrush)*cr*(1.-uCrush*.8),0.));col*=1.-min(.26,k*.12)*cr;}
 float lit=dot(abs(n.z)<.001?vec3(0.,0.,1.):n,normalize(vec3(-.42,.62,.95)));float base=.795;float s=1.+(lit-base)*(uCrush>.02?.95:1.15);col*=clamp(s,uCrush>.02?.42:.74,1.12);col*=1.-uCrush*.26*(1.-vH);
 gl_FragColor=vec4(min(col,1.)*uDim,1.);}`;

type Sheet = { page: WebGLTexture | null; seed: number; x: number; y: number; z: number; turn: number; size: number; crush: number; crease: number; pullX: number; pullY: number; tiltX: number; tiltY: number; lift: number; rip: number; side: number; ripped: number; face: number; box: [number, number, number, number] };
const sheet = (extra: Partial<Sheet> = {}): Sheet => ({ page: null, seed: 1.3, x: 0, y: 0, z: 0, turn: 0, size: 1, crush: 0, crease: 0, pullX: 0, pullY: 0, tiltX: 0, tiltY: 0, lift: 0, rip: 0, side: 0, ripped: 0, face: 0, box: [.08, .2, .84, .35], ...extra });
const ease = (t: number) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, out = (t: number) => 1 - (1 - t) ** 3;

export type Paper = ReturnType<typeof makePaper>;
/** Returns null when the browser has no WebGL; the page then shows its plain picture and everything still works. */
export function makePaper(canvas: HTMLCanvasElement, calm: boolean) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" }); if (!gl || !gl.getExtension("OES_standard_derivatives")) return null;
  const compile = (type: number, source: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, source); gl.compileShader(s); return s; };
  const program = gl.createProgram()!; gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(program)); return null; } gl.useProgram(program);
  const spots = new Map<string, WebGLUniformLocation | null>(), at = (name: string) => { if (!spots.has(name)) spots.set(name, gl.getUniformLocation(program, name)); return spots.get(name)!; };
  const points: number[] = [], index: number[] = []; for (let y = 0; y <= NY; y++) for (let x = 0; x <= NX; x++) points.push(x / NX, y / NY); for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const a = y * (NX + 1) + x, b = a + NX + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW); const a = gl.getAttribLocation(program, "aUv"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  gl.uniform1i(at("uPage"), 0); gl.uniform1i(at("uFace"), 1); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  const texture = (source: TexImageSource, old?: WebGLTexture | null) => { const t = old ?? gl.createTexture()!; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const faceCanvas = document.createElement("canvas"); faceCanvas.width = FACE_W; faceCanvas.height = FACE_H; const pen = faceCanvas.getContext("2d")!; const faceTexture = gl.createTexture()!;
  const blank = document.createElement("canvas"); blank.width = blank.height = 4; const bc = blank.getContext("2d")!; bc.fillStyle = "#fff"; bc.fillRect(0, 0, 4, 4); const white = texture(blank);

  let top = sheet({ face: 1, turn: -.035 }), under = sheet({ seed: 2.2, turn: .012, x: .012, y: -.008 }), left = 1, scraps: Sheet[] = [], stubs: Sheet[] = [], halfW = 1, halfH = 1, centre = 0, middle = 0; let raf = 0, live = true, seen = true, dirty = 4;
  const face: Face = { ...moods.smug }; let mood: Mood = "smug", moodUntil = 0, rest: Mood = "smug", lookX = .4, lookY = .1, toX = .4, toY = .1, blinkAt = 1800, seedNo = 3; const jobs = new Set<(now: number) => boolean>(); let pull: { x: number; y: number } | null = null;
  const wake = (frames = 30) => { dirty = Math.max(dirty, frames); if (!raf && live && seen) raf = requestAnimationFrame(tick); };
  /** Runs `step(0..1)` over `ms`. Calm visitors get the end at once. */
  const over = (ms: number, step: (t: number) => void) => new Promise<void>(done => { if (calm) { step(1); wake(); done(); return; } const start = performance.now(); jobs.add(now => { const t = Math.min(1, (now - start) / ms); step(t); if (t >= 1) done(); return t < 1; }); wake(); });

  function draw(s: Sheet, shadow = 0, jx = 0, jy = 0) {
    gl!.uniform2f(at("uPos"), s.x + centre, s.y + middle); gl!.uniform1f(at("uZ"), s.z); gl!.uniform1f(at("uTurn"), s.turn); gl!.uniform1f(at("uSize"), s.size); gl!.uniform1f(at("uCrush"), s.crush); gl!.uniform1f(at("uCrease"), s.crease); gl!.uniform1f(at("uSeed"), s.seed); gl!.uniform2f(at("uPull"), s.pullX, s.pullY); gl!.uniform2f(at("uTilt"), s.tiltX, s.tiltY); gl!.uniform1f(at("uLift"), s.lift); gl!.uniform1f(at("uRip"), s.rip); gl!.uniform1f(at("uSide"), s.side); gl!.uniform1f(at("uRipped"), s.ripped); gl!.uniform1f(at("uShadow"), shadow); gl!.uniform2f(at("uJit"), jx, jy); gl!.uniform1f(at("uFaceOn"), s.face); gl!.uniform4f(at("uBox"), ...s.box); gl!.uniform1f(at("uDim"), 1);
    gl!.activeTexture(gl!.TEXTURE0); gl!.bindTexture(gl!.TEXTURE_2D, s.page ?? white); gl!.drawElements(gl!.TRIANGLES, index.length, gl!.UNSIGNED_SHORT, 0);
  }
  function tick(now: number) {
    raf = 0; if (!live) return; for (const job of jobs) if (!job(now)) jobs.delete(job);
    const target = moods[now < moodUntil ? mood : rest]; let moving = false; for (const k of Object.keys(face) as (keyof Face)[]) { const d = target[k] - face[k]; if (Math.abs(d) > .004) { face[k] += d * (calm ? 1 : .2); moving = true; } }
    if (Math.abs(toX - lookX) + Math.abs(toY - lookY) > .01) { lookX += (toX - lookX) * .16; lookY += (toY - lookY) * .16; moving = true; }
    let blink = 0; if (!calm && now > blinkAt) { const t = (now - blinkAt) / 190; if (t < 1) { blink = Math.sin(t * Math.PI); moving = true; } else blinkAt = now + 1900 + Math.random() * 3600; }
    // the corner follows the hand and springs back
    const px = pull ? pull.x : 0, py = pull ? pull.y : 0; if (Math.abs(px - top.pullX) + Math.abs(py - top.pullY) > .002) { top.pullX += (px - top.pullX) * .24; top.pullY += (py - top.pullY) * .24; moving = true; } else { top.pullX = px; top.pullY = py; }
    if (moving || jobs.size || pull) dirty = Math.max(dirty, 3);
    if (dirty > 0) { dirty--; paint(blink); }
    if (seen) { if (dirty > 0 || jobs.size) raf = requestAnimationFrame(tick); else if (!calm) window.setTimeout(() => { if (!raf && live && seen) raf = requestAnimationFrame(tick); }, Math.max(60, Math.min(400, blinkAt - now))); }
  }
  function paint(blink: number) {
    drawFace(pen, face, lookX, lookY, blink); gl!.activeTexture(gl!.TEXTURE1); gl!.bindTexture(gl!.TEXTURE_2D, faceTexture); gl!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, faceCanvas); gl!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE); gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE); gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
    gl!.viewport(0, 0, canvas.width, canvas.height); gl!.clearColor(0, 0, 0, 0); gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT); gl!.uniform2f(at("uView"), halfW, halfH);
    const all = [...scraps, ...(left > 1 ? [under] : []), top, ...stubs];
    for (const s of all) { // each sheet drops its shadow on whatever is already there
      gl!.enable(gl!.BLEND); gl!.blendFuncSeparate(gl!.SRC_ALPHA, gl!.ONE_MINUS_SRC_ALPHA, gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA); gl!.disable(gl!.DEPTH_TEST); const n = 7; for (let i = 0; i < n; i++) { const t = i * 2.4; draw(s, .055, Math.cos(t) * Math.sqrt(i / n), Math.sin(t) * Math.sqrt(i / n)); } gl!.disable(gl!.BLEND); gl!.enable(gl!.DEPTH_TEST); gl!.clear(gl!.DEPTH_BUFFER_BIT); draw(s);
    }
  }
  function fit() { const box = canvas.getBoundingClientRect(), ratio = Math.min(2, window.devicePixelRatio || 1), w = Math.round(box.width * ratio), h = Math.round(box.height * ratio); if (!w || !h) return; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } const narrow = w / h < 1.15, tall = Math.max(H * (narrow ? 1.27 : 1.12), 1.18 * h / w); halfH = tall / 2; halfW = halfH * w / h; centre = narrow ? 0 : -.1; middle = narrow ? -.115 : 0; for (const [i, s] of scraps.entries()) park(s, i); wake(); }
  /** Torn pages lie beside the pile if there is room, or peek in from the edge if there isn't. */
  function park(s: Sheet, i: number) { const wide = halfW > 1.15, side = i % 2 ? -1 : 1; s.x = wide ? side * (.86 + (i >> 1) * .10) : side * Math.min(halfW + .06, .72); s.y = wide ? -.16 + (i >> 1) * .22 - i * .03 : -.36 + (i >> 1) * .2; s.turn = side * (.22 + i * .07); s.size = wide ? .56 : .42; s.z = 0; }
  const watcher = new ResizeObserver(fit); watcher.observe(canvas); const sight = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }); sight.observe(canvas); fit();
  canvas.addEventListener("webglcontextlost", event => { event.preventDefault(); live = false; canvas.classList.add("is-lost"); }, { once: true });

  return {
    /** What the top page and the one below look like, and how many there are. */
    pages(first: TexImageSource, second: TexImageSource | null, count: number, box?: Sheet["box"]) { top.page = texture(first, top.page === white ? null : top.page); under.page = second ? texture(second, under.page === white ? null : under.page) : white; left = count; if (box) top.box = box; wake(); },
    redraw(first: TexImageSource) { top.page = texture(first, top.page); wake(4); },
    feel(next: Mood, ms = 1400) { mood = next; moodUntil = performance.now() + ms; wake(); }, settle(next: Mood) { rest = next; wake(); },
    look(x: number, y: number) { toX = Math.max(-1, Math.min(1, x)); toY = Math.max(-1, Math.min(1, y)); wake(3); },
    pull(to: { x: number; y: number } | null) { pull = to; wake(); }, get pulled() { return Math.hypot(top.pullX, top.pullY); },
    /** Where on the page a point of the canvas is, 0 to 1 from the top left. */
    where(px: number, py: number) { const b = canvas.getBoundingClientRect(), x = ((px - b.left) / b.width * 2 - 1) * halfW - centre - top.x, y = (1 - (py - b.top) / b.height * 2) * halfH - middle - top.y, c = Math.cos(-top.turn), s = Math.sin(-top.turn); return { x: x * c - y * s + .5, y: .5 - (x * s + y * c) / H }; },
    async flat(on: boolean) { const from = top.turn, to = on ? 0 : -.035; await over(200, t => { top.turn = from + (to - from) * ease(t); }); },
    shake(much = 1) { return over(320, t => { const k = Math.sin(t * 38) * (1 - t) * .018 * much; top.x = k; top.y = -k * .6; top.lift = Math.max(0, Math.sin(t * Math.PI) * .03 * much); }).then(() => { top.x = top.y = top.lift = 0; }); },
    /** The page comes off along a ragged line, flies aside, and leaves a strip behind. */
    async tear() {
      const seed = 1 + (seedNo++ * .731) % 5, gone = top, box = top.box; gone.seed = seed; gone.side = 1; gone.ripped = 1; const stub = sheet({ page: gone.page, seed, side: -1, ripped: 1, turn: gone.turn, x: gone.x, y: gone.y, crease: gone.crease }); stubs.push(stub); const lift = { x: gone.pullX, y: gone.pullY }; pull = null;
      await over(460, t => { gone.rip = ease(t); gone.pullX = lift.x * (1 - t); gone.pullY = lift.y * (1 - t); });
      const from = { ...gone }; const end = sheet(); park(end, scraps.length); scraps.push(gone); top = sheet({ page: under.page, turn: under.turn, face: 1, seed: seed + 1, box: [.08, .63, .84, .35], x: under.x, y: under.y }); under = sheet({ seed: seed + 2, turn: .012, x: .012, y: -.008 }); left--; gone.face = 1;
      await over(620, t => { const e = ease(t); gone.x = from.x + (end.x - from.x) * e; gone.y = from.y + (end.y - from.y) * e; gone.turn = from.turn + (end.turn - from.turn) * e; gone.size = 1 + (end.size - 1) * e; gone.lift = Math.sin(t * Math.PI) * .5; gone.rip = 1 - e; gone.tiltX = Math.sin(t * Math.PI) * .5; }); gone.tiltX = gone.lift = 0;
      if (stubs.length > 3) stubs.shift(); if (scraps.length > 4) scraps.shift(); return box;
    },
    /** Scraps come back onto the pile. */
    async gather() { const old = scraps.map(s => ({ ...s })); await over(480, t => { const e = ease(t); scraps.forEach((s, i) => { s.x = old[i].x * (1 - e); s.y = old[i].y * (1 - e); s.turn = old[i].turn * (1 - e); s.size = old[i].size + (1 - old[i].size) * e; s.lift = Math.sin(t * Math.PI) * .22; }); }); scraps = []; stubs = []; wake(); },
    crushTo(amount: number) { top.crush = amount; top.lift = amount * .12; wake(4); }, get crushed() { return top.crush; },
    async crush() { const from = top.crush; top.seed = 1 + (seedNo++ * .731) % 5; await over(from > .8 ? 120 : 620, t => { top.crush = from + (1 - from) * out(t); top.lift = top.crush * .12; top.turn = -.035 + t * .3; }); },
    async uncrush() { await over(120, () => undefined); await over(760, t => { const e = out(t); top.crush = Math.max(0, 1 - e * 1.02); top.lift = top.crush * .12; top.turn = .265 - .3 * e; top.crease = e; }); top.crush = 0; top.lift = 0; top.turn = -.035; wake(); },
    get creased() { return top.crease; }, crease(v: number) { top.crease = v; wake(); }, clear() { scraps = []; stubs = []; top.crease = 0; wake(); },
    end() { live = false; cancelAnimationFrame(raf); watcher.disconnect(); sight.disconnect(); gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
