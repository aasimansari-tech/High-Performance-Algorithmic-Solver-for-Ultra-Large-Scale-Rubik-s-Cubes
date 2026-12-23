import React, { useEffect, useRef, useState } from 'react';
import { FACE_COLORS_HEX, FACE_SHORT, FaceId, RCube } from '../engine/rcubeEngine';

interface CubeCanvasProps {
  cube: RCube;
  version: number;
  viewMode: 'net' | 'isometric';
  theme: 'dark' | 'light';
  autoRotate?: boolean;
}

type Vec3 = [number, number, number];

function rotatePoint(p: Vec3, yaw: number, pitch: number): Vec3 {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);

  // Rotate around Y (yaw)
  const x1 = p[0] * cy - p[2] * sy;
  const y1 = p[1];
  const z1 = p[0] * sy + p[2] * cy;

  // Rotate around X (pitch)
  const y2 = y1 * cp - z1 * sp;
  const z2 = y1 * sp + z1 * cp;

  return [x1, y2, z2];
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

interface FaceBasis {
  id: FaceId;
  normal: Vec3;
  origin: Vec3;
  uAxis: Vec3; // column direction (c: 0 -> N)
  vAxis: Vec3; // row direction (r: 0 -> N)
}

const FACE_BASES: FaceBasis[] = [
  { id: 0, normal: [0, 1, 0], origin: [-0.5, 0.5, -0.5], uAxis: [1, 0, 0], vAxis: [0, 0, 1] },   // U
  { id: 1, normal: [0, 0, 1], origin: [-0.5, 0.5, 0.5], uAxis: [1, 0, 0], vAxis: [0, -1, 0] },   // F
  { id: 2, normal: [1, 0, 0], origin: [0.5, 0.5, 0.5], uAxis: [0, 0, -1], vAxis: [0, -1, 0] },   // R
  { id: 3, normal: [0, 0, -1], origin: [0.5, 0.5, -0.5], uAxis: [-1, 0, 0], vAxis: [0, -1, 0] }, // B
  { id: 4, normal: [-1, 0, 0], origin: [-0.5, 0.5, -0.5], uAxis: [0, 0, 1], vAxis: [0, -1, 0] }, // L
  { id: 5, normal: [0, -1, 0], origin: [-0.5, -0.5, 0.5], uAxis: [1, 0, 0], vAxis: [0, 0, -1] }, // D
];

