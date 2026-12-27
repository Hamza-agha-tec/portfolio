import * as T from 'three';
import { rng } from './random.js';
import { charts, direction, NEAR } from './chart.js';
import { range, spaceCamera } from './timeline.js';

export const RABAT = [-6.84, 34.02];
// The sun stands behind the planet, a little to the right of the camera.
const DAWN = 0.384;

// The planet, its atmosphere and the light over Rabat share one pass. Each pixel
// finds its own point on the sphere, so the edge stays round at any distance.
const FRAGMENT = `
  uniform sampler2D world,near,clouds,nebula;
  uniform vec4 window;
  uniform mat3 view;
  uniform vec3 eye,sun,rabat,beam,flare;
  uniform vec2 lens,shift,spin;
  uniform float drift,time,pixel,focus,rise,close;
  varying vec2 spot;
  const float PI=3.14159265;

  vec2 chart(vec3 n){return vec2(atan(n.x,n.z)/(2.*PI)+.5,asin(clamp(n.y,-1.,1.))/PI+.5);}
  // Longitude jumps from one side of the map to the other. Taking its slope from
  // a copy which jumps elsewhere keeps that line out of the picture.
  vec4 around(sampler2D map,vec2 p,float bias){
    vec2 q=vec2(fract(p.x+.5)-.5,p.y);
    vec2 dx=dFdx(p),dy=dFdy(p),ex=dFdx(q),ey=dFdy(q);
    if(abs(ex.x)+abs(ey.x)<abs(dx.x)+abs(dy.x)){dx=ex;dy=ey;}
    return textureGrad(map,p,dx*bias,dy*bias);
  }

  // Up close, the map alone would show each city as one soft spot. This breaks
  // it up into districts and streets.
  float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float streets(vec2 p){
    vec2 cell=floor(p),f=fract(p);
    float total=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 o=vec2(float(i),float(j)),c=cell+o;
      float h=hash(c);
      vec2 d=o+vec2(hash(c+7.3),hash(c+3.1))-f;
      total+=h*h*exp(-dot(d,d)*(9.+22.*h));
    }
    return total;
  }

  void main(){
    vec2 ndc=(spot*2.-1.-shift)*lens;
    vec3 ray=normalize(view*vec3(ndc,-1.));
    float along=dot(eye,ray),far2=dot(eye,eye);
    float pass=sqrt(max(far2-along*along,0.));
    if(along>0.)pass=max(pass,sqrt(far2));
    float edge=max(pixel*-along,1e-5);
    float solid=1.-smoothstep(1.-edge,1.+edge,pass);
    vec3 color=vec3(0.);

    // Air around the planet: a thin bright line, and a wide glow which spreads
    // much further where the sun is behind it.
    vec3 closest=normalize(eye-along*ray);
    float light=dot(closest,sun);
    float day=smoothstep(-.34,.26,light);
    float behind=pow(max(dot(ray,sun),0.),6.);
    float out1=max(pass-1.,0.);
    vec3 sky=mix(vec3(.2,.17,.62),vec3(.26,.56,1.),smoothstep(-.3,.12,light));
    vec3 dusk=vec3(1.,.42,.2)*exp(-pow((light+.12)/.11,2.));
    vec3 air=sky*(.13+1.25*day)*(exp(-out1/.0085)*.85+exp(-out1/.03)*.32*(.4+day));
    air+=sky*exp(-out1/.11)*(.035+.16*day*(1.+behind*2.));
    air+=dusk*exp(-out1/.01)*(.18+.9*behind);

    if(solid<1.){
      vec3 deep=texture2D(nebula,vec2(.5,.61)+(spot-.5)*vec2(.5*lens.x/lens.y,.5)+vec2(0.,view[2].y*.1)).rgb;
      color+=(deep*deep*.42+deep*.035)*rise;
      color+=air*(1.-solid);
      float s=max(dot(ray,sun),0.);
      color+=vec3(1.,.94,.86)*(smoothstep(.99988,.99996,s)*6.+exp((s-1.)*1500.)*1.6)*(1.-solid);
    }

    if(solid>0.){
      float h=sqrt(max(1.-pass*pass,0.));
      vec3 n=normalize(eye+ray*(-along-h));
      vec3 g=vec3(n.x*spin.x-n.z*spin.y,n.y,n.x*spin.y+n.z*spin.x);
      vec2 place=chart(g);
      float facing=max(dot(n,-ray),0.);
      vec4 map=around(world,place,1.),haze=around(world,place,9.);
      vec2 local=(place*vec2(360.,180.)-vec2(180.,90.)-window.xy)/window.zw;
      vec2 rim=min(local,1.-local);
      float detail=smoothstep(0.,.12,min(rim.x,rim.y));
      if(detail>0.){
        vec4 fine=texture2D(near,local);
        map=mix(map,fine,detail);
      }
      vec3 land=map.rgb*map.rgb;
      float ocean=(1.-smoothstep(.0,.03,land.r-.02))*step(land.r,land.b);
      float sunlit=dot(n,sun);
      float noon=smoothstep(-.07,.3,sunlit);

      // Clouds float above the ground, so they shift against it with the view.
      vec3 lift=normalize(g+vec3(ray.x*spin.x-ray.z*spin.y,ray.y,ray.x*spin.y+ray.z*spin.x)*-.0055/max(facing,.25));
      vec2 over=chart(lift)+vec2(drift,0.);
      float cloud=around(clouds,over,1.).r;
      // The same map, folded so that its poles are never used, adds finer detail.
      cloud*=.76+.6*around(clouds,vec2(over.x*7.,.25+.5*abs(fract(over.y*5.)*2.-1.)),1.).r;
      vec3 toward=vec3(sun.x*spin.x-sun.z*spin.y,sun.y,sun.x*spin.y+sun.z*spin.x);
      float shadow=around(clouds,chart(normalize(g+toward*.012))+vec2(drift,0.),1.5).r;
      cloud=clamp(cloud*1.1,0.,1.);

      // Moonlight from behind the camera keeps the night side readable.
      vec3 moon=normalize(eye+vec3(-1.4,1.5,0.)*length(eye)*.5);
      float glow=.35+.65*max(dot(n,moon),0.);
      vec3 dim=land/(1.+2.2*land);
      vec3 grey=vec3(dot(dim,vec3(.3,.55,.15)));
      vec3 night=mix(grey,dim,.55)*vec3(.3,.4,.86)*.21*glow+vec3(.0012,.002,.0085);
      vec3 mirror=reflect(ray,n);
      night+=vec3(.09,.12,.3)*ocean*pow(max(dot(mirror,moon),0.),9.)*.05;
      vec3 morning=mix(vec3(1.25,.52,.24),vec3(1.12,1.05,.98),smoothstep(-.02,.34,sunlit));
      vec3 lit=land*morning*noon*(1.-.62*shadow)*1.25;
      float sea=smoothstep(.02,.2,haze.b-haze.r);
      lit+=morning*sea*pow(max(dot(mirror,sun),0.),90.)*.5*noon;
      vec3 surface=mix(night,lit,smoothstep(-.12,.2,sunlit));

      // City lights: amber streets, white centers and a glow in the air above.
      float dark=1.-smoothstep(-.16,.06,sunlit);
      if(close>0.){
        vec2 at=place*vec2(360.*cos((place.y-.5)*PI),180.);
        float fine=streets(at*5.)*1.5+streets(at*13.)*1.5;
        map.a=mix(map.a,min(1.,pow(map.a,.8)*fine*1.25),close);
      }
      float spark=map.a*map.a*.55+map.a*.7;
      vec3 lamps=mix(vec3(1.,.47,.15),vec3(1.,.83,.6),smoothstep(.12,.75,map.a))*spark*1.9;
      lamps+=vec3(1.,.8,.62)*smoothstep(.6,1.,map.a)*.9;
      lamps+=vec3(1.,.42,.2)*haze.a*.5;
      surface+=lamps*dark*(.45+.55*facing)*(1.-.78*cloud);
      vec3 white=vec3(.066,.083,.18)*glow*(.35+.65*cloud);
      white+=vec3(1.,.5,.24)*haze.a*.34*dark;
      white=mix(white,morning*(.5+.5*cloud)*.92,noon);
      surface=mix(surface,white,cloud*(.62+.3*noon));

      // The air thickens towards the edge.
      float thick=1.-facing;
      float veil=pow(thick,3.4);
      float airlight=smoothstep(-.3,.24,sunlit);
      vec3 tone=mix(vec3(.13,.12,.46),vec3(.24,.52,1.),smoothstep(-.28,.14,sunlit));
      surface=mix(surface,surface*(1.-.55*veil),1.);
      surface+=tone*(veil*(.16+.9*airlight)+pow(thick,1.6)*.16*airlight);
      surface+=vec3(1.,.4,.2)*exp(-pow((sunlit+.07)/.09,2.))*(.05+.3*veil);

      // A light over Rabat, with rings which spread over the ground.
      float off=distance(g,rabat);
      if(focus>0.&&off<.2){
        float wide=pixel*(-along-h);
        float core=exp(-off*off/(.0000085+wide*wide*3.4));
        float halo=exp(-off/.0125)*.62+exp(-off/.045)*.2;
        float rings=0.;
        for(int i=0;i<3;i++){
          float t=fract(time*.16+float(i)/3.);
          float r=.092*(1.-(1.-t)*(1.-t));
          rings+=(1.-t)*(1.-t)*smoothstep(0.,.15,t)*(1.-smoothstep(wide*.5,wide*1.7+.0004,abs(off-r)));
        }
        surface+=focus*(vec3(.93,.95,1.)*core*2.4+vec3(.47,.42,1.)*halo+vec3(.5,.6,1.)*rings*.7);
      }
      color=mix(color,surface,solid);
    }

    // A thin beam stands over the city: how close does this pixel pass to it?
    if(focus>0.){
      vec3 w=eye-beam;
      float b=dot(ray,beam),d=dot(ray,w),e=dot(beam,w);
      float tall=.15*focus;
      float up=clamp((e-b*d)/max(1.-b*b,1e-4),0.,tall);
      vec3 gap=w-beam*up;
      gap-=ray*dot(ray,gap);
      float reach=length(gap),wide=pixel*-along*.75;
      float fade=pow(max(1.-up/tall,0.),1.7)*focus;
      color+=fade*(vec3(.86,.88,1.)*exp(-reach*reach/(wide*wide+4e-7))*.95+vec3(.42,.36,1.)*exp(-reach/.006)*.5);
    }

    // The glare of the sun reaches over the edge of the planet.
    vec2 glare=(spot*2.-1.-flare.xy)*vec2(lens.x/lens.y,1.);
    float r=length(glare);
    color+=flare.z*(vec3(.4,.5,1.)*.022/(r*r*5.+.03)+vec3(1.,.7,.52)*exp(-r*7.5)*.26
      +vec3(.42,.5,1.)*exp(-abs(glare.y)*42.)*exp(-abs(glare.x)*1.25)*.42*(1.-.9*solid)*flare.z*flare.z);

    // Roll the brightest parts off instead of cutting them.
    color=max(color,0.);
    color=color/(1.+color*.42);
    color=pow(color,vec3(.4545))*1.06;
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    color+=(grain-.5)*.011;
    gl_FragColor=vec4(color,1.);
  }`;

