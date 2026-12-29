import * as T from 'three';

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
