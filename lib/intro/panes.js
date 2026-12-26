import * as T from 'three';

// Sheets of glass with interface artwork, for the stations in the technology
// core. All of the artwork shares one canvas, painted when the core is built.
const SIZE = [2048, 1024];
const ICE = '#8fd6ff',
  VIOLET = '#9d73ff',
  LILAC = '#d3c6ff',
  MINT = '#86f3d2',
  DIM = '#7d78b8';

// Tiles: x, y, width, height
export const ART = {
  browser: [0, 0, 660, 420],
  parts: [670, 0, 660, 420],
  design: [1340, 0, 660, 420],
  phone: [0, 430, 280, 584],
  card: [290, 430, 340, 128],
  rows: [640, 430, 560, 400],
  link: [1210, 430, 300, 220],
  frame: [1520, 430, 420, 300],
};

function draw(ctx) {
  const box = (x, y, w, h, r, fill, stroke, width = 2) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  };
  const dot = (x, y, r, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
  };
  const path = (points, stroke, width = 2) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };
  const text = (str, x, y, size, fill, font = 'Arial') => {
    ctx.font = size + 'px ' + font;
    ctx.fillStyle = fill;
    ctx.fillText(str, x, y);
  };
  const fade = (x, y, w, h, from, to) => {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, from);
    g.addColorStop(1, to);
    return g;
  };
  const lock = (x, y, s, color) => {
    box(x - s * 0.5, y, s, s * 0.78, s * 0.16, color);
    ctx.strokeStyle = color;
    ctx.lineWidth = s * 0.16;
    ctx.beginPath();
    ctx.arc(x, y, s * 0.3, Math.PI, 0);
    ctx.stroke();
  };
  const mono = 'Consolas, Menlo, monospace';
  ctx.lineJoin = ctx.lineCap = 'round';

  return {
    browser() {
      box(0, 0, 660, 50, 0, '#8d7cff38');
      ['#ff8ba0', '#ffc98a', MINT].forEach((c, i) => dot(28 + i * 24, 25, 7, c));
      box(122, 12, 400, 27, 13, '#0b0a2470');
      text('/projects/[id]', 142, 32, 18, LILAC, mono);
      // Folders become routes.
      ['app', 'layout.js', 'page.js', 'projects', '[id]', 'page.js'].forEach((name, i) => {
        const x = 30 + [0, 24, 24, 24, 48, 72][i],
          y = 92 + i * 44;
        if (i)
          path(
            [
              [x - 14, y - 38 - (i === 3 ? 44 : 0)],
              [x - 14, y - 6],
              [x - 4, y - 6],
            ],
            '#8f86d6',
            2
          );
        text(name, x, y, 20, [0, 3, 4].includes(i) ? '#fff' : ICE, mono);
      });
      path(
        [
          [212, 66],
          [212, 404],
        ],
        '#8f86d655',
        2
      );
      box(236, 72, 398, 150, 12, fade(236, 72, 398, 150, '#7a4dffd0', '#48bfffb0'));
      box(258, 100, 190, 20, 10, '#ffffffe8');
      box(258, 132, 132, 12, 6, '#ffffff90');
      box(258, 172, 92, 28, 14, '#fff');
      for (let i = 0; i < 3; i++) {
        box(236 + i * 136, 240, 126, 158, 10, '#8d7cff30', '#a99cff80');
        box(248 + i * 136, 252, 102, 70, 6, i === 1 ? '#58c6ff90' : '#9a6bff80');
        box(248 + i * 136, 336, 84, 10, 5, '#ffffffb0');
        box(248 + i * 136, 356, 56, 9, 4, '#ffffff60');
      }
    },
    parts() {
      const tag = (name, x, y, w, color) => {
        box(x, y - 26, w, 25, 5, color);
        text(name, x + 8, y - 8, 17, '#0c0a22', mono);
      };
      box(28, 52, 604, 340, 12, null, ICE, 3);
      tag('<App>', 28, 50, 68, ICE);
      box(54, 88, 552, 62, 10, '#58c6ff24', ICE);
      dot(84, 119, 13, ICE);
      for (let i = 0; i < 3; i++) box(352 + i * 82, 112, 60, 13, 6, '#ffffffa0');
      box(54, 192, 330, 176, 10, '#9a6bff26', VIOLET, 3);
      tag('<Card>', 54, 190, 76, VIOLET);
      box(74, 212, 112, 134, 8, fade(74, 212, 112, 134, '#9a6bff', '#58c6ff'));
      box(206, 216, 150, 16, 8, '#ffffffe0');
      box(206, 246, 120, 11, 5, '#ffffff80');
      box(206, 266, 138, 11, 5, '#ffffff80');
      box(206, 312, 96, 32, 16, '#fff');
      box(410, 192, 196, 78, 10, '#86f3d218', MINT);
      box(430, 216, 62, 32, 16, MINT);
      dot(476, 232, 12, '#0c1a28');
      box(510, 224, 76, 13, 6, '#ffffffa0');
      box(410, 290, 196, 78, 10, '#9a6bff26', VIOLET);
      box(430, 324, 156, 8, 4, '#ffffff50');
      box(430, 324, 98, 8, 4, LILAC);
      dot(528, 328, 12, '#fff');
    },
    design() {
      const pink = '#ff8bd0';
      for (const x of [96, 392])
        path(
          [
            [x, 0],
            [x, 420],
          ],
          '#ff8bd070',
          1.5
        );
      for (const y of [66, 316])
        path(
          [
            [0, y],
            [660, y],
          ],
          '#ff8bd070',
          1.5
        );
      box(96, 66, 296, 250, 0, '#9a6bff1c', ICE, 3);
      for (const x of [96, 244, 392])
        for (const y of [66, 191, 316])
          if (x !== 244 || y !== 191) box(x - 7, y - 7, 14, 14, 2, '#fff', ICE, 3);
      // A curve with its handles.
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(126, 280);
      ctx.bezierCurveTo(170, 90, 290, 320, 360, 104);
      ctx.stroke();
      path(
        [
          [126, 280],
          [170, 126],
        ],
        LILAC,
        2
      );
      path(
        [
          [360, 104],
          [304, 262],
        ],
        LILAC,
        2
      );
      dot(170, 126, 7, VIOLET);
      dot(304, 262, 7, VIOLET);
      text('Aa', 430, 148, 98, '#fff', 'Times New Roman');
      box(434, 172, 170, 5, 2, '#ffffff70');
      ['#ffffff', LILAC, VIOLET, '#5c2fe0', ICE].forEach((c, i) => dot(450 + i * 40, 228, 16, c));
      box(434, 268, 176, 44, 8, null, pink, 2);
      text('24', 510, 298, 22, pink);
      path(
        [
          [446, 290],
          [498, 290],
        ],
        pink
      );
      path(
        [
          [546, 290],
          [598, 290],
        ],
        pink
      );
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      [
        [330, 226],
        [330, 292],
        [347, 276],
        [359, 302],
        [371, 296],
        [359, 271],
        [381, 269],
      ].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.fill();
    },
    phone() {
      box(0, 0, 280, 584, 0, fade(0, 0, 120, 584, '#231652', '#0d0b26'));
      text('9:41', 24, 32, 17, '#fff');
      box(100, 12, 80, 22, 11, '#05040f');
      box(224, 19, 30, 14, 4, null, '#fff', 2);
      box(227, 22, 19, 8, 2, '#fff');
      box(24, 66, 124, 20, 10, '#fff');
      box(24, 98, 86, 11, 5, '#ffffff70');
      dot(238, 84, 20, fade(218, 64, 40, 40, '#9a6bff', '#58c6ff'));
      box(20, 132, 240, 136, 20, fade(20, 132, 240, 136, '#8b5cff', '#3aa8ff'));
      // Progress of the day.
      ctx.lineWidth = 11;
      ctx.strokeStyle = '#ffffff50';
      ctx.beginPath();
      ctx.arc(82, 200, 36, 0, 7);
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.beginPath();
      ctx.arc(82, 200, 36, -1.57, 2.7);
      ctx.stroke();
      box(140, 172, 92, 14, 7, '#fff');
      box(140, 198, 66, 10, 5, '#ffffffa0');
      box(140, 218, 78, 10, 5, '#ffffffa0');
      for (let i = 0; i < 3; i++) {
        const y = 288 + i * 72;
        box(20, y, 240, 60, 15, '#ffffff14', '#ffffff22', 1.5);
        dot(50, y + 30, 13, i < 2 ? MINT : '#ffffff28');
        if (i < 2)
          path(
            [
              [44, y + 30],
              [48, y + 35],
              [57, y + 25],
            ],
            '#0d1626',
            3
          );
        box(78, y + 18, [120, 92, 134][i], 11, 5, '#ffffffc8');
        box(78, y + 36, [70, 110, 58][i], 8, 4, '#ffffff60');
      }
      box(20, 516, 240, 50, 25, '#ffffff16');
      [60, 113, 220].forEach((x) => dot(x, 541, 8, '#ffffff80'));
      dot(167, 541, 19, '#9a6bff');
      path(
        [
          [158, 541],
          [176, 541],
        ],
        '#fff',
        3
      );
      path(
        [
          [167, 532],
          [167, 550],
        ],
        '#fff',
        3
      );
    },
    card() {
      dot(58, 64, 26, MINT);
      path(
        [
          [46, 65],
          [55, 75],
          [72, 54],
        ],
        '#0c1a28',
        6
      );
      box(104, 38, 170, 18, 9, '#fff');
      box(104, 74, 116, 13, 6, '#ffffff80');
      ctx.strokeStyle = ICE;
      ctx.lineWidth = 5;
      for (const a of [0.5, 3.64]) {
        ctx.beginPath();
        ctx.arc(298, 64, 14, a, a + 2.2);
        ctx.stroke();
      }
    },
    rows() {
      box(0, 0, 560, 54, 0, '#58c6ff40');
      [30, 130, 300, 440].forEach((x, i) => box(x, 20, [44, 96, 84, 60][i], 14, 7, '#fff'));
      for (let r = 0; r < 7; r++) {
        const y = 54 + r * 49.4,
          open = ![1, 4, 5].includes(r);
        if (r)
          path(
            [
              [0, y],
              [560, y],
            ],
            '#8fd6ff38',
            1.5
          );
        if (open) box(0, y + 1, 560, 48, 0, '#86f3d214');
        dot(52, y + 25, 9, open ? MINT : '#ffffff30');
        [
          [130, 70 + ((r * 37) % 80)],
          [300, 60 + ((r * 23) % 50)],
          [440, 40 + ((r * 31) % 40)],
        ].forEach(([x, w]) => box(x, y + 18, w, 13, 6, open ? '#ffffffd0' : '#ffffff30'));
        if (!open) lock(526, y + 18, 18, DIM);
      }
    },
    link() {
      box(0, 0, 300, 50, 0, '#9a6bff80');
      box(24, 18, 120, 15, 7, '#fff');
      for (let r = 0; r < 4; r++) {
        const y = 76 + r * 38;
        dot(34, y, 7, r ? '#ffffff50' : MINT);
        box(58, y - 6, [120, 88, 134, 74][r], 12, 6, '#ffffffc0');
        box(226, y - 6, 48, 12, 6, '#8fd6ff90');
      }
    },
    frame() {
      // A table of numbers with a small chart of one column.
      box(0, 0, 420, 44, 0, '#9a6bff60');
      for (let c = 0; c < 4; c++) box(26 + c * 100, 16, 56, 12, 6, '#fff');
      for (let r = 0; r < 5; r++) {
        const y = 44 + r * 50;
        if (r)
          path(
            [
              [0, y],
              [420, y],
            ],
            '#b9a6ff38',
            1.5
          );
        for (let c = 0; c < 4; c++) {
          const v = ((r * 7 + c * 5) % 11) / 11;
          if (c === 2) box(218, y + 6, 88, 38, 5, 'rgba(110,190,255,' + (0.15 + 0.7 * v) + ')');
          text((v * 9.7).toFixed(2), 28 + c * 100, y + 32, 20, c ? '#efeaff' : DIM, mono);
        }
      }
    },
  };
}

