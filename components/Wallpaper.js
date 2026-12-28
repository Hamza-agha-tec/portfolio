import { useLayoutEffect, useRef } from 'react';

export default function Wallpaper() {
  const canvas = useRef(null);
  useLayoutEffect(() => {
    const el = canvas.current;
    function draw() {
      const h = 270,
        w = (el.width = Math.round((h * el.clientWidth) / el.clientHeight));
      el.height = h;
      const ctx = el.getContext('2d');
      let seed = 47;
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      function box(color, x, y, width, height) {
        ctx.fillStyle = color;
        ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(width), Math.ceil(height));
      }
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      ['#092735', '#246066', '#df9470', '#ffca80', '#3e8180', '#143c43', '#081e2a'].forEach((c, i) =>
        sky.addColorStop(i / 6, c)
      );
      box(sky, 0, 0, w, h);
      for (let i = 0; i < w / 3; i++) box('#fffad199', rand() * w, rand() * 68, 1, 1);
      const sun = w * 0.71;
      for (let y = -28; y <= 28; y++) {
        const radius = Math.sqrt(784 - y * y);
        if (y < 12 || y % 5) box('#ffedaa', sun - radius, 94 + y, radius * 2, 1);
      }
      for (let i = 0; i < 3; i++) {
        let noise = 0;
        for (let x = 0; x < w; x++) {
          noise = noise * 0.94 + rand() * 3 - 1.5;
          const t = x / w;
          const y =
            122 + i * 16 + noise + Math.sin(t * 18 + i) * 9 + Math.sin(t * 39) * 4 - 65 * Math.abs(0.71 - t);
          box(['#946866', '#42565c', '#193e45'][i], x, y, 1, 154 - y);
        }
      }
      for (let i = 0; i < w * 2; i++) {
        const y = rand() * 92;
        const x = rand() * w;
        box(
          Math.abs(x - sun) < rand() * (37 - y * 0.29) ? '#ffdf92aa' : '#112f4180',
          x,
          154 + y,
          rand() * 10,
          1
        );
      }
      for (let x = 0; x < w; x++) {
        const y = 239 - 100 * Math.pow(Math.abs(x / w - 0.6) * 1.65, 3) + rand() * 4;
        const ink = '#081f25';
        box(ink, x, y, 1, h);
        if (rand() < 0.14) {
          const size = rand() * 42 + 12;
          for (let j = 0; j < size; j++) {
            const r = Math.floor(j * 0.19 * rand());
            box(ink, x - r, y - size + j, 2 * r + 1, 2);
          }
        }
      }
    }
    const observer = new ResizeObserver(draw);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return <canvas aria-hidden="true" ref={canvas} />;
}
