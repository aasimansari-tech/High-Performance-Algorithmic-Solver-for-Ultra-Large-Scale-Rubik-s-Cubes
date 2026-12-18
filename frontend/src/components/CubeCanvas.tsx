import React, { useEffect, useRef } from 'react';
import { FACE_COLORS_HEX, FACE_SHORT, FaceId, RCube } from '../engine/rcubeEngine';

interface CubeCanvasProps {
  cube: RCube;
  version: number;
  viewMode: 'net' | 'isometric';
  onExportPng?: () => void;
}

function drawFaceToCanvas(
  ctx: CanvasRenderingContext2D,
  cube: RCube,
  faceId: FaceId,
  x: number,
  y: number,
  sizePx: number
) {
  const N = cube.N;
  const face = cube.faces[faceId];

  if (N <= 48) {
    const cell = sizePx / N;
    const gap = N <= 16 ? Math.max(1, cell * 0.06) : 0;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const color = face.getRC(r, c);
        ctx.fillStyle = FACE_COLORS_HEX[color] ?? '#64748b';
        ctx.fillRect(
          x + c * cell + gap * 0.5,
          y + r * cell + gap * 0.5,
          Math.max(1, cell - gap),
          Math.max(1, cell - gap)
        );
      }
    }
  } else {
    const px = Math.floor(sizePx);
    const img = ctx.createImageData(px, px);
    const rgbMap: Array<[number, number, number]> = [
      [248, 250, 252],
      [34, 197, 94],
      [239, 68, 68],
      [59, 130, 246],
      [249, 115, 22],
      [250, 204, 21],
    ];
    for (let py = 0; py < px; py++) {
      const r = Math.floor((py * N) / px);
      for (let pxx = 0; pxx < px; pxx++) {
        const c = Math.floor((pxx * N) / px);
        const col = rgbMap[face.getRC(r, c) % 6];
        const idx = (py * px + pxx) * 4;
        img.data[idx] = col[0];
        img.data[idx + 1] = col[1];
        img.data[idx + 2] = col[2];
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, x, y);
  }
}

export const CubeCanvas: React.FC<CubeCanvasProps> = ({ cube, version, viewMode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, W, H);

    if (viewMode === 'net') {
      const gap = 8;
      const facePx = Math.floor(Math.min((W - 5 * gap) / 4, (H - 4 * gap) / 3));
      const offsetX = Math.floor((W - (4 * facePx + 3 * gap)) / 2);
      const offsetY = Math.floor((H - (3 * facePx + 2 * gap)) / 2);

      const layout: Array<{ id: FaceId; gx: number; gy: number }> = [
        { id: 0, gx: 1, gy: 0 },
        { id: 4, gx: 0, gy: 1 },
        { id: 1, gx: 1, gy: 1 },
        { id: 2, gx: 2, gy: 1 },
        { id: 3, gx: 3, gy: 1 },
        { id: 5, gx: 1, gy: 2 },
      ];

      for (const item of layout) {
        const fx = offsetX + item.gx * (facePx + gap);
        const fy = offsetY + item.gy * (facePx + gap);
        ctx.fillStyle = '#020617';
        ctx.fillRect(fx - 2, fy - 2, facePx + 4, facePx + 4);
        drawFaceToCanvas(ctx, cube, item.id, fx, fy, facePx);

        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(fx + 4, fy + 4, 22, 18);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 11px ui-monospace, monospace';
        ctx.fillText(FACE_SHORT[item.id], fx + 10, fy + 16);
      }
    } else {
      // 3D Isometric projection of U (top), F (front-left), R (front-right)
      const cx = W / 2;
      const cy = H / 2 + 12;
      const size = Math.min(W, H) * 0.34;
      const cos30 = Math.cos(Math.PI / 6);
      const sin30 = Math.sin(Math.PI / 6);
      const N = cube.N;
      const step = Math.max(1, Math.floor(N / 48));
      const cells = Math.ceil(N / step);

      const project = (x: number, y: number, z: number): [number, number] => [
        cx + (x - z) * cos30 * size,
        cy + (x + z) * sin30 * size - y * size,
      ];

      const drawQuad = (
        p0: [number, number],
        p1: [number, number],
        p2: [number, number],
        p3: [number, number],
        color: string,
        shade = 1
      ) => {
        ctx.beginPath();
        ctx.moveTo(p0[0], p0[1]);
        ctx.lineTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.lineTo(p3[0], p3[1]);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        if (shade < 1) {
          ctx.fillStyle = `rgba(0,0,0,${1 - shade})`;
          ctx.fill();
        }
        if (cells <= 32) {
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = Math.max(0.5, 1.8 - cells * 0.04);
          ctx.stroke();
        }
      };

      // U face (y = +0.5, z from -0.5 to +0.5, x from -0.5 to +0.5)
      for (let r = 0; r < cells; r++) {
        const sr = Math.min(N - 1, r * step);
        const z0 = -0.5 + r / cells;
        const z1 = -0.5 + (r + 1) / cells;
        for (let c = 0; c < cells; c++) {
          const sc = Math.min(N - 1, c * step);
          const x0 = -0.5 + c / cells;
          const x1 = -0.5 + (c + 1) / cells;
          const col = FACE_COLORS_HEX[cube.faces[0].getRC(sr, sc)];
          drawQuad(
            project(x0, 0.5, z0),
            project(x1, 0.5, z0),
            project(x1, 0.5, z1),
            project(x0, 0.5, z1),
            col,
            1.0
          );
        }
      }

      // F face (z = +0.5)
      for (let r = 0; r < cells; r++) {
        const sr = Math.min(N - 1, r * step);
        const y0 = 0.5 - r / cells;
        const y1 = 0.5 - (r + 1) / cells;
        for (let c = 0; c < cells; c++) {
          const sc = Math.min(N - 1, c * step);
          const x0 = -0.5 + c / cells;
          const x1 = -0.5 + (c + 1) / cells;
          const col = FACE_COLORS_HEX[cube.faces[1].getRC(sr, sc)];
          drawQuad(
            project(x0, y0, 0.5),
            project(x1, y0, 0.5),
            project(x1, y1, 0.5),
            project(x0, y1, 0.5),
            col,
            0.9
          );
        }
      }

      // R face (x = +0.5)
      for (let r = 0; r < cells; r++) {
        const sr = Math.min(N - 1, r * step);
        const y0 = 0.5 - r / cells;
        const y1 = 0.5 - (r + 1) / cells;
        for (let c = 0; c < cells; c++) {
          const sc = Math.min(N - 1, c * step);
          const z0 = 0.5 - c / cells;
          const z1 = 0.5 - (c + 1) / cells;
          const col = FACE_COLORS_HEX[cube.faces[2].getRC(sr, sc)];
          drawQuad(
            project(0.5, y0, z0),
            project(0.5, y0, z1),
            project(0.5, y1, z1),
            project(0.5, y1, z0),
            col,
            0.78
          );
        }
      }
    }
  }, [cube, version, viewMode]);

  return (
    <canvas
      ref={canvasRef}
      width={680}
      height={440}
      className="cube-canvas"
    />
  );
};