export function* artwork() {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = SIZE;
  const ctx = canvas.getContext('2d'),
    paint = draw(ctx);
  for (const [name, [x, y, w, h]] of Object.entries(ART)) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    paint[name]();
    ctx.restore();
    if (name === 'design' || name === 'rows') yield;
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.NoColorSpace;
  map.premultiplyAlpha = true;
  map.anisotropy = 4;
  return map;
}

// One sheet, centered on its own origin. `body` is how much it hides, `part`
// the number of its tool, and `lit` the strength of the artwork.
export function pane(name, w, { radius = 0.07, part = 0, body = 0.62, lit = 1 } = {}) {
  const [x, y, tw, th] = ART[name],
    h = (w * th) / tw,
    geometry = new T.PlaneGeometry(w, h);
  const { uv, position } = geometry.attributes,
    form = [],
    trait = [],
    local = [];
  for (let i = 0; i < 4; i++) {
    uv.setXY(i, (x + uv.getX(i) * tw) / SIZE[0], 1 - (y + (1 - uv.getY(i)) * th) / SIZE[1]);
    local.push(position.getX(i), position.getY(i));
    form.push(w / 2, h / 2, radius);
    trait.push(part, body, lit);
  }
  geometry.setAttribute('local', new T.Float32BufferAttribute(local, 2));
  geometry.setAttribute('form', new T.Float32BufferAttribute(form, 3));
  geometry.setAttribute('trait', new T.Float32BufferAttribute(trait, 3));
  return geometry;
}

