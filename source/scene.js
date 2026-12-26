import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x,y,z=0) => new THREE.Vector3(x,y,z);
const rnd = (() => { let s = 7; return () => (s = (s*16807) % 2147483647) / 2147483647; })();

export function createScene(canvas, { mobile, still }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 1, 10, 40000);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  const key = new THREE.DirectionalLight(0xfff0e6, 2); key.position.set(3,4,5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xff8fa0, 1.6); rim.position.set(-5,1,-2); scene.add(rim);

  const std = (color, metalness, roughness, extra) => new THREE.MeshPhysicalMaterial({ color, metalness, roughness, ...extra });
  const steel = std(0xd9d4d2, 1, .22), gold = std(0xd9a47c, 1, .28), dark = std(0x2a151f, .2, .3, { clearcoat: 1 });
  const mesh = (g, m, x=0, y=0, z=0) => { const o = new THREE.Mesh(g, m); o.position.set(x,y,z); return o; };

  /* ---------- scissors: two mirrored halves around the pivot ---------- */
  function scissors() {
    const root = new THREE.Group();
    const half = (side) => {
      const g = new THREE.Group();
      const s = new THREE.Shape();
      s.moveTo(-.09,-.1); s.lineTo(.12,-.05); s.quadraticCurveTo(.11,.9,0,1.65); s.quadraticCurveTo(-.07,.9,-.09,-.1);
      const blade = new THREE.ExtrudeGeometry(s, { depth:.025, bevelEnabled:true, bevelSize:.02, bevelThickness:.025, bevelSegments:3, curveSegments:24 });
      g.add(mesh(blade, steel));
      const shank = new THREE.CatmullRomCurve3([V(0,0), V(-.08,-.35), V(-.27,-.66), V(-.36,-.85)]);
      g.add(mesh(new THREE.TubeGeometry(shank, 32, .055, 12), steel));
      const ring = mesh(new THREE.TorusGeometry(.24,.052,16,48), gold, -.43,-1.09,0); ring.scale.y = 1.15; ring.rotation.z = -.35; g.add(ring);
      g.scale.x = side; g.position.z = side * .035;
      return g;
    };
    const a = half(1), b = half(-1);
    const screw = mesh(new THREE.CylinderGeometry(.075,.075,.2,32), gold); screw.rotation.x = Math.PI/2;
    root.add(a, b, screw);
    root.userData.open = (v) => { a.rotation.z = v; b.rotation.z = -v; };
    root.userData.open(.3);
    return root;
  }

  /* ---------- hair: merged tubes, waved in the vertex shader ---------- */
  const time = { value: 0 };
  const colA = { value: new THREE.Color('#4a0f22') }, colB = { value: new THREE.Color('#d8617a') };
  function hair(count, radius) {
    const parts = [];
    for (let i = 0; i < count; i++) {
      const ang = rnd()*Math.PI*2, r = Math.sqrt(rnd())*radius, ph = rnd()*.5, len = .85 + rnd()*.3;
      const pts = [];
      for (let k = 0; k <= 9; k++) {
        const t = k/9, spread = .22 + Math.sin(t*Math.PI)*.75 + t*t*.45;
        const tw = ang + t*2.4;
        pts.push(V(Math.cos(tw)*r*spread + Math.sin(t*6.2 + ph*.5)*.5*(.2+t*.8) - .05,
                   1.55 - t*3.1*len,
                   Math.sin(tw)*r*spread + Math.cos(t*5 + ph)*.3*t));
      }
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), mobile ? 48 : 80, (.0045 + rnd()*.006) * (mobile ? 1.7 : 1), mobile ? 3 : 4);
      const n = g.attributes.position.count, seed = new Float32Array(n).fill(rnd());
      g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
      parts.push(g);
    }
    const mat = new THREE.ShaderMaterial({
      uniforms: { time, colA, colB },
      vertexShader: `attribute float seed; uniform float time; varying vec3 vN; varying vec2 vU; varying float vS;
        void main(){ vec3 p = position; float t = uv.x;
          p.x += sin(time*1.1 + t*6. + seed*2.)*.09*t*t; p.z += cos(time*.8 + t*5. + seed*3.)*.07*t*t;
          vN = normalize(normalMatrix*normal); vU = uv; vS = seed;
          gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform vec3 colA, colB; varying vec3 vN; varying vec2 vU; varying float vS;
        void main(){ vec3 n = normalize(vN);
          float d = max(dot(n, normalize(vec3(.4,.5,.8))),0.);
          float shine = exp(-pow((vU.x - .34 - n.y*.12 - vS*.05)*9.,2.)) + .5*exp(-pow((vU.x - .72 - n.y*.1)*12.,2.));
          vec3 c = mix(colA, colB, clamp(d*.75 + vS*.4 - .1, 0., 1.)) + shine*(colB*.8+.15)*d;
          c *= smoothstep(1.02,.8,vU.x)*.3+.7;
          gl_FragColor = vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    });
    return new THREE.Mesh(mergeGeometries(parts), mat);
  }

  /* ---------- packaging: lathe bodies + label textures drawn on canvas ---------- */
  function label(title, sub, bg, fg) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
    const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0,0,1024,512);
    x.strokeStyle = fg; x.lineWidth = 2;
    for (let i = 0; i < 26; i++) { x.globalAlpha = .28; x.beginPath(); for (let k = 0; k <= 60; k++) { const px = k*1024/60, py = 392 + i*4 + Math.sin(k*.22 + i*.13)*22; k ? x.lineTo(px,py) : x.moveTo(px,py); } x.stroke(); }
    x.globalAlpha = 1; x.fillStyle = fg; x.textAlign = 'center';
    x.font = '96px prata, serif'; x.fillText('прядь', 512, 170);
    x.font = '600 34px manrope, sans-serif'; x.fillText(title, 512, 250);
    x.font = '400 28px manrope, sans-serif'; x.fillText(sub, 512, 300);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  const lathe = (pts, m) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 56), m);
  const wrapLabel = (r, h, y, tex) => { const o = mesh(new THREE.CylinderGeometry(r,r,h,56,1,true,-Math.PI,Math.PI*2), std(0xffffff,0,.5,{map:tex}), 0, y, 0); return o; };

  function kit() {
    const root = new THREE.Group();
    // shampoo with pump
    const bottle = new THREE.Group(), pump = new THREE.Group();
    bottle.add(lathe([[0,-1],[.36,-1],[.42,-.94],[.42,.52],[.38,.68],[.17,.8],[.15,.92],[0,.92]], std(0x6d2038,.15,.22,{clearcoat:1})));
    bottle.add(wrapLabel(.424,.95,-.22,label('ШАМПУНЬ-ОСНОВА','для окрашенных волос · 300 мл','#efe3da','#3a1424')));
    pump.add(mesh(new THREE.CylinderGeometry(.19,.19,.16,40), gold, 0,.98,0), mesh(new THREE.CylinderGeometry(.05,.05,.3,20), steel, 0,1.19,0),
      mesh(new THREE.CylinderGeometry(.11,.12,.12,32), gold, 0,1.38,0));
    const spout = mesh(new THREE.CylinderGeometry(.035,.05,.36,16), gold, .2,1.39,0); spout.rotation.z = Math.PI/2; pump.add(spout);
    bottle.add(pump);
    // jar with lid
    const jar = new THREE.Group(), lid = new THREE.Group();
    jar.add(lathe([[0,-.42],[.5,-.42],[.56,-.36],[.56,.26],[.5,.32],[0,.32]], std(0xe8d8cc,0,.18,{clearcoat:1})));
    jar.add(wrapLabel(.564,.44,-.05,label('МАСКА «ПЛОТНОСТЬ»','200 мл','#b7695e','#fff6ef')));
    lid.add(lathe([[0,.34],[.56,.34],[.58,.36],[.58,.56],[.55,.6],[0,.6]], gold)); jar.add(lid);
    // dropper bottle
    const oil = new THREE.Group(), drop = new THREE.Group();
    oil.add(lathe([[0,-.6],[.24,-.6],[.29,-.55],[.29,.22],[.13,.38],[.12,.48],[0,.48]], std(0xc9783f,0,.06,{transparent:true,opacity:.72,clearcoat:1})));
    oil.add(wrapLabel(.294,.46,-.2,label('МАСЛО','для кончиков · 50 мл','#2a151f','#f1ddc9')));
    drop.add(mesh(new THREE.CylinderGeometry(.15,.15,.18,32), dark, 0,.55,0), lathe([[0,.62],[.09,.64],[.11,.82],[.07,.93],[0,.95]], dark),
      mesh(new THREE.CylinderGeometry(.028,.02,.85,12), steel, 0,.08,0));
    oil.add(drop);
    bottle.position.set(0,0,-.25); jar.position.set(-.95,-.58,.35); oil.position.set(.88,-.4,.35);
    root.add(bottle, jar, oil);
    root.userData.set = (p) => { // one product steps forward per third of the section
      const items = [[bottle,pump,.2],[jar,lid,.28],[oil,drop,.32]];
      items.forEach(([g,cap,up], i) => {
        const k = Math.max(0, 1 - Math.abs(p*3 - (i+.5))*1.4);
        cap.position.y = k*up; g.scale.setScalar(1 + k*.16); g.rotation.y = (p*3 - i - .5)*.5*k - .12;
      });
    };
    root.userData.set(.15);
    return root;
  }

  function comb() {
    const g = new THREE.Group();
    const s = new THREE.Shape();
    s.moveTo(-1.5,.12); s.quadraticCurveTo(0,.42,1.5,.12); s.lineTo(1.5,-.12); s.lineTo(-1.5,-.12); s.closePath();
    const opt = { depth:.08, bevelEnabled:true, bevelSize:.025, bevelThickness:.025, bevelSegments:3 };
    const body = std(0x6d2038, .3, .2, { clearcoat: 1 });
    g.add(mesh(new THREE.ExtrudeGeometry(s, opt), body));
    for (let i = 0; i < 38; i++) {
      const x = -1.46 + i*.079, w = i < 19 ? .042 : .028;
      const t = new THREE.Shape(); t.moveTo(-w/2,0); t.lineTo(w/2,0); t.lineTo(w*.22,-.56); t.quadraticCurveTo(0,-.62,-w*.22,-.56); t.closePath();
      g.add(mesh(new THREE.ExtrudeGeometry(t, { depth:.04, bevelEnabled:true, bevelSize:.006, bevelThickness:.012, bevelSegments:2 }), body, x, -.1, .02));
    }
    g.add(mesh(new THREE.BoxGeometry(2.7,.03,.13), gold, 0,.02,.045));
    return g;
  }

  /* ---------- objects bound to DOM slots (1 world unit = 1 CSS px at z=0) ---------- */
  const items = {};
  const add = (name, obj, w, h) => { const holder = new THREE.Group(); holder.add(obj); holder.visible = false; scene.add(holder); items[name] = { holder, obj, w, h }; };
  const hero = new THREE.Group(), heroHair = hair(mobile ? 140 : 340, .62), heroSc = scissors();
  heroSc.scale.setScalar(.82); heroSc.position.set(.55,-.45,.85); heroSc.rotation.z = .75; hero.add(heroHair, heroSc);
  add('hero', hero, 2.5, 3.3);
  add('lock', hair(mobile ? 130 : 340, .7), 2.3, 3.2);
  add('kit', kit(), 2.9, 3.0);
  add('comb', comb(), 3.2, 3.2);
  add('cutter', scissors(), 2.7, 2.7);
  add('scissors', scissors(), 2.2, 3.1);

  const state = { cut:0, care:.15, spin:0, drag:0, px:0, py:0 };
  let W = 0, H = 0;
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W/H; camera.position.z = H/2/Math.tan(THREE.MathUtils.degToRad(11)); camera.updateProjectionMatrix();
  }
  const slots = [...document.querySelectorAll('[data-obj]')];
  function render(t) {
    if (!still) time.value = t;
    const s = still ? 0 : t;
    let any = false;
    for (const el of slots) {
      const it = items[el.dataset.obj], r = el.getBoundingClientRect();
      const vis = r.bottom > -60 && r.top < H + 60 && r.width > 0;
      it.holder.visible = vis; if (!vis) continue;
      any = true;
      const k = Math.min(r.width/it.w, r.height/it.h);
      it.holder.position.set(r.left + r.width/2 - W/2, H/2 - r.top - r.height/2, 0);
      it.holder.scale.setScalar(k);
      const scroll = (r.top + r.height/2)/H - .5; // -.5..5
      const o = it.obj;
      switch (el.dataset.obj) {
        case 'hero':
          o.rotation.y = state.px*.25 + scroll*-1.2; o.rotation.x = state.py*.08;
          heroSc.rotation.y = Math.sin(s*.6)*.45 + scroll*3; heroSc.position.y = -.45 + Math.sin(s*.9)*.07;
          heroSc.userData.open(.22 + Math.sin(s*1.6)*.12); break;
        case 'lock': o.rotation.y = state.drag + scroll*1.6 + Math.sin(s*.3)*.25; break;
        case 'kit': o.userData.set(state.care); o.rotation.y = state.px*.12; o.rotation.x = .08; o.position.y = -.2; break;
        case 'comb': o.rotation.set(.15 + Math.sin(s*.5)*.08, scroll*2.4 + state.px*.2, .65 + scroll*.8); break;
        case 'cutter': o.rotation.set(0, Math.sin(state.cut*Math.PI*6)*.25, -Math.PI/2); o.userData.open(.04 + Math.abs(Math.sin(state.cut*Math.PI*6))*.42*(1 - Math.max(0,(state.cut-.55)*3))); break;
        case 'scissors': o.rotation.set(0, Math.sin(s*.5)*.6 + state.px*.3, .5 + scroll*-1.2); o.userData.open(.28 + Math.sin(s*1.2)*.14); break;
      }
    }
    if (any || render.had) renderer.render(scene, camera);
    render.had = any;
  }
  resize();
  return {
    state, render, resize, info: () => renderer.info.render,
    setColor(a, b, gsap) {
      const A = new THREE.Color(a), B = new THREE.Color(b);
      gsap.to(colA.value, { r:A.r, g:A.g, b:A.b, duration:.9, overwrite:true });
      gsap.to(colB.value, { r:B.r, g:B.g, b:B.b, duration:.9, overwrite:true });
    },
  };
}
