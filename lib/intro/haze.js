import * as T from 'three';
import { MUG } from './desk.js';
import { float, WINDOW } from './surfaces.js';

// What floats in the air above the desk: dust, and the steam of the coffee.

// Specks of dust. They drift slowly and only show where the sun meets them.
export function motes(rand) {
  const seeds = Float32Array.from({ length: 1800 }, rand);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(seeds, 3));
  const points = new T.Points(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { clock: { value: 0 }, height: { value: 1 } },
      vertexShader: `
        uniform float clock,height;
        varying float strength;
        ${WINDOW}
        void main(){
          vec3 q=position;
          float turn=q.x*61.+q.z*17.;
          vec3 p=fract(q+clock*vec3(.0021,-.0032,.0014)*(.5+q.yzx))*vec3(5.4,3.2,5.2)+vec3(-3.,.05,-2.);
          p+=.05*vec3(sin(clock*.31+turn),cos(clock*.23+turn*1.3),sin(clock*.19+turn*2.));
          vec4 view=viewMatrix*vec4(p,1.);
          float size=(.0035+.0065*q.y*q.y*q.y)*height*projectionMatrix[1][1]/-view.z;
          strength=blinds(p)*(.3+.7*q.z)*(.6+.4*sin(clock*.7+turn))*min(1.,size*.5);
          strength*=smoothstep(.4,1.4,-view.z);
          gl_PointSize=max(2.,size);
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader: `
        varying float strength;
        void main(){
          float far=length(gl_PointCoord-.5);
          gl_FragColor=vec4(vec3(1.,.74,.4),strength*(1.-smoothstep(.12,.5,far)));
        }`,
    })
  );
  points.frustumCulled = false;
  return points;
}

// The steam of the coffee: one sheet which turns to the visitor. Two layers of noise
// rise through each other at different speeds, and the sun colors what it reaches.
const CUP = { y: 0.55, wide: 0.8, high: 1.35 };
export function vapor(grain) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { clock: { value: 0 }, grain: { value: grain } },
      vertexShader: `
        varying vec2 at;
        varying vec3 p;
        void main(){
          at=uv;
          vec3 cup=vec3(${float(MUG.x)},${float(CUP.y)},${float(MUG.z)});
          vec2 side=normalize(vec2(cameraPosition.z-cup.z,cup.x-cameraPosition.x));
          p=cup+vec3(side.x,0.,side.y)*position.x*${float(CUP.wide)}+vec3(0.,position.y*${float(CUP.high)},0.);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        varying vec2 at;
        varying vec3 p;
        uniform sampler2D grain;
        uniform float clock;
        ${WINDOW}
        float wool(vec2 q){return texture2D(grain,q).g;}
        void main(){
          float up=at.y;
          // The column leans and curls more the higher it gets.
          float sway=(wool(vec2(.13,up*.21-clock*.021))-.5)*.62*up+(wool(vec2(.61,up*.6-clock*.05))-.5)*.2*up;
          float x=at.x-.5+sway;
          float bend=wool(vec2(x*.5,up*.34-clock*.037))-.5;
          float a=wool(vec2(x*.62+bend*.35+.2,up*.27-clock*.052));
          float b=wool(vec2(x*1.1-bend*.5+.7,up*.43-clock*.083));
          float thread=1.-abs(a+b*.55-.76)*3.4;
          float body=exp(-pow(abs(x)/(.12+.2*up),2.)*1.7);
          float amount=body*smoothstep(.05,1.,thread)*smoothstep(0.,.1,up)*(1.-smoothstep(.3,.95,up));
          vec3 color=vec3(.55,.40,.27)+vec3(.75,.44,.17)*blinds(p);
          gl_FragColor=vec4(color,amount*.6);
        }`,
    })
  );
  mesh.frustumCulled = false;
  return mesh;
}
