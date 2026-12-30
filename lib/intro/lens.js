import * as T from 'three';

// The lens in front of the whole journey. The frame is drawn to the screen as
// usual. The lens then takes a copy, lets its brightest parts glow, and adds
// softness and motion where the mood of a chapter asks for them.

const LEVELS = 5;
const vertexShader = 'varying vec2 at;void main(){at=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
// Noise without a visible pattern, which hides the steps between dark colors.
const GRAIN = 'float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';

export function lens(renderer) {
  const scene = new T.Scene(),
    camera = new T.Camera();
  const triangle = new T.BufferGeometry();
  triangle.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new T.Mesh(triangle);
  quad.frustumCulled = false;
  scene.add(quad);

  const pass = (uniforms, fragmentShader, options) =>
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
      ...options,
    });
  const bright = pass(
    { map: { value: null }, texel: { value: new T.Vector2() }, floor: { value: 0.7 } },
    `uniform sampler2D map;uniform vec2 texel;uniform float floor;varying vec2 at;
    vec4 pick(vec2 o){
      vec3 c=texture2D(map,at+o*texel).rgb;
      float peak=max(c.r,max(c.g,c.b));
      // A single bright pixel counts for less, so stars do not flicker.
      return vec4(c*smoothstep(floor,1.,peak),1.)/(1.+peak);
    }
    void main(){
      vec4 c=pick(vec2(-1.,-1.))+pick(vec2(1.,-1.))+pick(vec2(-1.,1.))+pick(vec2(1.,1.));
      gl_FragColor=vec4(c.rgb/c.a,1.);
    }`
  );
  const down = pass(
    { map: { value: null }, texel: { value: new T.Vector2() } },
    `uniform sampler2D map;uniform vec2 texel;varying vec2 at;
    void main(){
      vec3 c=texture2D(map,at).rgb*4.;
      for(int i=0;i<4;i++){
        vec2 o=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.);
        c+=texture2D(map,at+o*texel).rgb;
      }
      gl_FragColor=vec4(c/8.,1.);
    }`
  );
  const up = pass(
    { map: { value: null }, texel: { value: new T.Vector2() }, gain: { value: 1 } },
    `uniform sampler2D map;uniform vec2 texel;uniform float gain;varying vec2 at;
    void main(){
      vec3 c=vec3(0.);
      for(int i=0;i<4;i++){
        vec2 o=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.);
        c+=texture2D(map,at+o*texel*.5).rgb*2.;
        c+=texture2D(map,at+(i<2?vec2(o.y,0.):vec2(0.,o.y))*texel).rgb;
      }
      gl_FragColor=vec4(c*gain/12.,1.);
    }`,
    { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor }
  );
  const shared = { glow: { value: null }, gain: { value: 0 } };
  // Light only: added on top of the frame which is already on the screen.
  const shine = pass(
    shared,
    `uniform sampler2D glow;uniform float gain;varying vec2 at;${GRAIN}
    void main(){
      vec3 c=texture2D(glow,at).rgb*gain;
      gl_FragColor=vec4(1.-exp(-c)+grain(gl_FragCoord.xy)/255.,1.);
    }`,
    {
      // Screen blending keeps bright parts from burning out.
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcColorFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
    }
  );
  // Light, softness and motion: one loop gathers all of them.
  const gather = pass(
    {
      ...shared,
      map: { value: null },
      aspect: { value: 1 },
      center: { value: new T.Vector2(0.5, 0.5) },
      subject: { value: new T.Vector4(0.5, 0.5, 1, 1) },
      soft: { value: 0 },
      rush: { value: 0 },
      split: { value: 0 },
    },
    `uniform sampler2D map,glow;uniform float gain,aspect,soft,rush,split;uniform vec2 center;uniform vec4 subject;
    varying vec2 at;${GRAIN}
    void main(){
      float n=grain(gl_FragCoord.xy);
      vec2 d=at-center;
      float edge=smoothstep(.04,.62,length(d*vec2(aspect,1.)));
      float blur=soft*smoothstep(.75,2.,length((at-subject.xy)/subject.zw));
      vec3 sum=vec3(0.),weight=vec3(0.);
      float turn=n*6.2832;
      for(int i=0;i<10;i++){
        float t=(float(i)+n)*.1;
        float a=float(i)*2.39996+turn;
        vec2 o=-d*edge*(rush*t+split*(t-.5))+vec2(cos(a)/aspect,sin(a))*sqrt(t)*blur;
        // Red leans outwards and blue inwards, as at the edge of real glass.
        vec3 w=mix(vec3(1.),max(vec3(0.),1.-abs(t-vec3(.18,.5,.82))*2.6),min(1.,split*60.));
        sum+=texture2D(map,at+o).rgb*w;
        weight+=w;
      }
      vec3 c=sum/weight,l=1.-exp(-texture2D(glow,at).rgb*gain);
      gl_FragColor=vec4(c+l*(1.-c)+(n-.5)/255.,1.);
    }`
  );

  let copy,
    targets = [],
    aspect = 1;
  const origin = new T.Vector2();
  const type =
    renderer.extensions.has('EXT_color_buffer_float') ||
    renderer.extensions.has('EXT_color_buffer_half_float')
      ? T.HalfFloatType
      : T.UnsignedByteType;
  function run(material, target) {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  }
  function free() {
    copy?.dispose();
    targets.forEach((target) => target.dispose());
    targets = [];
  }

  return {
    // Slow devices leave out the gathered effects first (1), then the light (0).
    level: 2,
    // Every material on a mesh, to prepare the shaders: the light, which is collected in
    // smaller pictures, and what is drawn to the screen.
    get parts() {
      return [
        [bright, down, up],
        [shine, gather],
      ].map((materials, last) => {
        const group = new T.Scene();
        if (!last) group.userData.target = targets[0];
        for (const material of materials) group.add(new T.Mesh(triangle, material));
        return group;
      });
    },
    resize(width, height) {
      free();
      aspect = width / height;
      copy = new T.FramebufferTexture(width, height);
      copy.minFilter = copy.magFilter = T.LinearFilter;
      for (let i = 1; i <= LEVELS; i++)
        targets.push(
          new T.WebGLRenderTarget(Math.max(1, width >> i), Math.max(1, height >> i), {
            type,
            depthBuffer: false,
            magFilter: T.LinearFilter,
            minFilter: T.LinearFilter,
          })
        );
    },
    // `speed` is the movement along the scroll, in screens per second.
    draw(look, speed) {
      if (!this.level || !copy) return;
      renderer.copyFramebufferToTexture(origin, copy);
      const { image } = copy;
      bright.uniforms.map.value = copy;
      bright.uniforms.floor.value = look.floor;
      bright.uniforms.texel.value.set(1 / image.width, 1 / image.height);
      run(bright, targets[0]);
      for (let i = 1; i < LEVELS; i++) {
        const from = targets[i - 1];
        down.uniforms.map.value = from.texture;
        down.uniforms.texel.value.set(1 / from.width, 1 / from.height);
        run(down, targets[i]);
      }
      for (let i = LEVELS - 1; i > 0; i--) {
        const from = targets[i];
        up.uniforms.map.value = from.texture;
        up.uniforms.gain.value = 0.92;
        up.uniforms.texel.value.set(1 / from.width, 1 / from.height);
        run(up, targets[i - 1]);
      }
      shared.glow.value = targets[0].texture;
      shared.gain.value = look.glow * 0.42;
      const rush = look.rush * Math.max(-0.05, Math.min(0.11, speed * 0.022)),
        split = look.split * 0.02,
        soft = look.soft * 0.001;
      if (this.level > 1 && (Math.abs(rush) > 0.0015 || split > 0.0005 || soft > 0.0004)) {
        const u = gather.uniforms;
        u.map.value = copy;
        u.aspect.value = aspect;
        u.rush.value = rush;
        u.split.value = split;
        u.soft.value = soft;
        u.subject.value.fromArray(look.subject);
        run(gather, null);
      } else run(shine, null);
    },
    dispose() {
      free();
      triangle.dispose();
      for (const material of [bright, down, up, shine, gather]) material.dispose();
    },
  };
}
