import * as T from 'three';
import { rng } from './random.js';
import { range } from './timeline.js';

// The room around the exhibits. The projects stand in a hall of light columns
// over a polished floor. After the last project the columns sink, and the floor
// becomes a grid of green phosphor light which carries the timeline.

const COLUMNS = 22;
const TILE = 1.3;
const FAR = 46;

function columns(shared) {
  const rand = rng(23),
    spot = [];
  for (let i = 0; i < COLUMNS; i++)
    for (const side of [1, -1])
      spot.push(
        (i / COLUMNS) * Math.PI * 2,
        i % 2 ? 15.5 : 20,
        (i % 2 ? 7.5 : 11) + (i % 3),
        side * (0.1 + 0.8 * rand())
      );
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('spot', new T.InstancedBufferAttribute(new Float32Array(spot), 4));
  geometry.instanceCount = spot.length / 4;
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: {
        ...shared,
        spin: { value: 0 },
        grown: { value: 1 },
        reach: { value: 10 },
        sweep: { value: 0 },
        aside: { value: 1 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `
        attribute vec4 spot;
        uniform float spin,grown,reach,level,aside;
        varying vec2 q;
        varying vec3 trait;
        void main(){
          float side=sign(spot.w),a=spot.x+spin,high=spot.z*grown;
          vec4 view=modelViewMatrix*vec4(sin(a)*spot.y,level-.75+side*position.y*high,-cos(a)*spot.y,1.);
          view.x+=position.x*1.5;
          gl_Position=projectionMatrix*view;
          q=vec2(position.x*1.5,position.y*high);
          // Only the far half of the room is in front of the camera.
          float show=smoothstep(reach+2.,reach+9.,-view.z)*smoothstep(0.,.08,grown);
          float x=gl_Position.x/gl_Position.w;
          show*=mix(1.,.45+.55*smoothstep(-.35,.25,x),aside);
          trait=vec3(show*(side>0.?1.:.42),high,abs(spot.w));
          if(show<.002)gl_Position=vec4(2.,2.,2.,1.);
        }`,
      fragmentShader: `
        uniform vec3 accent;uniform float time,sweep;
        varying vec2 q;varying vec3 trait;
        void main(){
          float w=max(fwidth(q.x),.001),x=abs(q.x),y=q.y;
          float core=(1.-smoothstep(.042,.042+w*1.3,x))*min(1.,.042/w+.3);
          float glow=exp(-x*5.)*.3*(1.-smoothstep(.9,1.5,x));
          float fade=exp(-y*.24)*smoothstep(0.,.25,y)*(1.-smoothstep(trait.y*.55,trait.y,y));
          float joint=1.-.75*(1.-smoothstep(.03,.06,abs(fract(y*.45+trait.z)-.5)));
          float run=exp(-abs(y-sweep*(trait.y+2.))*1.4);
          vec3 tint=mix(vec3(1.,.5,.17),sqrt(accent),.38+.3*sin(trait.z*20.));
          vec3 c=tint*(core*joint*1.05+glow*1.25)*fade+(tint+.3)*(core+glow*.7)*run*.8*fade;
          gl_FragColor=vec4(c*trait.x*(.85+.15*sin(time*.6+trait.z*30.)),1.);
        }`,
    })
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -6;
  return mesh;
}

