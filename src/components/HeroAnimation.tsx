import React, { useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  label?: string;
  pulse?: number;
}

interface TrackingPoint {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  label: string;
  focalVal: string;
}

export const HeroAnimation: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let width = 0;
    let height = 0;

    // Handle resizing
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width: entryWidth, height: entryHeight } = entry.contentRect;
        width = entryWidth;
        height = entryHeight;
        canvas.width = entryWidth * window.devicePixelRatio;
        canvas.height = entryHeight * window.devicePixelRatio;
        canvas.style.width = `${entryWidth}px`;
        canvas.style.height = `${entryHeight}px`;
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
      }
    });

    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    // Initialize particles (nodes representing camera trackers)
    const particleCount = 28;
    const particles: Particle[] = [];
    const colors = ["rgba(139, 92, 246, 0.4)", "rgba(99, 102, 241, 0.4)", "rgba(6, 182, 212, 0.4)"];
    const labels = ["PT_ZOOM_A", "PT_FOCUS_FLUX", "LENS_K1", "COORD_Z", "RAY_CAST_X", "FRAME_REF_01", "ISO_VAL", "APERTURE_C"];

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * 800,
        y: Math.random() * 250,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        size: Math.random() * 2 + 1,
        color: colors[Math.floor(Math.random() * colors.length)],
        label: Math.random() > 0.75 ? labels[Math.floor(Math.random() * labels.length)] : undefined,
        pulse: Math.random() * Math.PI
      });
    }

    // Interactive tracker crosshairs
    const trackingPoints: TrackingPoint[] = [
      { x: 150, y: 80, targetX: 180, targetY: 90, label: "CAM_TRACK_01", focalVal: "F: 35mm" },
      { x: 650, y: 140, targetX: 620, targetY: 155, label: "CAM_TRACK_02", focalVal: "D: 2.4m" },
      { x: 400, y: 50, targetX: 410, targetY: 40, label: "CENTER_VECTOR", focalVal: "θ: 12.4°" }
    ];

    let scanLineY = 0;
    let scanDirection = 1;

    // Animation loop
    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // 1. Draw subtle background coordinate grid mapping
      ctx.strokeStyle = "rgba(30, 41, 59, 0.15)";
      ctx.lineWidth = 1;
      const gridSize = 40;
      for (let x = 0; x < width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // 2. Scanline Animation (Vision AI Scanning bar)
      scanLineY += 0.8 * scanDirection;
      if (scanLineY > height) {
        scanLineY = height;
        scanDirection = -1;
      } else if (scanLineY < 0) {
        scanLineY = 0;
        scanDirection = 1;
      }

      const scanGrad = ctx.createLinearGradient(0, scanLineY - 15, 0, scanLineY + 15);
      scanGrad.addColorStop(0, "rgba(99, 102, 241, 0)");
      scanGrad.addColorStop(0.5, "rgba(99, 102, 241, 0.04)");
      scanGrad.addColorStop(1, "rgba(99, 102, 241, 0)");
      ctx.fillStyle = scanGrad;
      ctx.fillRect(0, scanLineY - 15, width, 30);

      ctx.strokeStyle = "rgba(139, 92, 246, 0.15)";
      ctx.beginPath();
      ctx.moveTo(0, scanLineY);
      ctx.lineTo(width, scanLineY);
      ctx.stroke();

      // 3. Update & Draw Particles (Nodes)
      particles.forEach((p) => {
        // Boundaries bounce gently
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;

        // Keep inside bounds just in case of resize
        if (p.x < 0) p.x = 0;
        if (p.x > width) p.x = width;
        if (p.y < 0) p.y = 0;
        if (p.y > height) p.y = height;

        p.pulse = (p.pulse || 0) + 0.02;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();

        // Draw particle node text labels sometimes (representing math/properties)
        if (p.label) {
          ctx.font = "8px monospace";
          ctx.fillStyle = "rgba(148, 163, 184, 0.25)";
          ctx.fillText(p.label, p.x + 8, p.y + 3);
        }
      });

      // 4. Draw connecting node network paths
      ctx.lineWidth = 0.5;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 110) {
            const alpha = (1 - dist / 110) * 0.15;
            ctx.strokeStyle = `rgba(99, 102, 241, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }

      // 5. Draw realistic tracker brackets / crosshairs
      trackingPoints.forEach((tp) => {
        // Slowly drift toward target and pick a new target occasionally
        tp.x += (tp.targetX - tp.x) * 0.01;
        tp.y += (tp.targetY - tp.y) * 0.01;

        if (Math.abs(tp.x - tp.targetX) < 5 && Math.abs(tp.y - tp.targetY) < 5) {
          tp.targetX = Math.max(50, Math.min(width - 50, tp.x + (Math.random() - 0.5) * 150));
          tp.targetY = Math.max(30, Math.min(height - 30, tp.y + (Math.random() - 0.5) * 80));
        }

        const size = 6;
        ctx.strokeStyle = "rgba(6, 182, 212, 0.4)";
        ctx.lineWidth = 1;

        // Draw brackets
        // Top-left
        ctx.beginPath();
        ctx.moveTo(tp.x - size, tp.y - size + 2);
        ctx.lineTo(tp.x - size, tp.y - size);
        ctx.lineTo(tp.x - size + 2, tp.y - size);
        ctx.stroke();

        // Top-right
        ctx.beginPath();
        ctx.moveTo(tp.x + size, tp.y - size + 2);
        ctx.lineTo(tp.x + size, tp.y - size);
        ctx.lineTo(tp.x + size - 2, tp.y - size);
        ctx.stroke();

        // Bottom-left
        ctx.beginPath();
        ctx.moveTo(tp.x - size, tp.y + size - 2);
        ctx.lineTo(tp.x - size, tp.y + size);
        ctx.lineTo(tp.x - size + 2, tp.y + size);
        ctx.stroke();

        // Bottom-right
        ctx.beginPath();
        ctx.moveTo(tp.x + size, tp.y + size - 2);
        ctx.lineTo(tp.x + size, tp.y + size);
        ctx.lineTo(tp.x + size - 2, tp.y + size);
        ctx.stroke();

        // Center dot
        ctx.fillStyle = "rgba(239, 68, 68, 0.4)";
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, 1.5, 0, Math.PI * 2);
        ctx.fill();

        // Tracking Point Metadata Labels
        ctx.font = "8px monospace";
        ctx.fillStyle = "rgba(6, 182, 212, 0.45)";
        ctx.fillText(tp.label, tp.x + size + 4, tp.y - 2);
        ctx.fillStyle = "rgba(139, 92, 246, 0.45)";
        ctx.fillText(tp.focalVal, tp.x + size + 4, tp.y + 6);
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <div 
      ref={containerRef}
      className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden select-none z-0 rounded-3xl"
      style={{ minHeight: "180px" }}
    >
      <canvas 
        ref={canvasRef} 
        className="block w-full h-full mix-blend-screen opacity-70"
      />
      {/* Background gradients for blending */}
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950 to-transparent pointer-events-none" />
      <div className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-slate-950 to-transparent pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-slate-950 to-transparent pointer-events-none" />
    </div>
  );
};
