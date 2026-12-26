import * as T from 'three';

// Soft lighting for a room which never changes. Each vertex owns one texel.
// Every pass sends one shadow ray to each lamp and one ray into the room, and
// adds the result. A few dozen passes settle into smooth shadows. Each frame
// takes a band of a pass, so the work never holds up the page. Drawing the room
// afterwards costs a single texture read.
//
// Lamps are rectangles: { at, u, v, color, both }. `u` and `v` are half extents.
// Boxes block light: { at, size, turn }.
const WIDTH = 256;

const halton = (i, base) => {
  let f = 1,
    r = 0;
  for (; i > 0; i = Math.floor(i / base)) r += (f /= base) * (i % base);
  return r;
};

export function bake(renderer, geometry, room, lamps, boxes, passes = 64) {
  const { position, normal } = geometry.attributes;
  const height = Math.ceil(position.count / WIDTH);
  const table = (attribute) => {
    const data = new Float32Array(WIDTH * height * 4);
    for (let i = 0; i < attribute.count; i++) {
      data[i * 4] = attribute.getX(i);
      data[i * 4 + 1] = attribute.getY(i);
      data[i * 4 + 2] = attribute.getZ(i);
    }
    const texture = new T.DataTexture(data, WIDTH, height, T.RGBAFormat, T.FloatType);
    texture.needsUpdate = true;
    return texture;
  };
  const target = new T.WebGLRenderTarget(WIDTH, height, {
    type: T.HalfFloatType,
    format: T.RGBAFormat,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
    depthBuffer: false,
    generateMipmaps: false,
  });
  const vector = (list) => new T.Vector3(...list);
  const uniforms = {
    places: { value: table(position) },
    facings: { value: table(normal) },
    room: { value: vector(room) },
    lampAt: { value: lamps.map((l) => vector(l.at)) },
    lampU: { value: lamps.map((l) => vector(l.u)) },
    lampV: { value: lamps.map((l) => vector(l.v)) },
    lampColor: {
      value: lamps.map((l) => new T.Vector4(...l.color, l.both ? 1 : 0)),
    },
    boxAt: {
      value: boxes.map((b) => new T.Vector4(...b.at, Math.cos(b.turn || 0))),
    },
    boxSize: {
      value: boxes.map((b) => new T.Vector4(...b.size.map((v) => v / 2), Math.sin(b.turn || 0))),
    },
    count: { value: boxes.length },
    lamps: { value: lamps.length },
    jitter: { value: new T.Vector4() },
  };
  const material = new T.ShaderMaterial({
    defines: { LAMPS: lamps.length, BOXES: boxes.length },
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    uniforms,
    vertexShader: 'void main(){gl_Position=vec4(position.xy*2.,0.,1.);}',
    fragmentShader: `
      uniform highp sampler2D places,facings;
      uniform vec3 room,lampAt[LAMPS],lampU[LAMPS],lampV[LAMPS];
      uniform vec4 lampColor[LAMPS],boxAt[BOXES],boxSize[BOXES],jitter;
      uniform int count,lamps;

      // Where the ray enters the first box, as a fraction of its length.
      float hit(vec3 from,vec3 ray){
        float first=1e4;
        for(int i=0;i<count;i++){
          vec4 at=boxAt[i],size=boxSize[i];
          vec3 p=from-at.xyz,d=ray;
          p.xz=vec2(at.w*p.x-size.w*p.z,size.w*p.x+at.w*p.z);
          d.xz=vec2(at.w*d.x-size.w*d.z,size.w*d.x+at.w*d.z);
          vec3 inv=1./(d+vec3(1e-6));
          vec3 mid=-p*inv,span=abs(inv)*size.xyz;
          vec3 near=mid-span,far=mid+span;
          float enter=max(max(near.x,near.y),near.z);
          float leave=min(min(far.x,far.y),far.z);
          if(enter<leave&&enter>.0012)first=min(first,enter);
        }
        return first;
      }

      void main(){
        ivec2 texel=ivec2(gl_FragCoord.xy);
        vec3 p=texelFetch(places,texel,0).xyz,n=texelFetch(facings,texel,0).xyz;
        if(dot(n,n)<.5)discard;
        p+=n*.004;
        vec3 total=vec3(0.);
        for(int i=0;i<lamps;i++){
          // Shift the same sequence for each lamp. Neighbors share samples, so
          // an unfinished shadow looks stepped instead of noisy.
          vec2 s=fract(jitter.xy+float(i)*vec2(.7549,.5698))*2.-1.;
          vec3 ray=lampAt[i]+lampU[i]*s.x+lampV[i]*s.y-p;
          float d2=dot(ray,ray);
          vec3 dir=ray/sqrt(d2);
          float facing=dot(n,dir);
          vec3 side=cross(lampU[i],lampV[i]);
          float area=length(side)*4.;
          float leaving=-dot(side,dir)*4./max(area,1e-5);
          leaving=lampColor[i].w>.5?abs(leaving)*.7+.3:leaving;
          if(facing<=0.||leaving<=0.)continue;
          float reach=facing*leaving*area/max(d2,.02);
          if(reach*max(lampColor[i].r,lampColor[i].b)<.0006)continue;
          if(hit(p,ray)>.985)total+=lampColor[i].rgb*reach*.3183;
        }
        // Light arriving from the ceiling, the walls and the city outside.
        vec3 up=abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.);
        vec3 a=normalize(cross(up,n)),b=cross(n,a);
        float r=sqrt(jitter.z),t=6.28318*jitter.w;
        vec3 dir=a*r*cos(t)+b*r*sin(t)+n*sqrt(1.-jitter.z);
        vec3 low=vec3(-room.x*.5,0.,-room.z),high=vec3(room.x*.5,room.y,0.);
        vec3 exits=max((low-p)/dir,(high-p)/dir);
        float wall=min(min(exits.x,exits.y),exits.z);
        vec3 end=p+dir*wall;
        float open=hit(p,dir)>wall?1.:0.;
        vec3 far;
        if(end.y>room.y-.02){
          float rim=min(room.x*.5-abs(end.x),min(-end.z,room.z+end.z));
          far=vec3(.065,.047,.13)+vec3(.62,.36,1.1)*exp(-rim*2.2);
        }else if(end.y<.02)far=vec3(.03,.026,.05);
        else if(abs(end.x)>room.x*.5-.02)far=vec3(.06,.045,.095);
        else far=mix(vec3(.21,.17,.5),vec3(.09,.08,.24),end.y/room.y);
        total+=mix(vec3(.014,.011,.022),far,open);
        gl_FragColor=vec4(total,open);
      }`,
  });
  const scene = new T.Scene(),
    camera = new T.Camera();
  scene.add(new T.Mesh(new T.PlaneGeometry(1, 1), material));
  scene.children[0].frustumCulled = false;
  // `count` passes are complete, and rows below `front` have had one more.
  const state = { texture: target.texture, count: 0, front: 0, done: false };
  // Without float targets the passes cannot be added. The room falls back to
  // plain lighting in its own shader.
  const able =
    renderer.extensions.has('EXT_color_buffer_float') ||
    renderer.extensions.has('EXT_color_buffer_half_float');
  if (!able) state.done = true;
  function use(band) {
    target.scissorTest = Boolean(band);
    if (band) target.scissor.set(0, band[0], WIDTH, band[1]);
    renderer.setRenderTarget(target);
  }
  function release() {
    uniforms.places.value.dispose();
    uniforms.facings.value.dispose();
    scene.children[0].geometry.dispose();
    material.dispose();
  }
  return Object.assign(state, {
    height,
    // Start compiling the shader, and return a test for when it is ready. The
    // target must be in use, because its color space identifies the program.
    prepare() {
      if (state.done) return null;
      use();
      renderer.compile(scene, camera);
      renderer.setRenderTarget(null);
      return () => state.done || renderer.properties.get(material).currentProgram.isReady();
    },
    step(rows = height) {
      if (state.done) return;
      const { autoClear } = renderer;
      renderer.autoClear = false;
      if (state.count + state.front === 0) {
        const color = renderer.getClearColor(new T.Color()),
          alpha = renderer.getClearAlpha();
        use();
        renderer.setClearColor(0, 0);
        renderer.clear(true, false, false);
        renderer.setClearColor(color, alpha);
      }
      while (rows > 0 && state.count < passes) {
        const k = state.count + 1,
          band = Math.min(rows, height - state.front);
        uniforms.jitter.value.set(halton(k, 2), halton(k, 3), halton(k, 5), halton(k, 7));
        use([state.front, band]);
        renderer.render(scene, camera);
        rows -= band;
        state.front += band;
        if (state.front < height) break;
        state.front = 0;
        state.count++;
      }
      renderer.setRenderTarget(null);
      renderer.autoClear = autoClear;
      if (state.count >= passes) {
        state.done = true;
        release();
      }
    },
    dispose() {
      if (!state.done) release();
      target.dispose();
    },
  });
}
