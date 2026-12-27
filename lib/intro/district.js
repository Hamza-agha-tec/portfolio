import * as T from 'three';
import { rng } from '../city/util.js';
import { batch, block, art, sign } from '../city/geometry.js';
import { HOME } from './timeline.js';

const lit = (color) => new T.MeshBasicMaterial({ color });

// Individual windows, drawn blinds, illuminated floor edges and reflections.
// Wall coordinates are in world units so the windows retain their proportions.
function glass() {
  return new T.ShaderMaterial({
    uniforms: { reveal: { value: 0 }, haze: { value: 1 } },
    vertexShader: `
   varying vec3 pos,n;
   varying vec2 pane;
   varying vec3 dim;
   varying float seed;
   void main(){
     vec4 p=instanceMatrix*vec4(position,1.);
     pos=p.xyz;
     n=normal;
     seed=instanceMatrix[3].x*7.31+instanceMatrix[3].z;
     dim=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
     pane=uv;
     gl_Position=projectionMatrix*modelViewMatrix*p;
   }`,
    fragmentShader: `
   varying vec3 pos,n;
   varying vec2 pane;
   varying vec3 dim;
   varying float seed;
   uniform float reveal,haze;
   float random(vec2 p){return fract(sin(dot(p,vec2(14.17,73.105)))*19381.23);}
   void main(){
     vec3 v=normalize(cameraPosition-pos);
     float side=abs(n.x),style=fract(abs(seed)*.345);
     float span=mix(dim.x,dim.z,side);
     vec2 metres=pane*vec2(span,dim.y);
     vec2 uv=pane*max(vec2(1.),floor(vec2(span,dim.y)/vec2(.218+.1*style,.475)+.5));
     vec2 cell=floor(uv),f=fract(uv);
     float row=random(vec2(seed,cell.y));
     float section=random(vec2(floor(cell.x/3.),cell.y)+seed);
     float lamp=random(cell+seed);
     float edge=min(pane.x,1.-pane.x)*span;
     float head=dim.y-metres.y;
     vec3 accent=mix(vec3(.25,.59,1.),vec3(.92,.24,.83),style);
     float reflection=.5+.5*sin(pos.x*1.42+pos.z*2.1+pos.y*.36+v.x*3.);
     vec3 color=vec3(.027,.042,.097)+vec3(.076,.084,.16)*(reflection*.4+side*.57+lamp*.34);
     float mask=smoothstep(.035,.085,f.x)*(1.-smoothstep(.91,.97,f.x))*step(.26,f.y)*step(f.y,.94);
     vec3 tint=mix(vec3(.45,.65,1.),vec3(1.,.69,.43),step(.63,section));
     float bright=step(.76,section*.69+row*.31)+.39*step(.91,lamp);
     float blinds=step(.34+.45*lamp,f.y);
     float bar=step(.78,f.y)*step(f.y,.84);
     color+=tint*mask*(.04+bright*(.15+.26*blinds+.37*bar))*(.45+.55*lamp);
     color*=.53+.47*step(.053,f.x)*step(.14,f.y);
     if(style>.59)color+=accent*.43*step(.964,f.y)*step(.5,row);
     color+=accent*(.98*exp(-81.*abs(head-.095))+.16*exp(-6.*head));
     if(style<.67)color+=accent*(.85*exp(-94.*abs(edge-.087))+.14*exp(-8.*edge));
     if(n.y>.5)color=vec3(.079,.09,.176)+.1*accent*step(.95,fract(metres.x*4.));
     float mist=smoothstep(6.,36.,distance(cameraPosition,pos));
     color=mix(color,vec3(.215,.145,.42),mist*.68*haze);
     color+=vec3(.078,.037,.17)*exp(-abs(pos.y+14.)*.44);
     // The neighborhood lights up as the camera starts its descent.
     gl_FragColor=vec4(color*(.5+.5*reveal),1.);
   }`,
  });
}

