import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Mic, MicOff, Send, Volume2, VolumeX, RefreshCw, Trash2, CheckCircle2, 
  Circle, Sparkles, Clock, Cpu, Wifi, MessageSquare, Plus,
  Database, User, Terminal, ChevronRight, CornerDownLeft, Settings, HelpCircle,
  Cpu as CpuIcon, Monitor, Disc
} from "lucide-react";
import { AssistantState, Message, SmartNode, SystemDiagnostic, ChatResponse } from "./types";
import HolographicCore from "./components/HolographicCore";
import RadarScanner from "./components/RadarScanner";
import SmartHomeNode from "./components/SmartHomeNode";

// Speech Recognition API (Web Speech API)
const SpeechRecognition =
  (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

export default function App() {
  // Assistant State
  const [assistantState, setAssistantState] = useState<AssistantState>("idle");
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  
  // Settings / Controls
  const [aiProvider, setAiProvider] = useState("Gemini Neural Net");
  const [selectedModel, setSelectedModel] = useState<string>(() => {
    const val = localStorage.getItem("ishani_selected_model");
    return (val && val !== "undefined" && val !== "null") ? val : "llama3";
  });
  const [continuousMic, setContinuousMic] = useState(false);
  const [isMuted, setIsMuted] = useState<boolean>(() => {
    const saved = localStorage.getItem("ishani_muted");
    if (saved && saved !== "undefined" && saved !== "null") {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return false;
      }
    }
    return false;
  });
  const [selectedVoice, setSelectedVoice] = useState<string>(() => {
    const val = localStorage.getItem("ishani_voice");
    return (val && val !== "undefined" && val !== "null") ? val : "";
  });
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  // Smart Home Nodes (fully interactive & synchronized)
  const [nodes, setNodes] = useState<SmartNode[]>(() => {
    const saved = localStorage.getItem("ishani_nodes_state");
    if (saved && saved !== "undefined" && saved !== "null") {
      try {
        return JSON.parse(saved);
      } catch (e) {
        /* use default below */
      }
    }
    return [
      { id: "main_security_lock", label: "Main Security Lock", type: "lock", status: "locked", value: "locked", category: "SYSTEM" },
      { id: "living_room_lights", label: "Living Room Lights", type: "light", status: "off", value: false, category: "SYSTEM" },
      { id: "server_room_ac", label: "Server Room AC", type: "thermostat", status: "65°F", value: 65, category: "SYSTEM" },
      { id: "back_door_camera", label: "Back Door Camera", type: "camera", status: "Backup Completed", category: "SYSTEM" },
      { id: "smart_plug", label: "Smart Plug Node", type: "plug", status: "120W", category: "SYSTEM" },
      { id: "smart_tv", label: "Smart TV Power", type: "tv", status: "Movie Mode", category: "SYSTEM" },
      { id: "ceiling_fan_speed", label: "Ceiling Fan Speed", type: "fan", status: "Speed 3", category: "SYSTEM" },
      { id: "plant_waterer", label: "Plant Waterer Valve", type: "irrigator", status: "Watering Active (15s)", category: "SYSTEM" },
      { id: "guest_wifi", label: "Guest WiFi Access", type: "network", status: "Active (SSID: ISHANI_GUEST)", category: "SYSTEM" },
      { id: "smart_mirror", label: "Smart Mirror Display", type: "display", status: "Dada, today's schedule is synced!", category: "SYSTEM" },
      { id: "mobile_link", label: "Mobile Device Link", type: "phone", status: "Meeting Mode Active", category: "SYSTEM" },
      
      // Audio related nodes
      { id: "audio_eq", label: "Acoustic Equalizer", type: "audio", status: "Auto-Compiled", category: "AUDIO" },
      { id: "surround_sound", label: "Spatial Surround Matrix", type: "audio", status: "Active (7.1)", category: "AUDIO" },
      { id: "mic_input_gain", label: "Auditory Feed Gain", type: "audio", status: "98%", category: "AUDIO" },
      
      // Net related nodes
      { id: "firewall_status", label: "Neural Net Firewall", type: "net", status: "STABLE", category: "NET" },
      { id: "satellite_ping", label: "Satellite Uplink Ping", type: "net", status: "14ms", category: "NET" },
      { id: "quantum_tunnel", label: "Quantum VPN Protocol", type: "net", status: "ENCRYPTED", category: "NET" },
    ];
  });

  // Diagnostic Stats
  const [latency, setLatency] = useState(14);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Refs
  const recognitionRef = useRef<any>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  // Save Nodes state
  useEffect(() => {
    localStorage.setItem("ishani_nodes_state", JSON.stringify(nodes));
  }, [nodes]);

  // Save Muted & Voice preferences
  useEffect(() => {
    localStorage.setItem("ishani_muted", JSON.stringify(isMuted));
  }, [isMuted]);
  
  useEffect(() => {
    localStorage.setItem("ishani_voice", selectedVoice);
  }, [selectedVoice]);

  useEffect(() => {
    localStorage.setItem("ishani_selected_model", selectedModel);
  }, [selectedModel]);

  // Update System Clock
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Initialize Speech Synthesis Voices
  useEffect(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      const loadVoices = () => {
        const available = window.speechSynthesis.getVoices();
        setVoices(available);
        if (!selectedVoice && available.length > 0) {
          // Prioritize high-quality natural female voices (Samantha, Google US English, Veena, Zira, Karen, Siri etc.)
          const preferredFemale = available.find(v => {
            const name = v.name.toLowerCase();
            return (
              (name.includes("female") ||
               name.includes("zira") ||
               name.includes("samantha") ||
               name.includes("tessa") ||
               name.includes("moira") ||
               name.includes("karen") ||
               name.includes("hazel") ||
               name.includes("google us english") ||
               name.includes("google uk english female") ||
               name.includes("victoria") ||
               name.includes("siri") ||
               name.includes("veena") ||
               name.includes("heera")) &&
              (v.lang.includes("en") || v.lang.includes("bn"))
            );
          }) || available.find(v => v.lang.includes("en")) || available[0];
          setSelectedVoice(preferredFemale.name);
        }
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, [selectedVoice]);

  // Initialize Web Speech Recognition
  useEffect(() => {
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = continuousMic; // Reacts to continuous mic header toggle
      rec.interimResults = true;
      rec.lang = "en-IN"; // Set default accent support for English/Bengali input

      rec.onstart = () => {
        setAssistantState("listening");
        setInterimTranscript("");
        setupMicAnalyser();
      };

      rec.onresult = (event: any) => {
        let interim = "";
        let final = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript;
          } else {
            interim += event.results[i][0].transcript;
          }
        }
        if (final) {
          setInputText(final);
          // If in continuous or speech is final, auto trigger send to make it super hands-free!
          handleSendMessage(final);
        }
        setInterimTranscript(interim);
      };

      rec.onerror = (e: any) => {
        console.error("Speech Recognition Error:", e);
        setAssistantState("idle");
        cleanupMicAnalyser();
      };

      rec.onend = () => {
        setAssistantState("idle");
        cleanupMicAnalyser();
        // If continuous is active, auto restart listening
        if (continuousMic) {
          setTimeout(() => {
            try { rec.start(); } catch (_) {}
          }, 300);
        }
      };

      recognitionRef.current = rec;
    }

    // Populate initial chat bubbles to match the beautiful user screenshot!
    setMessages([
      {
        id: "m1",
        role: "user",
        content: "হাই জানু আমি তোমার দাদা বলছি",
        timestamp: new Date(Date.now() - 60000)
      },
      {
        id: "m2",
        role: "assistant",
        content: "হাই দাদা! আমি ঈশানি (ISHANI)। আমার দিদিকে বলো আমি কেমন চলছি। তোমার দিন কেমন কাটছে?",
        timestamp: new Date(Date.now() - 45000)
      }
    ]);

    return () => {
      cleanupMicAnalyser();
    };
  }, [continuousMic]);

  // Setup/Cleanup Mic audio level analyser
  const setupMicAnalyser = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioContextClass();
      audioContextRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      micAnalyserRef.current = analyser;
    } catch (e) {
      console.warn("Could not start audio analyser context:", e);
    }
  };

  const cleanupMicAnalyser = () => {
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(t => t.stop());
      micStreamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close();
    }
    micAnalyserRef.current = null;
  };

  // Text-To-Speech Synthesis Response
  const speakResponse = async (text: string) => {
    if (isMuted) return;

    // Stop any existing synthesis
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    // Stop any active base64 audio playback
    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      } catch (e) {}
    }

    // Clean string of markdown syntax
    const cleanText = text.replace(/[\*\#\`\-\>]/g, "").replace(/\[.*?\]/g, "").trim();
    if (!cleanText) return;

    setAssistantState("speaking");

    try {
      // Try to synthesize premium voice via ElevenLabs TTS Proxy
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: cleanText })
      });

      if (response.ok) {
        const data = await response.json();
        if (data.audioContent) {
          // Play base64 audio
          const binaryString = window.atob(data.audioContent);
          const len = binaryString.length;
          const bytes = new Uint8Array(len);
          for (let i = 0; i < len; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          const blob = new Blob([bytes.buffer], { type: "audio/mp3" });
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          activeAudioRef.current = audio;
          
          audio.play();
          audio.onended = () => {
            setAssistantState("idle");
            URL.revokeObjectURL(url);
            if (activeAudioRef.current === audio) {
              activeAudioRef.current = null;
            }
          };
          audio.onerror = () => {
            setAssistantState("idle");
            URL.revokeObjectURL(url);
            if (activeAudioRef.current === audio) {
              activeAudioRef.current = null;
            }
          };
          return;
        }
      }
    } catch (err) {
      console.warn("Premium synthesis proxy failed, falling back to local TTS engine:", err);
    }

    // Fallback to browser-based local Web Speech API (highly responsive & no external API calls)
    if (typeof window === "undefined" || !window.speechSynthesis) {
      setAssistantState("idle");
      return;
    }

    const utterance = new SpeechSynthesisUtterance(cleanText);
    if (selectedVoice) {
      const voice = voices.find(v => v.name === selectedVoice);
      if (voice) utterance.voice = voice;
    }
    utterance.rate = 1.05;
    utterance.pitch = 1.05;

    utterance.onstart = () => setAssistantState("speaking");
    utterance.onend = () => setAssistantState("idle");
    utterance.onerror = () => setAssistantState("idle");

    window.speechSynthesis.speak(utterance);
  };

  // Scroll to bottom of Chat Log
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, interimTranscript]);

  // Handle manual/toggle nodes changes
  const handleToggleNode = (id: string, value: any) => {
    setNodes(prev => prev.map(n => {
      if (n.id === id) {
        let status = n.status;
        if (typeof value === "boolean") {
          status = value ? "on" : "off";
        } else if (id === "server_room_ac") {
          status = `${value}°F`;
        } else if (id === "main_security_lock") {
          status = String(value);
        }
        return { ...n, value, status };
      }
      return n;
    }));
  };

  // Dispatch Action codes parsed by server-side Gemini AI
  const dispatchAction = (action: any) => {
    if (!action || action.type === "NONE") return;

    const { type, nodeId, nodeValue, taskTitle, noteContent } = action;

    if (type === "TOGGLE_NODE" && nodeId) {
      // Find the value to apply
      let valueToApply = nodeValue;
      if (nodeValue === "true" || nodeValue === true) valueToApply = true;
      if (nodeValue === "false" || nodeValue === false) valueToApply = false;
      
      handleToggleNode(nodeId, valueToApply);
    }
  };

  // Send message to local simulated cognitive engine
  const handleSendMessage = async (textOverride?: string) => {
    const text = (textOverride || inputText || "").trim();
    if (!text) return;

    setInputText("");
    setInterimTranscript("");

    // Push user message
    const userMsg: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      content: text,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, userMsg]);
    setAssistantState("thinking");

    const fetchStart = Date.now();

    try {
      const historyContext = messages.slice(-6).map(m => ({
        role: m.role,
        content: m.content
      }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: historyContext,
          model: selectedModel
        })
      });

      setLatency(Date.now() - fetchStart);

      if (!res.ok) {
        throw new Error("Neural matrix communication link failed.");
      }

      const data = await res.json();

      const ishaniMsg: Message = {
        id: `ishani-${Date.now()}`,
        role: "assistant",
        content: data.reply,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, ishaniMsg]);
      setAssistantState("idle");
      
      // Vocal response synthesis
      speakResponse(data.reply);

      // Perform home control/checklist actions
      if (data.action) {
        dispatchAction(data.action);
      }
    } catch (e) {
      console.error(e);
      setLatency(Date.now() - fetchStart);
      const errReply = "My apologies, Sir. It seems I am encountering difficulties syncing with my neural network core. Please confirm that your cognitive services are properly active.";
      setMessages(prev => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: errReply,
          timestamp: new Date()
        }
      ]);
      setAssistantState("idle");
      speakResponse(errReply);
    }
  };

  const toggleListening = () => {
    if (!SpeechRecognition) {
      alert("Voice recognition is not fully supported in your browser version. Please type your command.");
      return;
    }
    if (assistantState === "listening") {
      recognitionRef.current.stop();
    } else {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      recognitionRef.current.start();
    }
  };

  // Format markdown/bold text on chat bubbles beautifully
  const renderRichText = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*|\`.*\`)/);
    return parts.map((part, idx) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={idx} className="text-pink-400 font-bold">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith("`") && part.endsWith("`")) {
        return <code key={idx} className="bg-slate-900 border border-cyan-500/10 px-1 py-0.5 rounded font-mono text-[11px] text-teal-300">{part.slice(1, -1)}</code>;
      }
      return part;
    });
  };

  return (
    <div className="min-h-screen cyber-bg text-slate-100 overflow-x-hidden relative font-sans">
      {/* Laser scanline anim overlay */}
      <div className="absolute inset-0 scan-line pointer-events-none z-15" />

      {/* Magnificent top control header bar exactly as shown in screenshot */}
      <header className="border-b border-cyan-500/15 py-3.5 px-4 md:px-6 bg-slate-950/85 backdrop-blur-md sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4">
        
        {/* Brand logo block */}
        <div className="flex items-center space-x-3.5">
          <div className="w-4 h-4 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_12px_rgba(34,211,238,0.8)]" />
          <div className="flex items-baseline space-x-2">
            <h1 id="app-logo-title" className="text-xl font-bold tracking-wider text-cyan-400 glow-cyan">
              ISHANI
            </h1>
            <span className="text-[10px] font-mono text-pink-500 font-bold tracking-widest glow-orange">
              v4.1
            </span>
          </div>
        </div>

        {/* Global configurations / header controls */}
        <div className="flex flex-wrap items-center gap-4 md:gap-6 text-xs font-mono">
          
          {/* AI Provider selector */}
          <div className="flex items-center space-x-2">
            <span className="text-slate-500 text-[10px] uppercase tracking-wider flex items-center gap-1">
              <CpuIcon className="w-3 h-3 text-slate-500" /> AI Provider
            </span>
            <select
              value={aiProvider}
              onChange={(e) => setAiProvider(e.target.value)}
              className="bg-slate-900 border border-cyan-500/20 text-cyan-300 rounded px-2 py-1 text-[11px] font-bold focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/30"
            >
              <option value="Gemini Neural Net">Gemini Neural Net</option>
              <option value="Local Sandbox Core">Local Sandbox Core</option>
            </select>
          </div>

          {/* Active LLM selector (Llama 3 / Gemma 2 / Gemini) */}
          <div className="flex items-center space-x-2">
            <span className="text-slate-500 text-[10px] uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-slate-500 animate-pulse" /> Active LLM
            </span>
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="bg-slate-900 border border-pink-500/25 text-pink-300 rounded px-2 py-1 text-[11px] font-bold focus:outline-none focus:border-pink-500 focus:ring-1 focus:ring-pink-500/30"
            >
              <option value="llama3">LLaMA 3 (70B)</option>
              <option value="gemma2">Gemma 2 (27B)</option>
              <option value="gemini3.5">Gemini 3.5 Flash</option>
              <option value="grok">Grok (xAI)</option>
              <option value="groq">Groq Cloud (LLaMA 3)</option>
              <option value="openai">OpenAI (GPT-4o)</option>
            </select>
          </div>

          {/* EQ Mode Badge */}
          <div className="flex items-center space-x-2">
            <span className="text-slate-500 text-[10px] uppercase tracking-wider flex items-center gap-1">
              <Disc className="w-3 h-3 text-slate-500" /> EQ Mode
            </span>
            <span className="bg-pink-500/10 text-pink-400 border border-pink-500/30 px-2 py-0.5 rounded text-[10px] font-bold uppercase animate-pulse">
              Auto-Compiled
            </span>
          </div>

          {/* Continuous Mic Switch */}
          <div className="flex items-center space-x-2">
            <span className="text-slate-500 text-[10px] uppercase tracking-wider">
              Continuous Mic
            </span>
            <button
              onClick={() => setContinuousMic(!continuousMic)}
              className={`w-9 h-4.5 rounded-full p-0.5 transition-colors duration-300 relative focus:outline-none ${
                continuousMic ? "bg-pink-500" : "bg-slate-800"
              }`}
              title="Continuous listening toggle"
            >
              <div
                className={`w-3.5 h-3.5 rounded-full bg-white transition-transform duration-300 shadow ${
                  continuousMic ? "translate-x-4.5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Neural Sync: Connected buttons */}
          <div className="flex items-center gap-2">
            <button className="bg-cyan-950/40 text-cyan-300 border border-cyan-500/30 px-3 py-1 rounded text-[11px] font-bold flex items-center gap-1.5 shadow-[0_0_10px_rgba(6,182,212,0.1)]">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" /> Neural Sync: Connected
            </button>
            <button className="bg-pink-500/10 text-pink-400 border border-pink-500/30 px-3 py-1 rounded text-[11px] font-bold flex items-center gap-1 uppercase tracking-wider">
              <Sparkles className="w-3 h-3 text-pink-400 animate-spin-slow" /> {selectedModel === "llama3" ? "LLaMA 3" : selectedModel === "gemma2" ? "Gemma 2" : selectedModel === "grok" ? "Grok (xAI)" : selectedModel === "groq" ? "Groq Cloud" : selectedModel === "openai" ? "OpenAI GPT-4o" : "Gemini 3.5"}
            </button>
          </div>
        </div>

        {/* Global Settings / Help toggle buttons */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsMuted(!isMuted)}
            className={`p-1.5 rounded border transition-colors ${
              isMuted 
              ? "bg-red-950/20 text-red-400 border-red-500/20" 
              : "bg-cyan-950/20 text-cyan-400 border-cyan-500/20 hover:bg-cyan-950/30"
            }`}
            title={isMuted ? "Unmute synthesis voice" : "Mute synthesis voice"}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`p-1.5 rounded border transition-colors ${
              showSettings ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/50" : "bg-slate-900/40 text-slate-400 border-slate-700/50 hover:text-cyan-400"
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setShowHelp(!showHelp)}
            className={`p-1.5 rounded border transition-colors ${
              showHelp ? "bg-purple-500/20 text-purple-200 border-purple-500/50" : "bg-slate-900/40 text-slate-400 border-slate-700/50 hover:text-purple-400"
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main Grid: Left Panel (3 cols) | Center Core Panel (6 cols) | Right Smart Nodes (3 cols) */}
      <main className="max-w-[1400px] mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 pb-20">
        
        {/* Cog voice settings panel */}
        <AnimatePresence>
          {showSettings && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="lg:col-span-12 glass-hud p-4 rounded-lg border border-cyan-500/30 mb-2"
            >
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Settings className="w-3.5 h-3.5" /> SECURE COGNITIVE VOICE TUNING
                </h3>
                <button onClick={() => setShowSettings(false)} className="text-[10px] text-slate-400 hover:text-white underline">Close</button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
                <div>
                  <label className="block text-[10px] text-cyan-500/75 uppercase tracking-wider mb-1">Vocal Synthesis voice</label>
                  <select
                    value={selectedVoice}
                    onChange={(e) => setSelectedVoice(e.target.value)}
                    className="w-full bg-slate-950/90 border border-cyan-500/25 rounded px-2.5 py-1.5 text-xs text-cyan-100 focus:outline-none focus:border-cyan-500"
                  >
                    {voices.map((v) => (
                      <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-between bg-slate-950/60 p-2.5 rounded border border-slate-800">
                  <span className="text-slate-400">Vocal reply feedback playback:</span>
                  <button onClick={() => setIsMuted(!isMuted)} className={`px-2 py-0.5 rounded font-bold ${isMuted ? "bg-red-500/10 text-red-400" : "bg-teal-500/10 text-teal-400"}`}>
                    {isMuted ? "MUTED" : "FULLY ACTIVE"}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Command Helper tips */}
        <AnimatePresence>
          {showHelp && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="lg:col-span-12 glass-hud p-4 rounded-lg border border-purple-500/30 mb-2 bg-slate-950/90 text-xs font-mono"
            >
              <div className="flex justify-between items-center mb-2">
                <h3 className="text-purple-400 uppercase tracking-widest flex items-center gap-1.5 font-bold">
                  <HelpCircle className="w-3.5 h-3.5" /> MULTI-SYSTEM COGNITIVE DIRECTIVE SCRIPTS
                </h3>
                <button onClick={() => setShowHelp(false)} className="text-[10px] text-slate-400 hover:text-white underline">Dismiss</button>
              </div>
              <p className="text-slate-400 mb-2">Speak or type these commands to dynamically override home controls, checklist tasks, or logs:</p>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-[11px] text-slate-300">
                <div className="p-2 rounded bg-cyan-950/10 border border-cyan-500/10">
                  <b className="text-cyan-400 block mb-0.5">💡 LIGHTS POWER</b>
                  <span>"Turn on the living room lights"</span>
                </div>
                <div className="p-2 rounded bg-pink-950/10 border border-pink-500/10">
                  <b className="text-pink-400 block mb-0.5">🔒 SECURITY DOOR</b>
                  <span>"Lock the main security gate"</span>
                </div>
                <div className="p-2 rounded bg-teal-950/10 border border-teal-500/10">
                  <b className="text-teal-400 block mb-0.5">🌡️ CLIMATE FEED</b>
                  <span>"Set server room climate to 65"</span>
                </div>
                <div className="p-2 rounded bg-purple-950/10 border border-purple-500/10">
                  <b className="text-purple-400 block mb-0.5">📝 WORKSPACE NOTE</b>
                  <span>"Save a note: launch v4.1 successful"</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Column 1: SATELLITE ORBITAL SWEEP RADAR SCANNER (lg:col-span-3) */}
        <div className="lg:col-span-3 flex flex-col h-[520px]">
          <RadarScanner />
        </div>

        {/* Column 2: CONSCIOUSNESS CORE & DIALOG STREAM (lg:col-span-6) */}
        <div className="lg:col-span-6 flex flex-col gap-5 h-[520px]">
          
          {/* Central Consciousness Core View */}
          <div className="glass-hud p-4 rounded-xl border border-cyan-500/15 flex-1 flex flex-col relative bg-slate-950/40">
            
            {/* Core Header info */}
            <div className="flex items-center justify-between border-b border-cyan-500/10 pb-2 mb-2">
              <div>
                <span className="text-[9px] text-slate-500 font-mono block uppercase tracking-wider">CONSCIOUSNESS CORE</span>
                <span className="text-lg font-bold tracking-wider text-cyan-400 glow-cyan">ISHANI</span>
              </div>
              <div className="flex items-center space-x-3 text-xs font-mono">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 text-[9px] uppercase">STATUS:</span>
                  <span className="text-cyan-400 font-bold tracking-wider flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" /> COGNITIVE
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 text-[9px] uppercase">WAVEFORM SYNC:</span>
                  <span className="text-pink-500 font-bold glow-orange">98%</span>
                </div>
                <button className="text-[9px] border border-cyan-500/20 px-2 py-0.5 rounded text-cyan-300 bg-cyan-950/20 hover:bg-cyan-950/40">
                  Show Avatar
                </button>
              </div>
            </div>

            {/* Glowing particle wave central visualizer */}
            <div className="flex-1 flex items-center justify-center relative">
              <HolographicCore state={assistantState} audioAnalyser={micAnalyserRef.current} />
              
              {/* Core status bottom tag overlay */}
              <div className="absolute bottom-2 left-1/2 transform -translate-x-1/2 text-[10px] font-mono text-slate-500 uppercase tracking-widest text-center">
                {assistantState === "listening" && <span className="text-orange-400 animate-pulse">CAPTURING VOX FEED...</span>}
                {assistantState === "thinking" && <span className="text-purple-400 animate-pulse">SYNTHESIZING COGNITIVE REPLY...</span>}
                {assistantState === "speaking" && <span className="text-teal-400 animate-pulse">TRANSMITTING VOICE LINK...</span>}
                {assistantState === "idle" && <span className="text-slate-500/80">LINK STATE: IDLE / SECURE</span>}
              </div>
            </div>

            {/* Chat dialog logs section inside the center panel as requested */}
            <div className="border-t border-cyan-500/10 pt-3 flex flex-col h-[180px] overflow-hidden">
              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 text-xs">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex items-start gap-2.5 ${msg.role === "user" ? "flex-row-reverse" : ""}`}
                  >
                    <div className={`w-5.5 h-5.5 rounded flex items-center justify-center font-mono text-[9px] font-bold border ${
                      msg.role === "user" 
                      ? "bg-indigo-950/40 text-indigo-400 border-indigo-500/20" 
                      : "bg-cyan-950/40 text-cyan-400 border-cyan-500/20 animate-pulse"
                    }`}>
                      {msg.role === "user" ? <User className="w-3 h-3" /> : "I"}
                    </div>

                    <div className={`max-w-[78%] p-2 rounded-lg border ${
                      msg.role === "user"
                      ? "bg-indigo-950/30 text-indigo-100 border-indigo-500/20"
                      : "bg-slate-900/60 text-slate-100 border-cyan-500/10"
                    }`}>
                      <div className="flex items-center justify-between border-b border-white/5 pb-0.5 mb-1 text-[9px] font-mono text-slate-500">
                        <span className={msg.role === "user" ? "text-indigo-400" : "text-cyan-400"}>
                          {msg.role === "user" ? "DADA" : "ISHANI"}
                        </span>
                        <span>{msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <div className="leading-relaxed whitespace-pre-wrap">{renderRichText(msg.content)}</div>
                    </div>
                  </div>
                ))}
                {assistantState === "listening" && (
                  <div className="text-orange-400 text-[11px] font-mono italic animate-pulse flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-ping" />
                    {interimTranscript || "Listening..."}
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Central text input transmission control bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="mt-2.5 flex items-center space-x-2 border-t border-cyan-500/10 pt-2"
              >
                <button
                  type="button"
                  onClick={toggleListening}
                  className={`p-2 rounded-lg border transition-all duration-300 ${
                    assistantState === "listening"
                    ? "bg-pink-500/20 text-pink-400 border-pink-500/50 shadow-[0_0_8px_rgba(236,72,153,0.3)] animate-pulse"
                    : "bg-slate-900 border-slate-800 text-slate-400 hover:text-cyan-400 hover:border-cyan-500/25"
                  }`}
                  title={assistantState === "listening" ? "Stop capturing" : "Speak directive"}
                >
                  {assistantState === "listening" ? <MicOff className="w-3.5 h-3.5 text-pink-500" /> : <Mic className="w-3.5 h-3.5 text-pink-500" />}
                </button>

                <div className="flex-1 relative flex items-center">
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="Send transmission to ISHANI..."
                    disabled={assistantState === "thinking"}
                    className="w-full bg-slate-950/90 border border-cyan-500/15 text-slate-100 placeholder-slate-600 rounded-lg py-2 pl-3 pr-10 text-[11px] focus:outline-none focus:border-cyan-500/40 focus:ring-1 focus:ring-cyan-500/20 disabled:opacity-50"
                  />
                  <div className="absolute right-3 text-slate-700 flex items-center gap-0.5 font-mono text-[8px] pointer-events-none">
                    <CornerDownLeft className="w-2.5 h-2.5" />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={assistantState === "thinking" || !inputText.trim()}
                  className="bg-pink-500/10 hover:bg-pink-500/20 border border-pink-500/30 disabled:opacity-30 disabled:hover:bg-pink-500/10 text-pink-400 p-2 rounded-lg transition-all duration-200"
                >
                  {assistantState === "thinking" ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Column 3: SMART HOME NODE TAB LIST (lg:col-span-3) */}
        <div className="lg:col-span-3 flex flex-col h-[520px]">
          <SmartHomeNode nodes={nodes} onToggleNode={handleToggleNode} />
        </div>

      </main>
    </div>
  );
}