export const CubeCanvas: React.FC<CubeCanvasProps> = ({
  cube,
  version,
  viewMode,
  theme,
  autoRotate = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [angles, setAngles] = useState<{ yaw: number; pitch: number }>({
    yaw: -0.62,
    pitch: 0.45,
  });
  const dragRef = useRef<{ active: boolean; x: number; y: number; vx: number; vy: number }>({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
  });

  // Smooth inertia + optional auto-orbit loop
  useEffect(() => {
    if (viewMode !== 'isometric') return;
    let rafId = 0;
    const tick = () => {
      const d = dragRef.current;
      if (!d.active) {
        const hasInertia = Math.abs(d.vx) > 0.0002 || Math.abs(d.vy) > 0.0002;
        if (hasInertia || autoRotate) {
          setAngles((prev) => ({
            yaw: prev.yaw + (hasInertia ? d.vx : 0) + (autoRotate ? 0.0045 : 0),
            pitch: Math.max(-1.35, Math.min(1.35, prev.pitch + (hasInertia ? d.vy : 0))),
          }));
          d.vx *= 0.92;
          d.vy *= 0.92;
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [viewMode, autoRotate]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const isDark = theme === 'dark';

    // Studio background with subtle radial spotlight
    const grad = ctx.createRadialGradient(W * 0.5, H * 0.45, 20, W * 0.5, H * 0.5, W * 0.65);
    if (isDark) {
      grad.addColorStop(0, '#141926');
      grad.addColorStop(1, '#08080a');
    } else {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, '#eef1f6');
    }
    ctx.fillStyle = grad;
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
        ctx.fillStyle = isDark ? '#020617' : '#cbd5e1';
        ctx.fillRect(fx - 2, fy - 2, facePx + 4, facePx + 4);
        drawFaceToCanvas(ctx, cube, item.id, fx, fy, facePx);

        ctx.fillStyle = isDark ? 'rgba(8, 8, 10, 0.72)' : 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(fx + 4, fy + 4, 22, 18);
        ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
        ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(FACE_SHORT[item.id], fx + 10, fy + 16);
      }
      return;
    }

    // Interactive 3D Orbit Projection
    const cx = W / 2;
    const cy = H / 2;
    const scale = Math.min(W, H) * 0.48;
    const fov = 3.2;

    const project = (p: Vec3): [number, number] => {
      const rp = rotatePoint(p, angles.yaw, angles.pitch);
      const factor = fov / (fov - rp[2]);
      return [cx + rp[0] * scale * factor, cy - rp[1] * scale * factor];
    };

    // Sort visible faces back-to-front by rotated normal.z
    const visibleFaces = FACE_BASES.map((basis) => {
      const rn = rotatePoint(basis.normal, angles.yaw, angles.pitch);
      return { basis, rn };
    })
      .filter((item) => item.rn[2] > 0.01)
      .sort((a, b) => a.rn[2] - b.rn[2]);

    const N = cube.N;
    const step = Math.max(1, Math.floor(N / 36));
    const cells = Math.ceil(N / step);

    for (const { basis, rn } of visibleFaces) {
      // Directional studio lighting
      const light = Math.max(0.62, Math.min(1.0, 0.65 + rn[1] * 0.22 + rn[2] * 0.25));
      const shadeAlpha = 1 - light;

      for (let r = 0; r < cells; r++) {
        const sr = Math.min(N - 1, r * step);
        const v0 = r / cells;
        const v1 = (r + 1) / cells;
        for (let c = 0; c < cells; c++) {
          const sc = Math.min(N - 1, c * step);
          const u0 = c / cells;
          const u1 = (c + 1) / cells;

          const pt = (u: number, v: number): Vec3 => [
            basis.origin[0] + basis.uAxis[0] * u + basis.vAxis[0] * v,
            basis.origin[1] + basis.uAxis[1] * u + basis.vAxis[1] * v,
            basis.origin[2] + basis.uAxis[2] * u + basis.vAxis[2] * v,
          ];

          const p0 = project(pt(u0, v0));
          const p1 = project(pt(u1, v0));
          const p2 = project(pt(u1, v1));
          const p3 = project(pt(u0, v1));

          ctx.beginPath();
          ctx.moveTo(p0[0], p0[1]);
          ctx.lineTo(p1[0], p1[1]);
          ctx.lineTo(p2[0], p2[1]);
          ctx.lineTo(p3[0], p3[1]);
          ctx.closePath();

          ctx.fillStyle = FACE_COLORS_HEX[cube.faces[basis.id].getRC(sr, sc)] ?? '#64748b';
          ctx.fill();

          if (shadeAlpha > 0.02) {
            ctx.fillStyle = `rgba(0, 0, 0, ${shadeAlpha.toFixed(3)})`;
            ctx.fill();
          }

          if (cells <= 28) {
            ctx.strokeStyle = isDark ? 'rgba(8, 8, 10, 0.72)' : 'rgba(15, 23, 42, 0.35)';
            ctx.lineWidth = Math.max(0.5, 1.8 - cells * 0.045);
            ctx.stroke();
          }
        }
      }
    }
  }, [cube, version, viewMode, angles, theme]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (viewMode !== 'isometric') return;
    dragRef.current = { active: true, x: e.clientX, y: e.clientY, vx: 0, vy: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || viewMode !== 'isometric') return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current.x = e.clientX;
    dragRef.current.y = e.clientY;
    dragRef.current.vx = dx * 0.0085;
    dragRef.current.vy = dy * 0.0085;
    setAngles((prev) => ({
      yaw: prev.yaw + dx * 0.0085,
      pitch: Math.max(-1.35, Math.min(1.35, prev.pitch + dy * 0.0085)),
    }));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleDoubleClick = () => {
    if (viewMode === 'isometric') {
      setAngles({ yaw: -0.62, pitch: 0.45 });
    }
  };

  const yawDeg = Math.round(((angles.yaw * 180) / Math.PI) % 360);
  const pitchDeg = Math.round((angles.pitch * 180) / Math.PI);

  return (
    <div className="canvas-hud-container">
      <canvas
        ref={canvasRef}
        width={720}
        height={450}
        className={`cube-canvas ${viewMode === 'isometric' ? 'is-draggable' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
      />
      <div className="hud-tag hud-top-left">
        {viewMode === 'isometric'
          ? '[ 3D ORBIT · DRAG TO ROTATE · DBL-CLICK RESET ]'
          : '[ 6-FACE SPATIAL NET · RGB8.8.8 ]'}
      </div>
      {viewMode === 'isometric' && (
        <div className="hud-tag hud-bottom-right">
          YAW {yawDeg}° · PITCH {pitchDeg}°
        </div>
      )}
    </div>
  );
};