// Stars keep their places while the camera turns.
function starfield(count) {
  const rand = rng(303),
    at = [],
    seed = [];
  for (let i = 0; i < count; i++) {
    const y = rand() * 2 - 1,
      a = rand() * 6.2832,
      r = Math.sqrt(1 - y * y);
    at.push(r * Math.cos(a), y, r * Math.sin(a));
    seed.push(rand(), rand() ** 5);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(at, 3));
  geometry.setAttribute('seed', new T.Float32BufferAttribute(seed, 2));
  const points = new T.Points(
    geometry,
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      uniforms: {
        view: { value: new T.Matrix3() },
        eye: { value: new T.Vector3() },
        lens: { value: new T.Vector2() },
        shift: { value: new T.Vector2() },
        ratio: { value: 1 },
        time: { value: 0 },
        rise: { value: 1 },
      },
      vertexShader: `
        attribute vec2 seed;
        uniform mat3 view;uniform vec3 eye;uniform vec2 lens,shift;uniform float ratio,time,rise;
        varying vec3 tone;
        void main(){
          vec3 q=position*view;
          // Hide the stars behind the planet and its air.
          float along=dot(eye,position),pass=sqrt(max(dot(eye,eye)-along*along,0.));
          float open=along>0.?1.:smoothstep(1.012,1.06,pass);
          gl_Position=vec4(q.xy/lens/max(-q.z,1e-4)+shift,0.,1.);
          if(q.z>-.05||open<=0.)gl_Position=vec4(2.,2.,2.,1.);
          float bright=.3+1.1*seed.y;
          bright*=.82+.18*sin(time*(.6+2.*seed.x)+seed.x*60.);
          gl_PointSize=ratio*(1.9+4.4*seed.y);
          tone=mix(vec3(.62,.6,1.),mix(vec3(1.),vec3(1.,.82,.66),step(.82,seed.x)),smoothstep(.2,.7,seed.x))*bright*open*rise;
        }`,
      fragmentShader: `
        varying vec3 tone;
        void main(){
          float d=length(gl_PointCoord-.5)*2.;
          gl_FragColor=vec4(tone*(exp(-d*d*5.)-.0067),1.);
        }`,
    })
  );
  points.frustumCulled = false;
  points.renderOrder = 2;
  return points;
}

