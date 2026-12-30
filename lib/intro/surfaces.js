import * as T from 'three';
import { GLASS, KEYBOARD, TRAVEL } from './computer.js';
import { BLINDS, DISK, MUG, POT } from './desk.js';
import { rng } from './random.js';

// The light of the opening, and the one material which draws everything in it.

// Where the sun comes from. It reaches the desk through the blinds.
export const SUN = new T.Vector3(-1, 0.57, 0.46);

// Noise as a tile, so distant surfaces stay calm. Red holds the grain of wood,
// green large stains, blue fine dust and alpha the specks in a glaze.
export function* grain() {
  const size = 512,
    data = new Uint8Array(size * size * 4),
    rand = rng(77);
  const field = (across, down) => {
    const values = Float32Array.from({ length: across * down }, rand);
    return (u, v) => {
      const x = u * across,
        y = v * down,
        i = Math.floor(x),
        j = Math.floor(y);
      let a = x - i,
        b = y - j;
      a *= a * (3 - 2 * a);
      b *= b * (3 - 2 * b);
      const l = i % across,
        r = (i + 1) % across,
        t = (j % down) * across,
        n = ((j + 1) % down) * across;
      return (
        (values[t + l] * (1 - a) + values[t + r] * a) * (1 - b) +
        (values[n + l] * (1 - a) + values[n + r] * a) * b
      );
    };
  };
  const bend = field(3, 5),
    lines = field(5, 90),
    fibre = field(18, 256),
    wide = field(5, 7),
    small = field(19, 23);
  for (let j = 0, at = 0; j < size; j++) {
    if (j % 32 === 31) yield;
    for (let i = 0; i < size; i++, at += 4) {
      const u = i / size,
        v = j / size;
      const ring = 0.5 + 0.5 * Math.sin(2 * Math.PI * (v * 7 + 2.4 * bend(u, v)));
      data[at] = 255 * (0.3 * ring ** 2 + 0.38 * lines(u, v) + 0.32 * fibre(u, v));
      data[at + 1] = 255 * (0.62 * wide(u, v) + 0.38 * small(u, v));
      data[at + 2] = 255 * rand();
    }
  }
  yield;
  for (let k = 0; k < 900; k++) {
    const x = rand() * size,
      y = rand() * size,
      r = 0.8 + 2.6 * rand() ** 3;
    for (let v = Math.floor(y - r); v <= y + r; v++)
      for (let u = Math.floor(x - r); u <= x + r; u++)
        if (Math.hypot(u - x, v - y) < r)
          data[(((v + size) % size) * size + ((u + size) % size)) * 4 + 3] = 150 + 105 * rand();
  }
  const texture = new T.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// How much sun passes the blinds on its way to a point. The stripes are sharp
// near the window and blur with distance.
export const float = (v) => `(${Number.isInteger(v) ? v + '.' : +v.toFixed(5)})`;
export const WINDOW = `
  float blinds(vec3 p){
    float way=max(0.,p.x-${float(BLINDS.x)});
    vec2 hole=p.yz+vec2(${float(-SUN.y / SUN.x)},${float(-SUN.z / SUN.x)})*way;
    float blur=.1+.085*way;
    float slat=abs(fract((hole.x-${float(BLINDS.low + 0.1)})*${float(1 / BLINDS.pitch)})-.5)*2.;
    float open=smoothstep(.34-blur,.34+blur,slat);
    open*=1.-smoothstep(3.2-.12*way,3.5+.12*way,hole.x);
    // One window beside the computer, and another one closer to the visitor.
    open*=smoothstep(${float(BLINDS.back)},${float(BLINDS.back + 0.3)},hole.y);
    open*=1.-smoothstep(1.7,3.1,hole.y)*(1.-smoothstep(4.2,5.6,hole.y));
    open*=1.-.55*smoothstep(-1.,2.4,p.x);
    return open*(1.-.8*(1.-smoothstep(.05,.1+.06*way,abs(hole.y-.62))));
  }`;

// Keys move down along the slope of the keyboard. `slot` is the number of a key, from 1.
export const PRESS = `
  attribute float slot;
  uniform float down[KEYS];
  vec3 press(){
    return slot<.5?vec3(0.):down[int(slot+.5)-1]*vec3(0.,${float(-TRAVEL * Math.cos(KEYBOARD.tilt))},${float(-TRAVEL * Math.sin(KEYBOARD.tilt))});
  }`;

// `down` says how far every key is pressed. The disks are also given to the material,
// for the soft shadow around them on the desk: their place, turn and height. The shadows
// of the sun and the pattern of `grain` are filled in as soon as they are there.
export function surfaces(down, disks) {
  return new T.ShaderMaterial({
    defines: { KEYS: down.length, DISKS: disks },
    uniforms: {
      depth: { value: null },
      sun: { value: null },
      grain: { value: null },
      // The light of the display, of the power lamp and of the disk drive.
      lit: { value: new T.Vector3(1, 1, 0) },
      // 0 in the last light of the day, and 1 when the sun is almost gone.
      late: { value: 0 },
      down: { value: down },
      laid: { value: Array.from({ length: disks }, () => new T.Vector4()) },
      high: { value: new Float32Array(disks) },
    },
    vertexShader: `
      attribute vec3 tint,finish;
      uniform mat4 sun;
      varying vec3 p,n,own,color,style,shade;
      ${PRESS}
      void main(){
        own=position;color=tint;style=finish;
        n=mat3(modelMatrix)*normal;
        p=(modelMatrix*vec4(position,1.)).xyz;
        // A pressed key keeps the sunlight it had. Its shadow is not drawn again.
        shade=(sun*vec4(p+n*.007,1.)).xyz*.5+.5;
        p+=press();
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 p,n,own,color,style,shade;
      uniform vec4 laid[DISKS];
      uniform float high[DISKS];
      uniform highp sampler2DShadow depth;
      uniform sampler2D grain;
      uniform vec3 lit;
      uniform float late;
      const vec3 L=vec3(${SUN.clone().normalize().toArray().map(float)});
      ${WINDOW}
      float near(vec2 center,vec2 half_,float soft){
        return exp(-soft*length(max(abs(p.xz-center)-half_,0.)));
      }
      void main(){
        vec3 N=normalize(n),V=normalize(cameraPosition-p);
        float kind=style.z,facing=dot(N,L),gloss=style.x;
        vec3 surface=color;
        // The pattern belongs to the part, so it stays in place when the part moves.
        vec2 uv=abs(N.y)>.6?own.xz:abs(N.x)>.6?own.zy:own.xy;
        float ao=1.,through=0.,burn=style.y;
        if(kind>7.5){
          burn*=kind==8.?lit.y:lit.z;
          surface*=.16;
        }
        if(kind==1.||kind==5.||kind==6.){
          if(kind==5.)uv=uv.yx;
          vec4 g=texture2D(grain,uv*vec2(.21,.43)+color.r*.7);
          surface*=.32+1.25*g.r*g.r+.42*g.g;
          gloss*=.55+.6*g.r;
        }else if(kind==2.){
          vec4 g=texture2D(grain,uv*.9+own.z*.13);
          surface*=.8+.3*g.b*g.g+.18*g.g;
          surface*=1.-.72*g.a;
        }else if(kind==3.){
          // A leaf: a pale rib, side veins and cream stains.
          float x=style.x,y=style.y,side=abs(x);
          vec4 g=texture2D(grain,vec2(x*.34,y*.3+side*.16)+color.g*9.);
          float rib=exp(-side*side*900.),vein=abs(fract((y-side*.36)*6.)-.5)*2.;
          surface*=.66+.7*g.g;
          surface=mix(surface,vec3(.42,.42,.11),smoothstep(.6,.78,g.g)*.45);
          surface*=1.-.26*smoothstep(.72,1.,vein)*(1.-side*.5);
          surface=mix(surface,vec3(.36,.42,.13),rib*.6);
          gloss=.75;
          through=max(0.,-facing);
        }else{
          vec4 g=texture2D(grain,uv*.83+own.z*.21);
          surface*=.8+.27*g.b+.14*g.g;
          if(kind==4.){
            // The gaps between the keys are deep and dark.
            float up=p.y-${float(KEYBOARD.y + 0.074)}+(p.z-${float(KEYBOARD.z)})*${float(KEYBOARD.tilt)};
            ao=.16+.84*smoothstep(-.005,.1,up);
          }
          if(gloss==0.)gloss=.22;
        }
        float light=0.;
        if(facing>0.||through>0.){
          light=kind==6.?.6:blinds(p);
          if(light>.004&&kind!=6.){
            float open=0.;
            for(int i=0;i<4;i++){
              vec2 o=vec2(i&1,i>>1)*2.-1.;
              open+=texture(depth,shade+vec3(vec2(o.x+o.y*.4,o.y-o.x*.4)*.00075,-.0011));
            }
            light*=open*.25;
          }
        }
        if(abs(p.y)<.002){
          ao*=1.-.9*near(vec2(0.,-.68),vec2(1.24,.84),9.);
          ao*=1.-.85*near(vec2(0.,${float(KEYBOARD.z)}),vec2(1.35,.42),13.);
          for(int i=0;i<DISKS;i++){
            vec2 o=p.xz-laid[i].xy;
            o=abs(vec2(o.x*laid[i].z-o.y*laid[i].w,o.x*laid[i].w+o.y*laid[i].z))-vec2(${float(DISK.wide / 2)},${float(DISK.deep / 2)});
            ao*=1.-.85*exp(-6.*high[i]-13./(1.+9.*high[i])*length(max(o,0.)));
          }
          ao*=1.-.8*exp(-12.*max(0.,length(p.xz-vec2(${float(MUG.x)},${float(MUG.z)}))-.37));
          ao*=1.-.8*exp(-9.*max(0.,length(p.xz-vec2(${float(POT.x)},${float(POT.z)}))-.47));
        }
        // The window as a wide, soft source, and the light which the room returns.
        vec3 W=vec3(-3.,1.7,.6)-p;
        float far=dot(W,W),glow=max(0.,dot(N,W)*inversesqrt(far)*.72+.28)/(1.+.2*far);
        float depthOf=.22+.78*smoothstep(-3.1,-.9,p.z);
        vec3 room=vec3(.10,.070,.044)*(.72+.38*N.y)+vec3(.30,.196,.112)*max(0.,N.z);
        room+=vec3(.12,.05,.018)*max(0.,-N.y)*exp(-1.6*p.y);
        vec3 sky=mix(vec3(1.25,.66,.27),vec3(.42,.19,.14),late),sunlight=mix(vec3(7.4,3.35,.95),vec3(2.1,.50,.12),late);
        room*=mix(vec3(1.),vec3(.42,.40,.46),late);
        vec3 c=surface*(room*depthOf+glow*sky)*ao;
        c+=surface*light*sunlight*(max(0.,facing)+through*vec3(.42,.5,.14))*(.35+.65*ao);
        // The tube lights the inside of its frame and the first keys.
        vec3 S=vec3(0.,${float(GLASS.y)},.5)-p;
        float reach=mix(3.6,.9,late);
        c+=surface*vec3(.16,.42,.13)*(1.+2.2*late)*lit.x*ao*max(0.,dot(N,normalize(S)))/(1.+reach*dot(S,S));
        // Highlights of the sun, and the bright window in polished wood.
        float shine=pow(max(0.,dot(normalize(V+L),N)),36.)*light;
        vec3 R=reflect(-V,N);
        if(R.x<-.05&&gloss>.3){
          vec3 hit=p+R*((${float(BLINDS.x)}-p.x)/R.x);
          float pane=smoothstep(-3.2,-2.2,hit.z)*(1.-smoothstep(2.6,4.4,hit.z))*(1.-smoothstep(2.8,3.8,hit.y));
          shine+=pane*.16*pow(1.-max(0.,dot(N,V)),3.);
        }
        c+=mix(vec3(1.,.6,.27),vec3(.36,.13,.06),late)*shine*gloss*1.1*ao;
        if(kind!=3.)c+=color*burn*(kind==7.?mix(vec3(1.),vec3(.36,.17,.13),late):vec3(1.))*(kind==7.?.35+.75*smoothstep(-.2,3.,p.y):1.);
        // Dust in the air scatters some of the light close to the window.
        c+=vec3(.075,.031,.008)*(1.-.55*late)*exp(-1.25*max(0.,p.x+3.1));
        c=c*(1.+c*.16)/(1.+c*.82);
        c=pow(c,vec3(.4545));
        gl_FragColor=vec4(c+(texture2D(grain,gl_FragCoord.xy/512.).b-.5)*.018,1.);
      }`,
  });
}
