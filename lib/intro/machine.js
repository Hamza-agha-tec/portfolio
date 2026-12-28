import * as T from 'three';

// Materials of the technology core. Every shader writes colors for the screen.

// A color as the screen shows it, for shaders which add light directly.
export const ink = (color) => new T.Color(color).convertLinearToSRGB();

export const SHARED = () => ({
  clock: { value: 0 },
  energy: { value: 0 }, // How far the processor has woken up, from 0 to 1
  wave: { value: 0 }, // The closing pulse on its way outwards
  heart: { value: new T.Vector3() }, // The processor as the camera sees it
  power: { value: [0, 0, 0, 0, 0, 0] },
  focus: { value: [0, 0, 0, 0, 0, 0] },
  stage: { value: new T.Vector4() }, // Station in focus: x, z and strength
  stageColor: { value: new T.Color() },
  frame: { value: new T.Vector2(1, 1) }, // Drawing buffer in pixels
});

// Distance fades into a warm haze which glows around the processor.
export const AIR = `
  vec3 air(vec3 color,float away,vec3 ray){
    vec2 flat_=normalize(ray.xz),axis=-normalize(cameraPosition.xz+vec2(1e-4));
    float ahead=max(0.,dot(flat_,axis));
    float level=exp(-abs(ray.y+.02)*7.);
    vec3 haze=vec3(.025,.052,.043)+(vec3(.12,.123,.074)+vec3(.33,.19,.068)*pow(ahead,14.)*(.35+.65*energy))*level;
    float k=away*.0185;
    return mix(color,haze,1.-exp(-k*k));
  }`;

const NOISE = `
  float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }`;

// Surface patterns, chosen for each part by the `kind` of its look. Parts which
// react to the pointer add 16 for the first tool of a station, 32 for the
// second, and so on.
export const SKIN = { board: 1, contacts: 2, die: 3, plate: 4, blade: 5, fins: 6, chip: 7, signal: 8 };

export const METAL = {
  dark: { color: 0x191d1a, gloss: 0.34 },
  alloy: { color: 0x545649, gloss: 0.46 },
  steel: { color: 0xbcb8a5, gloss: 0.86 },
  chrome: { color: 0x58564b, gloss: 1 },
  gold: { color: 0xd79a52, gloss: 0.84 },
  resin: { color: 0x181917, gloss: 0.2, kind: SKIN.chip },
};

