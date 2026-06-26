import { useState } from "react";
import { SmartNode } from "../types";
import { 
  Lock, Unlock, Lightbulb, Thermometer, Camera, Zap, Tv, Wind, 
  Droplet, Wifi, Monitor, Phone, Plus, Minus
} from "lucide-react";

interface SmartHomeNodeProps {
  nodes: SmartNode[];
  onToggleNode: (id: string, value: any) => void;
}

export default function SmartHomeNode({ nodes, onToggleNode }: SmartHomeNodeProps) {
  const [activeTab, setActiveTab] = useState<"SYSTEM" | "AUDIO" | "NET">("SYSTEM");

  const filteredNodes = nodes.filter(n => n.category === activeTab);

  const getIcon = (id: string) => {
    switch (id) {
      case "main_security_lock":
        return <Lock className="w-4 h-4 text-cyan-400" />;
      case "living_room_lights":
        return <Lightbulb className="w-4 h-4 text-pink-400" />;
      case "server_room_ac":
        return <Thermometer className="w-4 h-4 text-cyan-400" />;
      case "back_door_camera":
        return <Camera className="w-4 h-4 text-teal-400" />;
      case "smart_plug":
        return <Zap className="w-4 h-4 text-yellow-400" />;
      case "smart_tv":
        return <Tv className="w-4 h-4 text-pink-400" />;
      case "ceiling_fan_speed":
        return <Wind className="w-4 h-4 text-teal-400" />;
      case "plant_waterer":
        return <Droplet className="w-4 h-4 text-blue-400" />;
      case "guest_wifi":
        return <Wifi className="w-4 h-4 text-indigo-400" />;
      case "smart_mirror":
        return <Monitor className="w-4 h-4 text-cyan-400" />;
      case "mobile_link":
        return <Phone className="w-4 h-4 text-teal-400" />;
      default:
        return <Zap className="w-4 h-4 text-cyan-400" />;
    }
  };

  return (
    <div className="glass-hud p-5 rounded-xl border border-cyan-500/15 flex flex-col h-full bg-slate-950/40">
      {/* Tab Navigation header */}
      <div className="flex border-b border-cyan-500/10 pb-3 mb-4">
        <div className="grid grid-cols-3 gap-2 w-full">
          {(["SYSTEM", "AUDIO", "NET"] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`py-1.5 px-3 rounded text-xs font-mono font-bold tracking-wider transition-all duration-300 ${
                activeTab === tab
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 shadow-[0_0_10px_rgba(6,182,212,0.15)]"
                : "bg-slate-950/40 text-slate-500 border border-transparent hover:text-slate-300"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="border-b border-cyan-500/5 pb-2 mb-3">
        <h3 className="text-xs font-mono font-bold text-slate-300 uppercase tracking-widest">
          SMART HOME NODE
        </h3>
      </div>

      {/* Nodes interactive list with custom scrollbar */}
      <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
        {filteredNodes.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-4">
            <p className="text-[10px] font-mono text-slate-500">
              NO NODE SYSTEMS LINKED
            </p>
          </div>
        ) : (
          filteredNodes.map(node => {
            const isLock = node.id === "main_security_lock";
            const isLight = node.id === "living_room_lights";
            const isAC = node.id === "server_room_ac";
            const isFan = node.id === "ceiling_fan_speed";

            return (
              <div
                key={node.id}
                className="bg-slate-950/60 border border-cyan-500/5 hover:border-cyan-500/20 p-2.5 rounded flex items-center justify-between transition-all duration-200 group"
              >
                {/* Node info */}
                <div className="flex items-center space-x-3 min-w-0">
                  <div className="w-8 h-8 rounded border border-white/5 flex items-center justify-center bg-slate-950/80">
                    {getIcon(node.id)}
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-100 block truncate group-hover:text-cyan-300 transition-colors">
                      {node.label}
                    </span>
                    <span className="text-[9px] text-slate-500 font-mono">
                      ({node.type})
                    </span>
                  </div>
                </div>

                {/* Node controls */}
                <div className="flex items-center space-x-2">
                  {/* If AC, show numeric adjuster */}
                  {isAC && (
                    <div className="flex items-center space-x-1 bg-slate-900 border border-cyan-500/10 rounded px-1 py-0.5">
                      <button
                        onClick={() => onToggleNode(node.id, (node.value as number) - 1)}
                        className="text-slate-500 hover:text-cyan-400 p-0.5"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-xs font-mono text-cyan-400 font-semibold">
                        {node.value}°F
                      </span>
                      <button
                        onClick={() => onToggleNode(node.id, (node.value as number) + 1)}
                        className="text-slate-500 hover:text-cyan-400 p-0.5"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {/* If Light, show simple iOS-like toggle */}
                  {isLight && (
                    <button
                      onClick={() => onToggleNode(node.id, !node.value)}
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-300 relative focus:outline-none ${
                        node.value ? "bg-pink-500" : "bg-slate-850"
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full bg-white transition-transform duration-300 shadow-md ${
                          node.value ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </button>
                  )}

                  {/* If Lock, show text toggler badge */}
                  {isLock && (
                    <button
                      onClick={() => onToggleNode(node.id, node.value === "locked" ? "unlocked" : "locked")}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase font-bold border transition-all duration-300 ${
                        node.value === "locked"
                        ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/20"
                        : "bg-red-500/10 text-red-400 border-red-500/20"
                      }`}
                    >
                      {node.value}
                    </button>
                  )}

                  {/* Other status labels (Camera, Plug, TV, etc.) */}
                  {!isAC && !isLight && !isLock && (
                    <span className="text-[10px] font-mono text-cyan-400 bg-cyan-950/30 border border-cyan-500/10 px-2 py-0.5 rounded font-semibold max-w-[120px] truncate" title={String(node.status)}>
                      {node.status}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Terminal window footer in Right Column */}
      <div className="border-t border-cyan-500/10 pt-3 mt-4 text-[9px] font-mono text-slate-500 bg-slate-950/20 p-2 rounded">
        <div className="flex justify-between border-b border-white/5 pb-1 mb-1">
          <span>TERMINAL CODE</span>
          <span>_ 🗖 🗙</span>
        </div>
        <div className="text-teal-400 animate-pulse">
          &gt; ISHANI_NODE_SYNC: OK (11/11 CONNECTED)
        </div>
      </div>
    </div>
  );
}
