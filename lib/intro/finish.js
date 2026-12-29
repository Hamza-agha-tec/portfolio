import * as T from 'three';

// One material family for the project miniatures. Strip lights are computed in
// the shader, so chrome, lacquer and satin parts need no lights or image maps.
const vertexShader = `
varying vec3 N,P,Q;
#ifdef BOX
varying vec3 L,S;
#endif
#ifdef MAP
varying vec2 U;
#endif
uniform mat4 stand;
void main(){
  mat4 model=modelMatrix;
  #ifdef USE_INSTANCING
    model=model*instanceMatrix;
  #endif
  vec3 bend=normal;
  #ifdef BOX
    L=position;
    S=vec3(length(model[0].xyz),length(model[1].xyz),length(model[2].xyz));
    // Flat faces are slightly domed, so reflections slide over them.
    bend+=.34*position*(1.-abs(normal));
    bend/=S;
  #endif
  #ifdef MAP
    U=uv;
  #endif
  N=mat3(model)*bend;
  vec4 world=model*vec4(position,1.);
  P=world.xyz;
  Q=(stand*world).xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}`;

// Models are assembled by a line of light which rises from the turntable.
const SCAN = `
uniform float cut,level;
float cell(vec3 p){return fract(sin(dot(floor(p*13.),vec3(12.99,78.23,37.72)))*43758.55);}
float rise(vec3 q){return cut-abs(q.y-level)-.24*cell(q);}
`;

const fragmentShader = `
uniform vec3 color,accent;
uniform float metal,gloss,lit,mirror;
varying vec3 N,P,Q;
#ifdef BOX
varying vec3 L,S;
#endif
#ifdef MAP
varying vec2 U;
uniform sampler2D map;
#endif
${SCAN}
vec3 studio(vec3 r,float soft){
  vec3 c=mix(vec3(.028,.017,.01),vec3(.24,.17,.105),smoothstep(-.4,.9,r.y));
  float tilt=r.y-.24*r.x;
  c+=vec3(1.75,1.52,1.2)*(1.-smoothstep(-.02,soft,abs(tilt-.55)-.1));
  c+=vec3(1.25,.66,.25)*(1.-smoothstep(-.02,soft,abs(r.x+.6)-.075))*smoothstep(-.7,.1,r.y);
  c+=vec3(.36,.86,.46)*(1.-smoothstep(-.02,soft,abs(r.x-.68)-.1))*smoothstep(-.7,.1,r.y);
  c+=accent*.65*(1.-smoothstep(-.75,-.06,r.y));
  return c;
}
void main(){
  float left=rise(Q);
  if(left<0.)discard;
  float high=abs(Q.y-level);
  vec3 c;
  #ifdef MAP
    c=texture2D(map,U).rgb;
  #else
    vec3 v=normalize(cameraPosition-P),n=normalize(N);
    float facing=max(0.,dot(n,v));
    vec3 day=vec3(1.42,1.22,.96)*max(0.,.12+.88*dot(n,vec3(.436,.727,.531)));
    day+=mix(vec3(.09,.05,.026),vec3(.4,.3,.2),.5+.5*n.y);
    vec3 f=mix(vec3(.028,.022,.017),color,metal);
    f+=mix(vec3(.4,.24,.11),vec3(.68,.56,.42),metal)*gloss*pow(1.-facing,5.);
    vec3 r=reflect(-v,n);
    // Small bevels blur their reflections instead of flickering.
    float bevel=min(.8,length(fwidth(n)));
    c=color*day*(1.-.72*metal)+f*(1.-.5*bevel)*studio(r,.06+.5*(1.-gloss)+bevel);
    c+=accent*(.1+color)*.85*pow(max(0.,dot(n,vec3(-.553,.352,-.755))),1.5);
    // The turntable shades the lowest parts and returns some of its own light.
    c*=mix(.5,1.,smoothstep(0.,1.,high));
    c+=accent*(.06+color)*.5*exp(-2.4*high)*(.6-.4*n.y);
    #ifdef BOX
      vec3 d=(.5-abs(L))*S;
      float rim=d.x+d.y+d.z-max(d.x,max(d.y,d.z))-min(d.x,min(d.y,d.z));
      float w=.011,a=max(fwidth(rim),.0001);
      c+=(.1+.75*color)*(.35+.65*day)*(1.-smoothstep(w-a,w+a,rim))*min(1.,w/a);
    #endif
    c=mix(c,color*(1.05+.35*facing),lit);
    c=mix(1.-exp(-1.5*c),c,lit);
    if(!gl_FrontFacing)c=accent*.62;
  #endif
  c+=accent*2.2*(1.-smoothstep(0.,.2,left))*step(cut,5.);
  c*=mix(1.,.5*exp(-.62*high),mirror);
  gl_FragColor=vec4(pow(max(c,0.),vec3(.4545)),1.);
}`;

export const LEVELS = () => ({
  accent: { value: new T.Color() },
  stand: { value: new T.Matrix4() },
  level: { value: 0 },
  cut: { value: 9 },
  mirror: { value: 0 },
  time: { value: 0 },
  turn: { value: 0 },
  ratio: { value: 1 },
});

// `shared` is passed by reference, so one update reaches every part.
export function finish(shared, color, { metal = 0.5, gloss = 0.7, lit = 0, map, box } = {}) {
  const uniforms = {
    ...shared,
    color: { value: new T.Color(color) },
    metal: { value: metal },
    gloss: { value: gloss },
    lit: { value: lit },
  };
  const defines = {};
  if (box) defines.BOX = 1;
  if (map) {
    defines.MAP = 1;
    uniforms.map = { value: map };
  }
  return new T.ShaderMaterial({ uniforms, defines, vertexShader, fragmentShader });
}

// Soft halos around the parts which shine, drawn together as points.
export function halos(shared, color, count) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('size', new T.BufferAttribute(new Float32Array(count), 1));
  const points = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms: { ...shared, color: { value: new T.Color(color) } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      attribute float size;uniform mat4 stand;uniform float ratio;varying vec3 Q;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        Q=(stand*world).xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
        gl_PointSize=size*ratio*projectionMatrix[1][1]/gl_Position.w;
      }`,
      fragmentShader: `
      uniform vec3 color;uniform float mirror;varying vec3 Q;
      ${SCAN}
      void main(){
        if(rise(Q)<0.)discard;
        float d=2.*length(gl_PointCoord-.5);
        float a=.62*pow(max(0.,1.-d),2.6)*mix(1.,.4,mirror);
        gl_FragColor=vec4(pow(color,vec3(.4545))*a,1.);
      }`,
    })
  );
  points.frustumCulled = false;
  return points;
}