export function machine(shared, own = {}) {
  return new T.ShaderMaterial({
    uniforms: {
      ...shared,
      awake: { value: 1 },
      hot: { value: new T.Vector4() },
      accent: { value: new T.Color(0xeabc79) },
      ...own,
    },
    vertexShader: `
      attribute vec3 tint,finish;
      uniform vec4 hot;
      uniform float power[6];
      varying vec3 at,facing,paint,N,V,P;
      varying vec4 trait;
      void main(){
        float part=floor(finish.z/16.+.01),kind=finish.z-16.*part,glow=finish.y;
        // Tiles of the die carry their number in place of a glow.
        if(kind>2.5&&kind<3.5)glow=power[int(glow+.5)];
        trait=vec4(finish.x,glow,kind,dot(hot,vec4(equal(vec4(part),vec4(1.,2.,3.,4.)))));
        at=position;facing=normal;paint=tint;
        vec4 world=modelMatrix*vec4(position,1.);
        P=world.xyz;
        vec4 view=viewMatrix*world;
        V=view.xyz;
        N=mat3(viewMatrix)*mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      uniform float clock,energy,awake,wave;
      uniform vec3 heart,accent;
      uniform vec4 stage;
      varying vec3 at,facing,paint,N,V,P;
      varying vec4 trait;
      ${NOISE}
      ${AIR}
      float line(float d,float half_,float pixel){return 1.-smoothstep(half_-pixel,half_+pixel,abs(d));}
      // Strip lights around the viewer. They move with the camera, so every
      // station is lit the same way.
      vec3 studio(vec3 r){
        float t=r.y*.8+r.x*.46+.1*sin(r.x*5.+r.y*2.);
        float strip=smoothstep(.02,.07,t)*(1.-smoothstep(.25,.34,t))*1.15;
        strip+=smoothstep(.56,.61,t)*(1.-smoothstep(.8,.95,t))*.8+exp(-abs(t+.34)*16.)*.55;
        return vec3(1.,.85,.64)*strip+vec3(.12,.26,.19)*(1.-smoothstep(-.9,.05,t))+.012;
      }
      void main(){
        float away=length(V);
        vec3 v=-V/away,n=normalize(N),color,tint=paint;
        float gloss=trait.x,glow=trait.y,kind=floor(trait.z+.5),heat=trait.w;
        float pixel=max(length(fwidth(at)),1e-5);
        vec2 q=abs(facing.y)>.6?at.xz:abs(facing.x)>.6?at.zy:at.xy;
        vec3 emit=vec3(0.);
        if(kind==1.){
          // Fine traces on a printed board.
          vec2 g=q*5.,c=floor(g),f=fract(g)-.5;
          float h=hash(c);
          float d=h<.36?abs(f.y):h<.72?abs(f.x):abs(abs(f.x)+abs(f.y)-.5)*.7071;
          float copper=line(d,.05,pixel*4.)+line(length(f)-.17,.045,pixel*4.)*step(.8,h);
          tint=mix(tint,vec3(.43,.28,.086),clamp(copper,0.,1.)*.7);
          float run=fract((c.x+f.x+c.y+f.y)*.09-clock*.35+h*.3);
          emit=vec3(1.,.57,.13)*copper*pow(run,12.)*(.4+energy)*.42;
          gloss*=.5+.5*copper;
        }else if(kind==2.){
          vec2 f=abs(fract(q*4.6)-.5);
          float pad=1.-smoothstep(.27-pixel*4.,.27+pixel*4.,max(f.x,f.y));
          tint=mix(tint*.35,vec3(.82,.56,.3),pad);
          gloss=mix(.2,.84,pad);
        }else if(kind==3.){
          // A core of the processor. It lights up with its station.
          vec2 g=q*7.,c=floor(g);
          float h=hash(c),k=hash(floor(q*21.));
          vec2 f=abs(fract(g)-.5),m=abs(fract(q*21.)-.5);
          float gap=1.-smoothstep(.44,.47,max(f.x,f.y));
          float fine=1.-smoothstep(.36,.42,max(m.x,m.y));
          float on=glow*(.35+.65*step(.3,h))*(.6+.4*sin(clock*(1.4+3.*h)+h*40.));
          vec3 film=.5+.5*cos(6.283*(h*.35+dot(n,v)*1.3+vec3(.62,.38,.12)));
          tint=mix(vec3(.06,.079,.046),film*vec3(.54,.39,.16),.55)*(.5+.7*k);
          emit=mix(vec3(1.,.52,.12),vec3(.42,.97,.29),h)*gap*(.12+on*(.7+1.5*fine*k));
          emit+=vec3(1.,.82,.4)*pow(sin(3.1416*wave),2.)*.5;
          gloss=.55;
        }else if(kind==4.){
          // A cover plate, brushed along its diagonal and engraved with light.
          float a=q.x+q.y,b=q.x-q.y,top=step(.5,facing.y);
          gloss*=.9+.16*(hash(vec2(floor(b*60.),floor(a*1.3)))-.5)*(1.-smoothstep(.004,.03,pixel));
          float inset=max(max(q.x,q.y),a*.7071-.36);
          float groove=line(inset-2.6,.016,pixel)+line(a-2.12,.016,pixel*1.4)*step(abs(b),1.05)
            +line(a-2.32,.012,pixel*1.4)*step(abs(b),.62)+line(length(q-vec2(2.32))-.12,.014,pixel);
          groove=min(1.,groove)*top;
          tint*=1.-.8*groove;gloss*=1.-.8*groove;
          float run=fract(a*.22+abs(b)*.16-clock*.16);
          emit=mix(vec3(1.,.54,.17),vec3(.98,.75,.32),.5+.5*sin(b*1.4))*groove*(.16+.64*pow(run,6.))*(.6+energy);
        }else if(kind==5.){
          // The front of a server: vents on the left, lights on the right.
          vec2 g=q*vec2(26.,26.);
          vec2 f=abs(fract(g)-.5);
          float vent=1.-smoothstep(.26,.36,length(vec2(f.x,f.y)));
          tint*=1.-.82*vent*(1.-smoothstep(.02,.05,pixel));
        }else if(kind==6.){
          float fin=sin(at.x*62.);
          tint*=.55+.45*fin*(1.-smoothstep(.01,.03,pixel));
        }else if(kind==7.){
          // Marks printed on a chip.
          vec2 c=floor(q*vec2(9.,11.));
          float text=step(.45,hash(c))*step(.3,fract(q.y*11.))*step(fract(q.x*9.),.8);
          tint*=1.+2.6*text*step(.5,facing.y)*(1.-smoothstep(.02,.08,pixel));
        }else if(kind==8.){
          float along=at.x+at.y+at.z;
          emit=paint*(.35+1.7*pow(fract(along*.55-clock*.6),6.));
          tint*=.2;
        }
        // Large flat covers are slightly domed, so reflections slide over them.
        if(gloss>.8&&abs(facing.y)>.9)n=normalize(n+mat3(viewMatrix)*vec3(at.x-1.4,0.,at.z-1.4)*.11);
        // Light: the haze above and below, a lamp behind the viewer, and the
        // amber glow of the processor.
        vec3 light=mix(vec3(.08,.11,.073),vec3(.24,.2,.137),n.y*.5+.5);
        // Parts grow darker towards the board they stand on.
        float open=.3+.7*smoothstep(0.,2.1,min(P.y+3.,10.-P.y));
        light+=vec3(1.,.82,.59)*max(0.,dot(n,vec3(.46,.7,.55)))*mix(.28,1.,awake);
        light*=open;
        vec3 to=heart-V;
        float d=dot(to,to);
        light+=vec3(1.4,.86,.38)*(.25+.75*energy)*max(0.,dot(n,to/sqrt(d))*.8+.2)*26./(d+34.);
        float facingUs=max(dot(n,v),0.),edge=pow(1.-facingUs,4.);
        float metal=smoothstep(.7,.85,gloss);
        color=tint*light*(1.-.7*metal);
        vec3 seen=studio(reflect(-v,n))*mix(.55,1.,awake)*open;
        color+=seen*gloss*mix(mix(.05,.66,metal),1.,edge)*mix(vec3(1.),paint*1.5+.25,metal*step(gloss,.95));
        color+=mix(vec3(.23,.12,.046),vec3(.1,.27,.19),n.x*.5+.5)*edge*(.35+.4*awake);
        if(kind!=3.)emit+=paint*glow*mix(.45,1.,awake);
        color+=emit;
        // A part under the pointer lights up along its edges.
        color+=accent*heat*(.05+.95*pow(1.-facingUs,2.)+.3*metal*facingUs);
        float peak=max(color.r,max(color.g,color.b));
        color=mix(color,vec3(peak),smoothstep(1.,5.,peak)*.4);
        color=pow(1.-exp(-color*1.75),vec3(1./2.2));
        // Keep the active card bright while the opened processor recedes.
        color*=1.-.57*stage.z*smoothstep(3.,8.,length(P.xz-stage.xy));
        gl_FragColor=vec4(air(color,away,normalize(P-cameraPosition)),1.);
      }`,
  });
}

