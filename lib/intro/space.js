import * as T from 'three';
import { rng } from './random.js';

// A seeded, layered dust cloud behind the planet, painted once by the GPU. Call
// `paint` when the test from `prepare` succeeds.
export function sky(renderer) {
  const rand = rng(7123);
  const field = new T.DataTexture(
    Uint8Array.from({ length: 65536 }, () => rand() * 256),
    256,
    256,
    T.RedFormat
  );
  field.needsUpdate = true;
  const target = new T.WebGLRenderTarget(1440, 900, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    wrapS: T.MirroredRepeatWrapping,
    wrapT: T.MirroredRepeatWrapping,
  });
  const brush = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { field: { value: field } },
      vertexShader: 'varying vec2 spot;void main(){spot=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `
        uniform highp sampler2D field;
        varying vec2 spot;
        float pick(ivec2 at){
          int k=at.x+at.y*256;
          return texelFetch(field,ivec2(k,k>>8)&255,0).r;
        }
        float n(vec2 p){
          ivec2 i=ivec2(floor(p));
          vec2 f=smoothstep(0.,1.,fract(p));
          return mix(mix(pick(i),pick(i+ivec2(1,0)),f.x),mix(pick(i+ivec2(0,1)),pick(i+1),f.x),f.y);
        }
        void main(){
          float x=spot.x-.5,y=.58-spot.y;
          float plume=y+.27*x-.28*x*x,far=x*x*2.+y*y;
          float f=n(vec2(6.*x,7.*y));
          vec2 d=vec2(7.*x+f,10.*plume+f*1.78);
          float cloud=.46*n(d)+.28*n(d*2.)+.15*n(d*vec2(5.,4.))+.08*n(d*vec2(11.,9.))+.03*n(d*vec2(34.,31.));
          float mist=pow(cloud,2.5)*exp(-abs(plume+f*.14-.075)*12.)*exp(-far*2.);
          float halo=exp(-far*12.),core=exp(-far*42.);
          float horizon=exp(-abs(y-.403-.073*cos(9.*x))*17.);
          // Fine grain hides the steps between dark colors.
          ivec2 at=ivec2(gl_FragCoord.xy);
          float grain=(fract(pick(at)+pick(at+(at.yx>>8)*ivec2(57,91)+19))-.5)*4.;
          vec3 c=vec3(5.,5.,13.)+grain+halo*vec3(33.,22.,85.)+mist*vec3(113.,74.,213.)
            +core*vec3(52.,45.,60.)+horizon*vec3(35.,24.,79.);
          gl_FragColor=vec4(c/255.,1.);
        }`,
    })
  );
  const scene = new T.Scene(),
    camera = new T.Camera();
  brush.frustumCulled = false;
  scene.add(brush);
  const use = (work) => {
    renderer.setRenderTarget(target);
    const result = work();
    renderer.setRenderTarget(null);
    return result;
  };
  return {
    texture: target.texture,
    // Start on the shader. The target must be in use, because its color space
    // identifies the program.
    prepare: (compiled) => use(() => compiled(scene, camera, scene)),
    paint() {
      use(() => renderer.render(scene, camera));
      for (const o of [brush.geometry, brush.material, field]) o.dispose();
    },
    dispose: () => target.dispose(),
  };
}

// Fills the frame behind everything else. It is drawn after the solid parts of
// a scene, so the pixels they cover cost nothing.
export function backdrop(uniforms, fragmentShader) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      uniforms,
      vertexShader: 'varying vec2 spot;void main(){spot=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader,
    })
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return mesh;
}