export function* earth(renderer, nebula, compiled, finished) {
  const [longitude, latitude] = RABAT,
    rabat = direction(longitude, latitude);
  const uniforms = {
    world: { value: null },
    near: { value: null },
    clouds: { value: null },
    nebula: { value: nebula },
    window: { value: new T.Vector4(NEAR.west, NEAR.south, NEAR.width, NEAR.height) },
    view: { value: new T.Matrix3() },
    eye: { value: new T.Vector3() },
    sun: { value: new T.Vector3() },
    rabat: { value: rabat },
    beam: { value: new T.Vector3() },
    flare: { value: new T.Vector3() },
    lens: { value: new T.Vector2() },
    shift: { value: new T.Vector2() },
    spin: { value: new T.Vector2() },
    drift: { value: 0 },
    time: { value: 0 },
    pixel: { value: 0 },
    focus: { value: 0 },
    rise: { value: 1 },
    close: { value: 0 },
  };
  const scene = new T.Scene(),
    flat = new T.Camera();
  const planet = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms,
      vertexShader: 'varying vec2 spot;void main(){spot=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: FRAGMENT,
    })
  );
  planet.frustumCulled = false;
  const stars = starfield(4200);
  scene.add(planet, stars);
  const ready = compiled(scene, flat);
  const maps = yield* charts(renderer, rabat, compiled, finished);
  for (const name in maps) uniforms[name].value = maps[name].texture;
  yield ready;

  const basis = new T.Matrix4(),
    turn = new T.Euler(),
    toSun = new T.Vector3(),
    inverse = new T.Matrix3(),
    frame = new T.Vector2(),
    axis = new T.Vector3(0, 1, 0),
    mark = new T.Vector3();
  return {
    scene,
    // Where Rabat is in the frame, from -1 to 1 on both axes.
    mark,
    draw(s, aspect, time, x, y) {
      const path = spaceCamera(s, aspect, x, y);
      const { eye, view, lens, shift, spin, flare, sun, beam } = uniforms;
      const { distance, height, yaw } = path;
      eye.value
        .set(Math.cos(height) * Math.sin(yaw), Math.sin(height), Math.cos(height) * Math.cos(yaw))
        .multiplyScalar(distance);
      view.value.setFromMatrix4(
        basis.makeRotationFromEuler(turn.set(path.tilt - height, yaw, path.roll, 'YXZ'))
      );
      const tall = Math.tan((path.fov * Math.PI) / 360);
      lens.value.set(tall * aspect, tall);
      shift.value.set(...path.shift);
      spin.value.set(Math.cos(path.spin), Math.sin(path.spin));
      beam.value.copy(rabat).applyAxisAngle(axis, path.spin);
      sun.value.set(
        Math.cos(path.sun) * Math.sin(DAWN),
        Math.sin(path.sun),
        -Math.cos(path.sun) * Math.cos(DAWN)
      );
      renderer.getDrawingBufferSize(frame);
      uniforms.pixel.value = (2 * tall) / frame.y;
      uniforms.time.value = time;
      uniforms.drift.value = -0.012 * Math.sin(time * 0.021);
      uniforms.focus.value = path.focus;
      uniforms.rise.value = path.rise;
      uniforms.close.value = 1 - range(distance, 1.2, 1.65);

      // Where the sun is in the frame, and how much of it clears the horizon.
      toSun.copy(sun.value).applyMatrix3(inverse.copy(view.value).transpose());
      const along = eye.value.dot(sun.value),
        miss = along > 0 ? 9 : Math.sqrt(Math.max(0, eye.value.lengthSq() - along * along));
      const clear = Math.max(0, Math.min(1, (miss - 0.985) / 0.06));
      flare.value.set(
        toSun.x / Math.max(-toSun.z, 0.05) / lens.value.x + shift.value.x,
        toSun.y / Math.max(-toSun.z, 0.05) / lens.value.y + shift.value.y,
        toSun.z < -0.05 ? clear * clear * (3 - 2 * clear) : 0
      );
      mark.copy(beam.value).sub(eye.value).applyMatrix3(inverse);
      mark.set(
        mark.x / -mark.z / lens.value.x + shift.value.x,
        mark.y / -mark.z / lens.value.y + shift.value.y,
        0
      );
      const own = stars.material.uniforms;
      own.view.value.copy(view.value);
      own.eye.value.copy(eye.value);
      own.lens.value.copy(lens.value);
      own.shift.value.copy(shift.value);
      own.ratio.value = frame.y / 800;
      own.time.value = time;
      own.rise.value = path.rise;
      renderer.render(scene, flat);
    },
    dispose() {
      for (const target of Object.values(maps)) target.dispose();
    },
  };
}