function grid(shared) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2 * FAR, 2 * FAR, 72, 72).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: {
        ...shared,
        open: { value: 0 },
        shift: { value: 0 },
        step_: { value: 0 },
        alpha: { value: 1 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      // The turntable covers the grid.
      stencilWrite: true,
      stencilRef: 2,
      stencilFunc: T.NotEqualStencilFunc,
      vertexShader: `
        uniform float shift,level,time;
        varying vec3 q;
        void main(){
          vec3 p=position;
          float r=length(p.xz),x=p.x+shift;
          // Far away the floor rises into slow hills.
          p.y=smoothstep(9.,26.,r)*(1.3+1.1*sin(x*.21+time*.12)*sin(p.z*.27+1.)+.7*sin(x*.11-p.z*.16+time*.09));
          q=vec3(p.x,p.y,p.z);
          p.y+=level-.62;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        uniform vec3 accent;uniform float open,shift,step_,alpha,time;
        varying vec3 q;
        float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
        float lines(vec2 g,float half_){
          vec2 w=max(fwidth(g),1e-4),d=abs(fract(g-.5)-.5);
          vec2 l=(1.-smoothstep(vec2(half_),half_+w*1.3,d))*min(vec2(1.),half_/w+.25)*(1.-smoothstep(.25,.8,w));
          return max(l.x,l.y);
        }
        void main(){
          float r=length(q.xz),front=2.6+open*${FAR}.;
          vec2 at=vec2(q.x+shift,q.z)/${TILE.toFixed(1)};
          float edge=r-front;
          if(edge>0.)discard;
          float wave=exp(edge*.55)*(1.-open);
          float thin=lines(at,.011),bold=lines(at*.25,.0045);
          vec2 id=floor(at+.5),near=(at-id)*${TILE.toFixed(1)};
          float node=exp(-dot(near,near)*260.)*step(.72,hash(id))*(.5+.5*sin(time*1.4+hash(id+5.)*40.));
          vec2 cell=floor(at);
          float tile=step(.93,hash(cell+floor(time*.35+hash(cell)*9.)))*.12;
          vec3 green=vec3(.2,.72,.32),tint=mix(green,sqrt(accent),.55);
          float fall=exp(-r*.085)*(1.-smoothstep(${FAR - 16}.,${FAR}.,r));
          vec3 c=green*thin*.42+tint*bold*.5+(tint+.25)*node*1.3+tint*tile*exp(-r*.1);
          c*=fall*1.25;
          c+=(tint*(thin+bold)*1.6+green*.14)*wave;
          // The timeline: a track of light with a ring for every milestone.
          float w=max(fwidth(q.z),.001),z=abs(q.z);
          float track=(1.-smoothstep(.022,.022+w*1.4,z))*min(1.,.022/w+.3);
          float dash=pow(fract((q.x+shift)*.11-time*.16),8.);
          c+=(tint*(.5*track+.2*exp(-z*5.))+vec3(1.,.93,.72)*track*dash*1.4)*exp(-abs(q.x)*.055);
          float m=(floor(q.x/16.+step_+.5)-step_)*16.;
          float d=length(vec2(q.x-m,q.z)),fw=max(fwidth(d),.001);
          float ring=(1.-smoothstep(.03,.03+fw*1.3,abs(d-1.5)))+.6*(1.-smoothstep(.02,.02+fw*1.3,abs(d-1.15)));
          c+=(tint+.15)*(ring*.8+.35*exp(-d*1.1))*exp(-abs(m)*.03);
          gl_FragColor=vec4(c*alpha,1.);
        }`,
    })
  );
  // The track runs from the front on one side to the distance on the other.
  mesh.rotation.y = 0.5;
  mesh.frustumCulled = false;
  mesh.renderOrder = -5;
  return mesh;
}

export function hall(shared) {
  const posts = columns(shared),
    floor = grid(shared);
  return {
    parts: [posts, floor],
    // `reach` is the distance of the camera, and `exit` how far it has left.
    update(slide, reach, exit, tall) {
      const open = range(slide, 4.2, 4.95),
        near = Math.round(slide);
      posts.visible = open < 0.7;
      Object.entries({
        spin: slide * 0.62,
        grown: 1 - range(open, 0, 0.66),
        reach,
        sweep: slide - near + 0.5,
        aside: tall ? 0 : 1,
      }).forEach(([name, value]) => (posts.material.uniforms[name].value = value));
      floor.visible = open > 0 && exit < 1;
      // The third dimension of the grid is time: it moves on with every milestone.
      Object.entries({ open, shift: slide * 16, step_: slide, alpha: 1 - range(exit, 0.35, 1) }).forEach(
        ([name, value]) => (floor.material.uniforms[name].value = value)
      );
    },
  };
}
