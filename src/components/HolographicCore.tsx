import { useEffect, useRef } from "react";
import { AssistantState } from "../types";

interface HolographicCoreProps {
  state: AssistantState;
  audioAnalyser?: AnalyserNode | null;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  color: string;
  size: number;
}

export default function HolographicCore({ state, audioAnalyser }: HolographicCoreProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const rotationYRef = useRef<number>(0);
  const rotationXRef = useRef<number>(0);
  const pulseRef = useRef<number>(0);
  const particlesRef = useRef<Particle[]>([]);

  // Initialize a beautiful spherical cloud of particles (with violet, pink, and cyan colors as in the screenshot)
  useEffect(() => {
    const tempParticles: Particle[] = [];
    const count = 180; // Dense, elegant particle sphere
    const colors = [
      "rgba(219, 39, 119, 0.8)",  // Pink-600
      "rgba(236, 72, 153, 0.7)",  // Pink-500
      "rgba(168, 85, 247, 0.75)", // Purple-500
      "rgba(6, 182, 212, 0.8)",   // Cyan-500
      "rgba(139, 92, 246, 0.7)",  // Violet-500
    ];

    for (let i = 0; i < count; i++) {
      // Golden spiral distribution on a sphere
      const phi = Math.acos(-1 + (2 * i) / count);
      const theta = Math.sqrt(count * Math.PI) * phi;
      const radius = 80 + Math.random() * 12; // Slight thickness

      const x = radius * Math.sin(phi) * Math.cos(theta);
      const y = radius * Math.sin(phi) * Math.sin(theta);
      const z = radius * Math.cos(phi);

      tempParticles.push({
        x,
        y,
        z,
        color: colors[i % colors.length],
        size: Math.random() * 1.8 + 1,
      });
    }

    particlesRef.current = tempParticles;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Handle high DPI displays
    const resizeCanvas = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);
    };

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    const dataArray = audioAnalyser ? new Uint8Array(audioAnalyser.frequencyBinCount) : null;

    const render = () => {
      if (!ctx || !canvas) return;
      const width = canvas.width / (window.devicePixelRatio || 1);
      const height = canvas.height / (window.devicePixelRatio || 1);
      const centerX = width / 2;
      const centerY = height / 2;

      // Deep dark background overlay to clear canvas with trailing glow
      ctx.fillStyle = "rgba(5, 8, 17, 0.15)";
      ctx.fillRect(0, 0, width, height);

      // Increment rotation and pulse speed based on state
      let rotSpeedY = 0.006;
      let rotSpeedX = 0.003;
      let pulseSpeed = 0.04;

      if (state === "thinking") {
        rotSpeedY = 0.02;
        pulseSpeed = 0.12;
      } else if (state === "speaking") {
        rotSpeedY = 0.01;
        pulseSpeed = 0.08;
      } else if (state === "listening") {
        rotSpeedY = 0.015;
        pulseSpeed = 0.09;
      }

      rotationYRef.current += rotSpeedY;
      rotationXRef.current += rotSpeedX;
      pulseRef.current += pulseSpeed;

      // Get mic volume if listening and analyser is active
      let micVolume = 0;
      if (state === "listening" && audioAnalyser && dataArray) {
        audioAnalyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        micVolume = sum / dataArray.length; // (0 - 255)
      }

      // Draw Orbit HUD circles (very thin and glowing, as in JARVIS/ISHANI UI)
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(6, 182, 212, 0.12)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(centerX, centerY, 115, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(219, 39, 119, 0.08)";
      ctx.beginPath();
      ctx.arc(centerX, centerY, 130, 0, Math.PI * 2);
      ctx.stroke();

      // Project and draw the 3D spherical particle cloud
      const cosY = Math.cos(rotationYRef.current);
      const sinY = Math.sin(rotationYRef.current);
      const cosX = Math.cos(rotationXRef.current);
      const sinX = Math.sin(rotationXRef.current);

      // Draw particles (with depth sorting so back particles are smaller and darker)
      const projectedParticles = particlesRef.current.map(p => {
        // Rotate around Y-axis
        let x1 = p.x * cosY - p.z * sinY;
        let z1 = p.z * cosY + p.x * sinY;

        // Rotate around X-axis
        let y1 = p.y * cosX - z1 * sinX;
        let z2 = z1 * cosX + p.y * sinX;

        // Perspective projection
        const scale = 250 / (250 + z2); // Depth scaling
        const projX = centerX + x1 * scale;
        const projY = centerY + y1 * scale;

        // Pulse dynamic size
        let finalSize = p.size * scale;
        if (state === "listening") {
          finalSize += (micVolume / 255) * 2;
        } else if (state === "speaking") {
          finalSize += Math.sin(pulseRef.current + p.x) * 0.5;
        }

        return {
          x: projX,
          y: projY,
          z: z2,
          size: finalSize,
          color: p.color,
          alpha: Math.max(0.1, Math.min(1, scale - 0.2)),
        };
      });

      // Sort by Z coordinate (back to front) so we render background particles first
      projectedParticles.sort((a, b) => b.z - a.z);

      // Render the particles
      projectedParticles.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        
        // Add a subtle bloom glow to particles
        ctx.shadowBlur = 4;
        ctx.shadowColor = p.color;
        ctx.fillStyle = p.color;
        ctx.fill();
      });

      ctx.shadowBlur = 0; // Reset shadow

      // Draw the neon horizontal wave line across the center of the sphere
      ctx.beginPath();
      const waveLength = 180;
      const startX = centerX - waveLength / 2;
      const wavePoints = 80;

      // Draw a glowing horizontal wave passing through
      ctx.save();
      
      // Neon glow for the wave line
      ctx.shadowBlur = 12;
      ctx.shadowColor = "rgba(6, 182, 212, 0.9)";
      ctx.strokeStyle = "rgba(6, 182, 212, 0.95)";
      ctx.lineWidth = 2.5;

      ctx.beginPath();
      for (let i = 0; i <= wavePoints; i++) {
        const progress = i / wavePoints;
        const x = startX + progress * waveLength;
        
        // Compute displacement amplitude based on state
        let amplitude = 12; // default idle wave amplitude
        let frequency = 2;  // default frequency

        if (state === "listening") {
          amplitude = 10 + (micVolume / 255) * 35;
          frequency = 3;
        } else if (state === "thinking") {
          amplitude = 6 + Math.sin(pulseRef.current * 2) * 4;
          frequency = 4;
        } else if (state === "speaking") {
          amplitude = 18 + Math.sin(pulseRef.current * 1.5) * 10;
          frequency = 2.5;
        }

        // Apply a bell-curve envelope so the wave is flat at both left/right edges
        const envelope = Math.sin(progress * Math.PI);

        const y = centerY + Math.sin(progress * Math.PI * frequency + pulseRef.current) * amplitude * envelope;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      // Draw a secondary pink/magenta wave offset for maximum futuristic multi-frequency overlay
      ctx.shadowColor = "rgba(236, 72, 153, 0.8)";
      ctx.strokeStyle = "rgba(236, 72, 153, 0.85)";
      ctx.lineWidth = 1.5;

      ctx.beginPath();
      for (let i = 0; i <= wavePoints; i++) {
        const progress = i / wavePoints;
        const x = startX + progress * waveLength;
        
        let amplitude = 8;
        let frequency = 2.5;

        if (state === "listening") {
          amplitude = 8 + (micVolume / 255) * 20;
          frequency = 3.5;
        } else if (state === "thinking") {
          amplitude = 4 + Math.sin(pulseRef.current * 2 + Math.PI) * 3;
          frequency = 5;
        } else if (state === "speaking") {
          amplitude = 12 + Math.sin(pulseRef.current * 1.5 + Math.PI) * 8;
          frequency = 3;
        }

        const envelope = Math.sin(progress * Math.PI);
        // Phase shifted wave
        const y = centerY + Math.sin(progress * Math.PI * frequency - pulseRef.current * 1.2) * amplitude * envelope;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      ctx.restore();

      animationFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener("resize", resizeCanvas);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [state, audioAnalyser]);

  return (
    <div id="holographic-core-container" className="relative w-full h-56 flex items-center justify-center">
      <canvas
        ref={canvasRef}
        id="holographic-core-canvas"
        className="w-full h-full max-w-[240px] max-h-[240px] rounded-full"
      />
      
      {/* HUD Circular rings for cyber decor */}
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
        <div className="w-[220px] h-[220px] rounded-full border border-dashed border-cyan-500/10 animate-[spin_100s_linear_infinite]" />
        <div className="absolute w-[250px] h-[250px] rounded-full border border-pink-500/5 animate-[spin_150s_linear_infinite_reverse]" />
      </div>
    </div>
  );
}