export function district() {
  const group = new T.Group(),
    trim = new T.Group(),
    structures = [],
    rand = rng(511);
  const ink = lit(0x101326),
    silver = lit(0x404567),
    violet = lit(0xb486ff),
    cyan = lit(0x62daff),
    rose = lit(0xff598b);
  const facade = (x, y, z, w, h, d) => structures.push([x, y, z, w, h, d]);
  function tower(x, z, w, d, roof, style) {
    const base = -25;
    const edge = style === 1 ? cyan : style === 2 ? rose : violet;
    facade(x, (roof + base) * 0.5, z, w, roof - base, d);
    facade(x, roof + 0.31, z, w * 0.81, 0.62, d * 0.84);
    block(trim, ink, x, roof + 0.7, z, w * 0.83, 0.16, d * 0.86);
    for (let j = 0; j < 4; j++)
      block(trim, silver, x + w * (j * 0.135 - 0.21), roof + 0.84, z, 0.18, 0.26, d * 0.45);
    if (style === 1 || style === 3) {
      const height = 1 + rand() * 2;
      block(trim, silver, x, roof + 0.87 + height / 2, z, 0.044, height, 0.044);
      block(trim, rose, x, roof + 0.92 + height, z, 0.077, 0.087, 0.077);
    }
    for (let y = roof - 0.05; y > base; y -= style === 0 ? 0.88 : 2.86) {
      block(trim, ink, x, y, z, w + 0.14, 0.085, d + 0.14);
      if (style !== 0) block(trim, edge, x, y + 0.051, z, w + 0.13, 0.013, d + 0.13);
    }
    for (const s of [-1, 1]) {
      for (let j = 0; j < (style === 2 ? 7 : 2); j++) {
        const px = x + s * w * 0.5;
        block(trim, ink, px, roof - 6.2, z + d * 0.46 - j * 0.22, 0.116, 12.4, 0.075);
      }
      block(trim, edge, x + s * (w * 0.5 + 0.02), roof - 5.6, z + d * 0.5, 0.028, 11.2, 0.036);
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = s * ([7.65, 5.85, 7.3, 5.24, 7.02, 6.4][i] + rand() * 0.68);
      const z = -19 - i * 4.45 + rand() * 0.9;
      tower(
        x,
        z,
        3.16 + rand(),
        3.48,
        [-4.6, -4.45, -3.25, -6.55, -5.5, -6.7][i] + rand() * 1.55,
        (i + (s === 1 ? 1 : 0)) % 4
      );
    }
    for (let i = 0; i < 4; i++) tower(s * (5.4 + rand() * 2), -46 - i * 5, 2.64, 3.17, -4.5 - rand() * 4, i);
  }
  // The view from the desk extends past the rear glass to a second city block.
  for (let i = -6; i <= 6; i++) {
    const x = i * 2.86;
    const roof = -11.45 + rand() * 4.4 + (i % 4 === 1 ? 2.1 : 0);
    tower(x, -55 - rand() * 4, 2.47, 2.94, roof, (i + 8) % 4);
  }
  for (let i = -9; i <= 9; i++) tower(i * 2.23, -64 - rand() * 5, 1.98, 2.67, -10 + rand() * 7, (i + 12) % 4);
  // Cantilevered apartment floor, open through the centre on both faces.
  const { floor, z, scale } = HOME,
    top = floor + 3.55 * scale;
  const w = 8.6 * scale,
    d = 6.65 * scale;
  const mid = z - d / 2;
  facade(0, (floor - 25) / 2, mid, 6.58, 25 + floor, d);
  for (const s of [-1, 1]) {
    facade(s * 2.57, floor + 0.76, mid, 1.49, 1.53, d);
    for (let j = 0; j < 5; j++) block(trim, ink, s * (1.91 + j * 0.28), floor + 0.76, z, 0.033, 1.56, 0.113);
    block(trim, cyan, s * 3.24, floor - 3, z, 0.033, 9.1, 0.044);
  }
  facade(0, top + 0.63, mid, 6.58, 1.24, d);
  facade(-0.46, top + 1.63, mid, 4.96, 0.86, d * 0.79);
  for (const y of [floor - 0.06, top + 0.06, top + 1.32]) {
    block(trim, ink, 0, y, mid, 6.97, 0.12, d + 0.44);
    block(trim, y < floor ? cyan : violet, 0, y, mid, 6.99, 0.016, d + 0.46);
  }
  for (const s of [-1, 1]) {
    block(trim, ink, (s * w) / 2, (floor + top) / 2, z, 0.099, top - floor, 0.14);
    block(trim, violet, (s * w) / 2, (floor + top) / 2, z + 0.074, 0.014, top - floor, 0.02);
  }
  const glyph = art(512, 256, (ctx, W, H) => {
    ctx.fillStyle = '#0a1025';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#e8e2ff';
    ctx.font = 'italic 900 176px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('H', W * 0.5, 184);
    ctx.fillStyle = '#9955ff';
    ctx.fillRect(341, 151, 32, 32);
  });
  sign(trim, glyph, 0, top + 0.7, z + 0.004, 1.54, 0.774);
  // Two elevated transit lines below the flight path.
  for (const s of [-1, 1]) {
    const x = s * 1.18;
    block(trim, ink, x, -14.65, -29, 1.39, 0.19, 22);
    for (const k of [-1, 1]) {
      block(trim, silver, x + k * 0.665, -14.48, -29, 0.055, 0.18, 22);
      block(trim, s < 0 ? cyan : rose, x + k * 0.665, -14.374, -29, 0.04, 0.03, 22);
    }
    for (let j = 0; j < 7; j++) block(trim, ink, x, -19, -20 - 3 * j, 0.35, 9, 0.42);
  }
  // Trims fade into the same night haze as the glass.
  const haze = new T.Color().setRGB(0.17, 0.115, 0.34, T.SRGBColorSpace),
    fog = new T.Fog(haze.clone(), 6, 50);
  const train = new T.InstancedMesh(new T.BoxGeometry(), lit(0xffffff), 44);
  train.material.fog = false;
  const matrix = new T.Matrix4();
  for (let i = 0; i < train.count; i++) train.setColorAt(i, new T.Color(i % 2 === 0 ? 0xff6072 : 0x88dcff));
  train.frustumCulled = false;
  // Draw the nearest towers first. They hide most of those behind them.
  structures.sort((a, b) => b[2] - a[2]);
  const facades = new T.InstancedMesh(new T.BoxGeometry(), glass(), structures.length);
  structures.forEach(([x, y, z, w, h, d], i) =>
    facades.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z))
  );
  group.add(facades, batch(trim), train);
  const trims = [ink, silver, violet, cyan, rose].map((material) => ({
    material,
    color: material.color.clone(),
  }));
  return {
    group,
    fog,
    // The air looks clearer from above, when `density` is below one.
    update(t, reveal, density = 1) {
      facades.material.uniforms.haze.value = density;
      fog.far = 50 / density;
      facades.material.uniforms.reveal.value = reveal;
      const light = 0.2 + 0.8 * reveal;
      trims.forEach(({ material, color }) => material.color.copy(color).multiplyScalar(light));
      fog.color.copy(haze).multiplyScalar(light);
      // The sign would show through the title of the opening view.
      glyph.color.setScalar(Math.min(1, reveal * 3));
      for (let i = 0; i < train.count; i++) {
        const s = i % 2 === 0 ? 1 : -1;
        const z = -29 + s * (((i * 7.07 + t * 4.2) % 21) - 10.5);
        train.setMatrixAt(
          i,
          matrix
            .makeScale(0.051, 0.038, 0.31 + (i % 3) * 0.18)
            .setPosition(s * (0.94 + (i % 4) * 0.155), -14.49, z)
        );
      }
      train.instanceMatrix.needsUpdate = true;
    },
  };
}
