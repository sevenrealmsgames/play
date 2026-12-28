/* The anime look: flat two/three-tone shading, dark ink outlines and crisp flat shadows. Everything solid uses these. */
(function () {
'use strict';
const T = THREE, ST = window.ST, L = ST.look = {};
const ramp = (...v) => { const d = new Uint8Array(v.length * 4); v.forEach((x, i) => d.set([x, x, x, 255], i * 4)); const t = new T.DataTexture(d, v.length, 1, T.RGBAFormat); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; };
const RAMP = ramp(118, 190, 255), RAMP2 = ramp(150, 255);
/* the one light direction, shared by shading and shadows */
L.SUN = new T.Vector3(-.45, 1, .55).normalize();
L.INK = 0x120a1c;

/** toon material. o: any MeshToonMaterial option, plus soft:true for two tones */
L.toon = (color, o = {}) => { const { soft, ...rest } = o; return new T.MeshToonMaterial({ color, gradientMap: soft ? RAMP2 : RAMP, ...rest }); };

/** ink outline: same geometry (needs smooth normals), drawn inside-out and pushed outwards. Works on Mesh, InstancedMesh and SkinnedMesh.
    width is in metres at 6 m away; it grows gently with distance so far-away lines don't vanish. */
L.inkMaterial = (width = .018, color = L.INK) => {
  const m = new T.MeshBasicMaterial({ color, side: T.BackSide }); m.userData.w = { value: width };
  m.onBeforeCompile = s => { s.uniforms.inkW = m.userData.w;
    s.vertexShader = 'uniform float inkW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 inkN = normalize(normal);')
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n#ifdef USE_SKINNING\n mat4 inkS = skinWeight.x*boneMatX + skinWeight.y*boneMatY + skinWeight.z*boneMatZ + skinWeight.w*boneMatW;\n inkN = normalize((bindMatrixInverse * inkS * bindMatrix * vec4(inkN,0.)).xyz);\n#endif')
      .replace('#include <project_vertex>', 'vec4 inkP = vec4(transformed,1.);\n#ifdef USE_INSTANCING\n inkP = instanceMatrix*inkP; inkN = normalize(mat3(instanceMatrix)*inkN);\n#endif\n vec4 mvPosition = modelViewMatrix*inkP;\n vec3 inkV = normalize(normalMatrix*inkN);\n mvPosition.xyz += inkV*inkW*clamp(-mvPosition.z/6.,.45,2.6);\n gl_Position = projectionMatrix*mvPosition;'); };
  m.customProgramCacheKey = () => 'ink'; return m; };
/** adds an outline to a mesh and returns it. Skinned meshes share the skeleton. */
L.ink = (mesh, width, color) => { const m = L.inkMaterial(width, color); let o;
  if (mesh.isSkinnedMesh) { o = new T.SkinnedMesh(mesh.geometry, m); o.bind(mesh.skeleton, mesh.bindMatrix); mesh.parent ? mesh.parent.add(o) : mesh.add(o); }
  else if (mesh.isInstancedMesh) { o = new T.InstancedMesh(mesh.geometry, m, mesh.count); o.instanceMatrix = mesh.instanceMatrix; mesh.add(o); }
  else { o = new T.Mesh(mesh.geometry, m); mesh.add(o); }
  o.frustumCulled = false; o.userData.ink = true; o.name = 'ink'; return o; };

/** flat shadow: the same mesh squashed onto the ground (y = .012) along the sun. The stencil stops overlaps going darker. */
const shadowM = new T.MeshBasicMaterial({ color: 0x0b1030, transparent: true, opacity: .34, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
shadowM.onBeforeCompile = s => { s.uniforms.sunD = { value: L.SUN };
  s.vertexShader = 'uniform vec3 sunD;\n' + s.vertexShader.replace('#include <project_vertex>', 'vec4 shP = vec4(transformed,1.);\n#ifdef USE_INSTANCING\n shP = instanceMatrix*shP;\n#endif\n shP = modelMatrix*shP; float shY = max(shP.y-.012,0.); shP.xyz -= sunD*(shY/sunD.y); shP.y = .012;\n vec4 mvPosition = viewMatrix*shP; gl_Position = projectionMatrix*mvPosition;'); };
shadowM.customProgramCacheKey = () => 'flatshadow';
L.shadow = mesh => { let o;
  if (mesh.isSkinnedMesh) { o = new T.SkinnedMesh(mesh.geometry, shadowM); o.bind(mesh.skeleton, mesh.bindMatrix); mesh.parent ? mesh.parent.add(o) : mesh.add(o); }
  else if (mesh.isInstancedMesh) { o = new T.InstancedMesh(mesh.geometry, shadowM, mesh.count); o.instanceMatrix = mesh.instanceMatrix; mesh.add(o); }
  else { o = new T.Mesh(mesh.geometry, shadowM); mesh.add(o); }
  o.frustumCulled = false; o.renderOrder = 1; o.userData.shadow = true; o.name = 'shadow'; return o; };

/** standard lights for any scene: call once per scene */
L.light = scene => { const h = new T.HemisphereLight(0xdfe6ff, 0x6a5a8a, 1.55), d = new T.DirectionalLight(0xffffff, 2.3); d.position.copy(L.SUN).multiplyScalar(20); scene.add(h, d, d.target); return { hemi: h, sun: d }; };

/** a canvas picture as a texture */
L.canvasTexture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.addEventListener('dispose', () => { c.width = c.height = 0; }); return t; };   // hands the memory back at once

/** joins geometries that have the same attributes into one */
L.merge = list => { const g = new T.BufferGeometry(), names = Object.keys(list[0].attributes); let nv = 0, ni = 0; list = list.map(x => { if (!x.index) { const n = x.attributes.position.count; x.setIndex([...Array(n).keys()]); } nv += x.attributes.position.count; ni += x.index.count; return x; });
  for (const n of names) { const a0 = list[0].attributes[n], C = a0.array.constructor, out = new C(nv * a0.itemSize); let o = 0; for (const x of list) { out.set(x.attributes[n].array, o); o += x.attributes[n].array.length; } g.setAttribute(n, new T.BufferAttribute(out, a0.itemSize, a0.normalized)); }
  const I = new Uint32Array(ni); let o = 0, b = 0; for (const x of list) { for (let i = 0; i < x.index.count; i++) I[o++] = x.index.getX(i) + b; b += x.attributes.position.count; } g.setIndex(new T.BufferAttribute(I, 1)); return g; };

/* ---- the football ----
   Twelve curved panels that hook into each other, drawn by the shader straight from the direction out of the middle of the ball. There is no picture to blur, so it is sharp however
   close the camera gets. Our own design: black three-bladed swirls edged in space blue or pink, on white. Radius .16 (a bit big, so it reads on a phone) */
ST.BALL_R = .16;
const BALL_SKIN = `
uniform mat3 normalMatrix; uniform vec3 sunW; varying vec3 vD; varying float vLift;
vec3 ballN, ballS; float ballW, ballSeam;
/* the two panels either side of a seam: above 0 belongs to a, below 0 to b. The seam is an S that meets the corners exactly */
float seamAt(vec3 d, vec3 a, vec3 b, out vec3 g){ vec3 c = cross(a,b); float s = dot(d,c), k = 9.856; g = a - b + c*(.125*k*cos(s*k)); return dot(d, a-b) + .125*sin(s*k); }
float cut(float e, float x, float w){ return smoothstep(e-w, e+w, x); }
/* rows of dents across the panel whose middle is A (k = how many fit in one radius): how the skin tips (xyz) and how much darker it is (w) */
vec4 dent(vec3 d, vec3 A, float k){ vec3 u = normalize(cross(A, abs(A.y) > .6 ? vec3(1.,0.,0.) : vec3(0.,1.,0.))), v = cross(A,u); vec2 p = vec2(dot(d,u), dot(d,v))/max(.2,dot(d,A))*k, r = vec2(1.,1.7320508), p1 = mod(p, r) - r*.5, p2 = mod(p + r*.5, r) - r*.5, e = dot(p1,p1) < dot(p2,p2) ? p1 : p2; float l = length(e), q = l/.36, t = q < 1. ? q*(1.-q*q)*.8 : 0.; return vec4((u*e.x + v*e.y)/max(l,.02)*t, .1*(1.-smoothstep(.2,.42,l))); }
/* colour, and which way the skin really faces: sunken seams and dimples */
vec3 ballSkin(vec3 d){
  /* the three nearest of twelve panel middles */
  vec3 A = vec3(0.), B = vec3(0.), C = vec3(0.); float a = -2., b = -2., c = -2., ida = 0., idb = 0.;
  for (int i = 0; i < 6; i++) { vec3 v = i==0 ? vec3(0.,.52573,.85065) : i==1 ? vec3(0.,-.52573,.85065) : i==2 ? vec3(.52573,.85065,0.) : i==3 ? vec3(-.52573,.85065,0.) : i==4 ? vec3(.85065,0.,.52573) : vec3(.85065,0.,-.52573);
    float k = dot(d,v), s = k < 0. ? -1. : 1.; v *= s; k *= s; float id = float(i) + (s < 0. ? 6. : 0.);
    if (k > a) { C = B; c = b; B = A; b = a; idb = ida; A = v; a = k; ida = id; } else if (k > b) { C = B; c = b; B = v; b = k; idb = id; } else if (k > c) { C = v; c = k; } }
  vec3 g1, g2; float h = seamAt(d, A, B, g1); if (h < 0.) { vec3 t = A; A = B; B = t; float q = ida; ida = idb; idb = q; }
  float h2 = seamAt(d, A, C, g2); if (h2 < 0.) { vec3 t = A; A = C; C = t; }
  h = seamAt(d, A, B, g1); h2 = seamAt(d, A, C, g2);
  ballW = length(fwidth(d))*.7 + 1e-5;                                          // how much of the ball one dot of the screen covers
  float n1 = h/length(g1), n2 = h2/length(g2);
  /* paint: wherever three panels meet, three blades curl out along the seams. Eight meeting points get big black ones with a coloured edge, the other twelve small blue or pink ones */
  float w = ballW; vec3 K = normalize(A+B+C), K1 = abs(K); float big = 1. - step(.2, max(K1.x,max(K1.y,K1.z)) - min(K1.x,min(K1.y,K1.z))), side = big > .5 ? K.x*K.y*K.z : K.x*K.y + K.y*K.z + K.z*K.x;
  float far = distance(d, normalize(K)), rnd = sqrt(max(0., 1. - far*far*8.4)), R = mix(.17, .40, big), f1 = pow(clamp(dot(d, cross(A,B))*3.137,0.,1.),1.15)*rnd, f2 = pow(clamp(dot(d, cross(A,C))*3.137,0.,1.),1.15)*rnd;
  float in1 = R*f1 - n1, in2 = R*f2 - n2, gap1 = smoothstep(0.,.3,f1), gap2 = smoothstep(0.,.3,f2), blade = cut(0., max(in1, in2), w)*cut(.015, max(f1,f2), .01), edge0 = big*(1.-blade)*max(cut(0., in1 + .07*gap1, w)*(1.-cut(0., in1 + .03*gap1, w))*gap1, cut(0., in2 + .07*gap2, w)*(1.-cut(0., in2 + .03*gap2, w))*gap2);
  vec3 white = vec3(.93,.94,.96), ink = vec3(.012,.010,.022), tint = side > 0. ? vec3(.02,.36,1.) : vec3(1.,.07,.42); float claw = blade*big;
  vec3 col = mix(mix(white, tint, max(edge0, blade*(1.-big))), ink, claw);
  /* seams: a soft dip with a dark line at the bottom */
  float seam = min(n1, n2), W = .021; vec3 gs = n1 < n2 ? g1/length(g1) : g2/length(g2); float q = seam/W, dip = exp(-q*q), near = 1. - smoothstep(.02, .075, w); ballSeam = dip*near;
  col = mix(col, mix(vec3(.10,.10,.14), vec3(.16,.16,.2), claw), (1.-cut(.0085, seam, max(w,.003)))*.9*near);
  vec3 n = d - (gs - d*dot(gs,d))*(2.*q*dip*.62*near);
  /* dimples: tiny close up. From further off fewer and wider ones take over, or they would be too small to see, and they fade out before they could shimmer */
  float tiny = 1. - smoothstep(.011, .02, w), wide = (1.-tiny)*(1. - smoothstep(.032, .055, w)), clear = cut(.03, seam, .012); vec4 e = vec4(0.); if (tiny > .01) e += dent(d, A, 16.)*tiny; if (wide > .01) e += dent(d, A, 8.5)*wide; n -= e.xyz*clear; col *= 1. - e.w*clear;
  ballN = normalize(n); ballS = d; return col; }`;
const ballMaterial = () => { const m = new T.MeshLambertMaterial({ color: 0xffffff }); m.onBeforeCompile = s => { s.uniforms.sunW = { value: L.SUN };
  s.vertexShader = 'varying vec3 vD; varying float vLift;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vD = normalize(position); vLift = max(0., modelMatrix[3].y/length(modelMatrix[0].xyz) - .16);');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + BALL_SKIN)
    .replace('#include <color_fragment>', 'diffuseColor.rgb = ballSkin(normalize(vD));')
    .replace('#include <normal_fragment_maps>', 'normal = normalize(normalMatrix*ballN);')
    .replace('#include <opaque_fragment>', `{ vec3 N = normal, S = normalize(normalMatrix*ballS), V = normalize(vViewPosition), sun = normalize((viewMatrix*vec4(sunW,0.)).xyz), up = normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); float lit = 1.;
  #if NUM_DIR_LIGHTS > 0
   lit = min(1.2, dot(directionalLights[0].color, vec3(.333))/2.3);
  #endif
  /* rounder than the lamps alone make it: a soft edge to the light, a dark belly, and green coming back up off the grass */
  float day = dot(S,sun), low = dot(S,up); outgoingLight *= mix(.40, 1., smoothstep(-.55,.62,day)); outgoingLight *= 1. - .3*smoothstep(.05,-.95,low); outgoingLight += diffuseColor.rgb*vec3(.10,.27,.07)*smoothstep(.0,-.9,low)*lit*(.35+.65*exp(-vLift*1.4));
  /* gloss: a wide soft sheen, the crisp floodlight that never turns with the ball, and a small second lamp. Close to, dimples and seams break it up */
  vec3 H = normalize(sun+V), Hs = normalize(normalize(vec3(.75,.35,.55))+V); float calm = smoothstep(.006,.02,ballW); vec3 G = normalize(mix(N, S, mix(.25,.85,calm))); float hs = dot(N,H), aa = .004 + ballW*.03; outgoingLight += lit*(vec3(1.,.99,.96)*(pow(max(0.,hs),26.)*.22 + smoothstep(.980-aa,.986+aa,dot(G,H))*.95) + vec3(.72,.84,1.)*smoothstep(.988-aa,.992+aa,dot(G,Hs))*.45);
  float edge = 1.-max(0.,dot(S,V)); outgoingLight += lit*vec3(.55,.7,1.)*pow(edge,3.)*.22*smoothstep(-.3,.6,low); outgoingLight *= 1. - .25*ballSeam; }
  #include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'ball'; return m; };
/* its shadow works itself out from where the ball is: a dark tight patch where it touches the grass, and a soft round one cast away from the sun that shrinks and fades as the ball climbs.
   One material shared by every ball, never thrown away */
const ballShadowM = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { sun: { value: L.SUN } },
  vertexShader: `uniform vec3 sun; varying vec2 vP, vT; varying float vH; void main(){ float s = length(modelMatrix[0].xyz), R = .16*s; vec3 c = modelMatrix[3].xyz; vH = max(0., c.y-R)/s; vec2 lay = -sun.xz/sun.y*max(c.y,R); float grow = 1.75*R; vec2 mid = lay*(vH < .35 ? .5 : 1.), p = position.xz*(grow + (vH < .35 ? length(lay)*.5 : 0.)) + mid; vP = (p-lay)/R; vT = p/R; gl_Position = projectionMatrix*viewMatrix*vec4(c.x+p.x, .014, c.z+p.y, 1.); }`,
  fragmentShader: `uniform vec3 sun; varying vec2 vP, vT; varying float vH; void main(){ vec2 d = normalize(sun.xz); float l = length(vec2(dot(vP,d)*sun.y, dot(vP,vec2(-d.y,d.x)))), r = mix(1.02, .7, smoothstep(0.,3.5,vH)), soft = mix(.16, .5, smoothstep(0.,2.,vH)); float lay = (1.-smoothstep(r-soft, r+soft*.6, l))*mix(.46, .24, smoothstep(0.,3.5,vH)); float touch = (1.-smoothstep(.1,.95,length(vT)))*.6*exp(-vH*9.); gl_FragColor = vec4(.02,.035,.05, 1.-(1.-lay)*(1.-touch)); if (gl_FragColor.a < .004) discard; }` });
/** the ball: a group you move, scale and hide. .spin is the part that turns, .shadow looks after itself. Three draws */
L.ball = () => { const m = new T.Mesh(new T.SphereGeometry(ST.BALL_R, 36, 24), ballMaterial()), g = new T.Group(), s = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), ballShadowM); L.ink(m, .0075); s.frustumCulled = false; s.renderOrder = 1; s.userData.shadow = true; s.name = 'shadow'; g.add(m, s); g.spin = m; g.shadow = s; return g; };
})();