// Lines of light with moving pulses, a few pixels wide at any distance. Each
// is { from, to, along, width, color, speed, area }: `along` is the distance
// already travelled, and `area` the station which switches it on, or -1.
export function wires(shared, list, own = {}) {
  const from = [],
    to = [],
    run = [],
    tone = [];
  for (const w of list) {
    const length = Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1], w.to[2] - w.from[2]);
    from.push(...w.from);
    to.push(...w.to);
    run.push(w.along || 0, (w.along || 0) + length, w.seed ?? 0, w.speed ?? 1);
    tone.push(...ink(w.color ?? 0xf9be61).toArray(), w.width ?? 0.03);
  }
  const area = list.map((w) => w.area ?? -1);
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const part = (name, array, size) =>
    geometry.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(array), size));
  part('from', from, 3);
  part('to', to, 3);
  part('run', run, 4);
  part('tone', tone, 4);
  part('area', area, 1);
  geometry.instanceCount = list.length;
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { ...shared, alpha: { value: 1 }, wake: { value: 0 }, ...own },
    vertexShader: `
      attribute vec3 from,to;
      attribute vec4 run,tone;
      attribute float area;
      uniform vec2 frame;
      uniform float power[6];
      uniform float energy,alpha,wake;
      varying float side,along,speed,level;
      varying vec3 paint;
      varying vec2 pulse;
      void main(){
        vec4 a=modelViewMatrix*vec4(from,1.),b=modelViewMatrix*vec4(to,1.);
        float s=position.x;
        // Keep the visible part of a line which passes the camera.
        if(a.z>-.5&&b.z<-.5){float t=(a.z+.5)/(a.z-b.z);a=mix(a,b,t);s=mix(t,1.,position.x);}
        else if(b.z>-.5&&a.z<-.5){float t=(b.z+.5)/(b.z-a.z);b=mix(b,a,t);s=mix(0.,1.-t,position.x);}
        vec4 p=projectionMatrix*a,q=projectionMatrix*b;
        vec2 d=(q.xy/q.w-p.xy/p.w)*frame;
        d/=max(length(d),1e-4);
        vec4 at=mix(p,q,position.x);
        float wide=tone.w*projectionMatrix[1][1]*frame.y*.5/at.w,drawn=max(wide,1.25);
        at.xy+=vec2(-d.y,d.x)*position.y*(drawn+.75)*2./frame*at.w;
        gl_Position=at;
        side=position.y*(drawn+.75);
        speed=drawn;
        along=mix(run.x,run.y,s);
        pulse=run.zw;
        float on=area<-.5?.4+.6*energy:area>5.5?wake:power[int(area+.5)];
        float far=at.w*.017;
        level=alpha*wide/drawn*exp(-far*far)*(.2+.8*on);
        paint=tone.rgb*(.55+.45*on);
      }`,
    fragmentShader: `
      uniform float clock;
      varying float side,along,speed,level;
      varying vec3 paint;
      varying vec2 pulse;
      void main(){
        float line=1.-smoothstep(speed-.75,speed+.75,abs(side));
        float beat=pow(fract(along*.2-clock*pulse.y+pulse.x),7.);
        gl_FragColor=vec4(paint*(.3+beat*2.2)+vec3(.5)*beat*beat,line*level);
      }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

// Soft light in the haze. Each is { at, size: [w, h], color, shape, area }: 0 is
// a round glow, 1 a vertical shaft and 2 a flat ring.
export function glows(shared, list, own = {}) {
  const place = [],
    size = [],
    tone = [];
  for (const g of list) {
    place.push(...g.at);
    size.push(g.size[0] / 2, g.size[1] / 2);
    tone.push(...ink(g.color).toArray(), (g.shape || 0) + 4 * ((g.area ?? -1) + 1));
  }
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('place', new T.InstancedBufferAttribute(new Float32Array(place), 3));
  geometry.setAttribute('size', new T.InstancedBufferAttribute(new Float32Array(size), 2));
  geometry.setAttribute('tone', new T.InstancedBufferAttribute(new Float32Array(tone), 4));
  geometry.instanceCount = list.length;
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { ...shared, alpha: { value: 1 }, ...own },
    vertexShader: `
      attribute vec3 place;
      attribute vec2 size;
      attribute vec4 tone;
      uniform float power[6],focus[6];
      varying vec2 p;
      varying vec4 paint;
      void main(){
        p=position.xy;
        float area=floor(tone.w/4.+.01),shape=tone.w-4.*area;
        paint=vec4(tone.rgb,shape);
        if(area>.5){int i=int(area-.5);paint.rgb*=.06+.34*power[i]+.6*focus[i];}
        vec4 view=modelViewMatrix*vec4(place,1.);
        if(shape>1.5)view=modelViewMatrix*vec4(place+vec3(p.x*size.x,0.,p.y*size.y),1.);
        else if(shape>.5)view=modelViewMatrix*vec4(place+vec3(0.,p.y*size.y,0.),1.)+vec4(p.x*size.x,0.,0.,0.);
        else view.xy+=p*size;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      uniform float clock,alpha;
      varying vec2 p;
      varying vec4 paint;
      void main(){
        float r=length(p),light;
        if(paint.w>1.5){
          light=exp(-abs(r-.72)*16.)*.8+exp(-abs(r-.72)*70.)+.16*(1.-smoothstep(.2,.72,r))*step(r,.72);
          light*=1.-smoothstep(.86,1.,r);
        }else if(paint.w>.5){
          float x=abs(p.x);
          light=(exp(-x*5.)*.34+exp(-x*26.)*.75)*(1.-smoothstep(.6,1.,x))*(1.-smoothstep(.3,1.,abs(p.y)));
          light*=.86+.14*sin(p.y*9.-clock*2.3);
        }else{
          float f=max(0.,1.-r);
          light=f*f*(.4+.6*exp(-r*5.));
        }
        gl_FragColor=vec4(paint.rgb,light*alpha);
      }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}