export function glazing(shared, map, own = {}) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    uniforms: {
      ...shared,
      map: { value: map },
      awake: { value: 1 },
      hot: { value: new T.Vector4() },
      accent: { value: new T.Color(0x9a7bff) },
      ...own,
    },
    vertexShader: `
      attribute vec2 local;
      attribute vec3 form,trait;
      uniform vec4 hot;
      varying vec2 spot,p;
      varying vec3 edge,V,N;
      varying vec4 look;
      void main(){
        spot=uv;p=local;edge=form;
        look=vec4(trait,dot(hot,vec4(equal(vec4(trait.x),vec4(1.,2.,3.,4.)))));
        vec4 view=modelViewMatrix*vec4(position,1.);
        V=view.xyz;
        N=normalMatrix*normal;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      uniform sampler2D map;
      uniform float awake,clock;
      uniform vec3 accent;
      varying vec2 spot,p;
      varying vec3 edge,V,N;
      varying vec4 look;
      void main(){
        vec2 d=abs(p)-edge.xy+edge.z;
        float rim=length(max(d,0.))+min(max(d.x,d.y),0.)-edge.z,px=fwidth(rim);
        float inside=1.-smoothstep(-px,px*.2,rim);
        float away=length(V),far=exp(-away*away*.0009);
        vec3 v=-V/away,n=normalize(N);
        vec3 r=reflect(-v,faceforward(n,-v,n));
        vec4 art=texture2D(map,spot);
        float up=p.y/edge.y*.5+.5;
        vec3 glass=mix(vec3(.055,.04,.15),vec3(.13,.095,.33),up*up);
        // A broad reflection crosses the sheet as it turns.
        float t=r.y*.8+r.x*.6+p.x*.12;
        float sheen=smoothstep(.05,.12,t)*(1.-smoothstep(.3,.42,t));
        glass+=vec3(.2,.19,.42)*sheen*(.35+.4*look.y);
        float line=exp(-abs(rim+.012)*80.)+.3*exp(-abs(rim)*13.);
        float lit=mix(.3,1.,awake)*look.z;
        float body=look.y*(.75+.25*sheen);
        vec3 color=glass*body*(1.-art.a)+art.rgb*lit;
        color+=mix(vec3(.5,.42,1.),accent,.4)*line*(.3+.6*awake+.8*look.w)+accent*look.w*.1;
        float alpha=min(1.,body+art.a*(1.-body)+line*.3);
        gl_FragColor=vec4(color*far,alpha)*inside;
      }`,
  });
}
