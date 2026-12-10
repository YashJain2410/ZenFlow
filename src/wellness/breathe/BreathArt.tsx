import { useEffect, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext';
import type { Art } from './techniques';

export function BreathArt({ art, accent }: { art: Art; accent: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { primaryColor } = useTheme();

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 240, 240);
    ctx.strokeStyle = accent ? '#fff' : '#101014';
    ctx.fillStyle = accent ? '#fff' : primaryColor;
    ctx.lineWidth = 1.45;
    ctx.lineCap = 'round';
    const circle = (x: number, y: number, r: number, fill = false) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      if (fill) ctx.fill();
      else ctx.stroke();
    };
    if (art === 'rings') {
      for (const radius of [91, 65, 37]) circle(120, 210 - radius, radius);
      circle(120, 199, 11, true);
    } else if (art === 'sun') {
      ctx.beginPath();
      for (let step = 0; step < 24; step += 1) {
        const angle = step * Math.PI / 12;
        const x = Math.cos(angle);
        const y = Math.sin(angle);
        ctx.moveTo(120 + 16 * x, 120 + 16 * y);
        ctx.lineTo(120 + 90 * x, 120 + 90 * y);
      }
      ctx.stroke();
      circle(120, 120, 10, true);
    } else {
      ctx.beginPath();
      if (art === 'wave') {
        ctx.moveTo(14, 120);
        ctx.bezierCurveTo(90, 76, 120, 86, 120, 122);
        ctx.bezierCurveTo(120, 166, 178, 165, 226, 120);
      } else {
        ctx.moveTo(0, 90);
        ctx.bezierCurveTo(110, 69, 67, 190, 120, 190);
        ctx.bezierCurveTo(174, 190, 131, 69, 240, 90);
      }
      ctx.stroke();
      if (art === 'wave') circle(152, 151, 10, true);
      else circle(120, 190, 11, true);
    }
  }, [art, accent, primaryColor]);

  return <canvas ref={canvas} width={480} height={480} className="block w-full" aria-hidden="true" />;
}
