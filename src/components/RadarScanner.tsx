import { useEffect, useRef, useState } from "react";

interface Blip {
  x: number;
  y: number;
  distance: number;
  angle: number;
  intensity: number;
  id: number;
}

export default function RadarScanner() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [objectsCount, setObjectsCount] = useState(247);
  const [cpu, setCpu] = useState(24);
  const [mem, setMem] = useState(91);
  const [temp, setTemp] = useState(34);
  const [timeStr, setTimeStr] = useState("");
  const angleRef = useRef<number>(0);
  const blipsRef = useRef<Blip[]>([]);

  // Update clock and simulate slight telemetry fluctuations
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }));
      
      // Minor realistic fluctuations for immersion
      setCpu(prev => Math.max(12, Math.min(68, Math.floor(prev + (Math.random() - 0.5) * 6))));
      setMem(prev => Math.max(85, Math.min(95, Math.floor(prev + (Math.random() - 0.5) * 2))));
      setTemp(prev => Math.max(32, Math.min(38, Math.floor(prev + (Math.random() - 0.5) * 1.5))));
      setObjectsCount(prev => Math.max(240, Math.min(252, Math.floor(prev + (Math.random() > 0.8 ? (Math.random() > 0.5 ? 1 : -1) : 0)))));
    }, 1000);

    // Initial 4 target blips on radar
    blipsRef.current = [
      { id: 1, x: 0, y: 0, distance: 0.65, angle: 0.8, intensity: 0.9 },
      { id: 2, x: 0, y: 0, distance: 0.35, angle: 2.1, intensity: 0.75 },
      { id: 3, x: 0, y: 0, distance: 0.85, angle: 4.3, intensity: 0.8 },
      { id: 4, x: 0, y: 0, distance: 0.5, angle: 5.6, intensity: 0.6 },
    ];

    return () => clearInterval(timer);
  }, []);

  // Radar circular sweep logic
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = 200;
    canvas.width = size * window.devicePixelRatio;
    canvas.height = size * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    const radius = size / 2 - 10;
    const cx = size / 2;
    const cy = size / 2;

    let animId: number;

    const render = () => {
      // Slight decay trails
      ctx.fillStyle = "rgba(5, 8, 17, 0.15)";
      ctx.fillRect(0, 0, size, size);

      // Draw concentric radar grids
      ctx.strokeStyle = "rgba(6, 182, 212, 0.08)";
      ctx.lineWidth = 1;

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.66, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.33, 0, Math.PI * 2);
      ctx.stroke();

      // Crosshairs
      ctx.beginPath();
      ctx.moveTo(cx - radius, cy);
      ctx.lineTo(cx + radius, cy);
      ctx.moveTo(cx, cy - radius);
      ctx.lineTo(cx, cy + radius);
      ctx.stroke();

      // Update Sweep Line Angle
      angleRef.current = (angleRef.current + 0.018) % (Math.PI * 2);

      // Draw sweeping gradient wedge
      const wedgeCount = 35;
      for (let i = 0; i < wedgeCount; i++) {
        const currentAngle = angleRef.current - (i * 0.012);
        const opacity = (1 - (i / wedgeCount)) * 0.25;

        ctx.strokeStyle = `rgba(6, 182, 212, ${opacity})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(
          cx + Math.cos(currentAngle) * radius,
          cy + Math.sin(currentAngle) * radius
        );
        ctx.stroke();
      }

      // Draw blinking / glowing target blips
      blipsRef.current.forEach(blip => {
        // Calculate coordinate of the blip
        const bx = cx + Math.cos(blip.angle) * radius * blip.distance;
        const by = cy + Math.sin(blip.angle) * radius * blip.distance;

        // Check if the sweeping line is currently near the blip to "reveal" it with high intensity
        const angleDiff = Math.abs(angleRef.current - blip.angle);
        const sweepReveal = angleDiff < 0.25 || angleDiff > Math.PI * 1.9;

        if (sweepReveal) {
          blip.intensity = 1.0;
        } else {
          blip.intensity = Math.max(0.1, blip.intensity - 0.005);
        }

        if (blip.intensity > 0.15) {
          // Draw target point
          ctx.save();
          ctx.shadowBlur = 8;
          ctx.shadowColor = "rgba(236, 72, 153, 0.8)"; // Pink target glows as in the screenshot
          ctx.fillStyle = `rgba(236, 72, 153, ${blip.intensity})`;
          ctx.beginPath();
          ctx.arc(bx, by, 3, 0, Math.PI * 2);
          ctx.fill();

          // Subtle coordinate text
          ctx.fillStyle = `rgba(6, 182, 212, ${blip.intensity * 0.4})`;
          ctx.font = "6px monospace";
          ctx.fillText(`T${blip.id}: ${(blip.distance * 100).toFixed(0)}m`, bx + 6, by - 2);
          ctx.restore();
        }
      });

      animId = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <div className="glass-hud p-5 rounded-xl border border-cyan-500/15 flex flex-col h-full bg-slate-950/40">
      {/* Title block */}
      <div className="border-b border-cyan-500/10 pb-3 mb-4">
        <h3 className="text-xs font-mono font-bold text-slate-100 tracking-wider">
          SATELLITE ORBITAL SWEEP RADAR SCANNER
        </h3>
        <div className="flex justify-between items-center mt-1 text-[10px] font-mono">
          <span className="text-cyan-400">ORBITAL TRACKING: <b className="text-teal-400">ACTIVE</b></span>
          <span className="text-cyan-400/80">OBJECTS: <b className="text-pink-500 glow-orange">{objectsCount}</b></span>
        </div>
      </div>

      {/* Radar Canvas Container */}
      <div className="flex-1 flex items-center justify-center relative my-1">
        <canvas
          ref={canvasRef}
          className="w-[180px] h-[180px] rounded-full border border-cyan-500/20 shadow-[0_0_15px_rgba(6,182,212,0.05)]"
        />
        {/* Holographic HUD rings around canvas */}
        <div className="absolute w-[204px] h-[204px] rounded-full border border-cyan-500/10 animate-[spin_60s_linear_infinite]" />
        <div className="absolute w-[214px] h-[214px] rounded-full border border-dashed border-pink-500/5 animate-[spin_40s_linear_infinite_reverse]" />
      </div>

      {/* Footer telemetry details */}
      <div className="border-t border-cyan-500/10 pt-3 mt-4 space-y-3">
        <div className="flex justify-between items-center text-[10px] font-mono text-slate-400">
          <span>ORTATUS: <b className="text-teal-400">ACTIVE</b></span>
          <span>TIME: <b className="text-cyan-400">{timeStr || "13:28:57"}</b></span>
        </div>

        {/* Diagnostic Stats + Pie/Gauge visualizer */}
        <div className="flex items-center gap-4">
          {/* Glowing bottom circular gauge */}
          <div className="w-16 h-16 relative flex items-center justify-center">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-slate-900"
                strokeWidth="2.5"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className="text-pink-500 animate-pulse"
                strokeWidth="2.5"
                strokeDasharray="68, 100"
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <div className="absolute text-[8px] font-mono text-pink-400">SYNC</div>
          </div>

          {/* Quick telemetry value stats */}
          <div className="flex-1 space-y-1 text-[10px] font-mono">
            <div className="flex justify-between border-b border-white/5 pb-0.5">
              <span className="text-slate-400">CPU:</span>
              <span className="text-pink-500 font-bold">{cpu}%</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-0.5">
              <span className="text-slate-400">MEM:</span>
              <span className="text-pink-500 font-bold">{mem}%</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-0.5">
              <span className="text-slate-400">TEMP:</span>
              <span className="text-pink-500 font-bold">{temp}°C</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-0.5">
              <span className="text-slate-400">NEURAL LOAD:</span>
              <span className="text-teal-400 font-bold">HIGH</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">LOC:</span>
              <span className="text-cyan-400 font-semibold truncate max-w-[80px]" title="Baranagar, West Bengal">
                Baranagar, WB
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
