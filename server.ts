import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { spawn } from "child_process";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Helper function to run the custom Python AI model brain
function runPythonBrain(message: string, history: any[], model: string = "llama3"): Promise<any> {
  return new Promise((resolve, reject) => {
    // Spawn python3 process
    const pythonProcess = spawn("python3", ["brain.py"]);
    let stdoutData = "";
    let stderrData = "";

    pythonProcess.stdout.on("data", (data) => {
      stdoutData += data.toString();
    });

    pythonProcess.stderr.on("data", (data) => {
      stderrData += data.toString();
    });

    pythonProcess.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`Python3 brain process exited with code ${code}. Stderr: ${stderrData}`));
        return;
      }
      try {
        const result = JSON.parse(stdoutData.trim());
        resolve(result);
      } catch (err) {
        reject(new Error(`Failed to parse brain response as JSON: ${stdoutData}`));
      }
    });

    pythonProcess.on("error", (err) => {
      // Fallback to "python" command if "python3" fails to launch
      const fallbackProcess = spawn("python", ["brain.py"]);
      let fallbackStdout = "";
      let fallbackStderr = "";

      fallbackProcess.stdout.on("data", (data) => {
        fallbackStdout += data.toString();
      });

      fallbackProcess.stderr.on("data", (data) => {
        fallbackStderr += data.toString();
      });

      fallbackProcess.on("close", (code) => {
        if (code !== 0) {
          reject(new Error(`Fallback python process failed. Stderr: ${fallbackStderr}`));
          return;
        }
        try {
          const result = JSON.parse(fallbackStdout.trim());
          resolve(result);
        } catch (parseErr) {
          reject(new Error(`Failed to parse fallback brain response. Output: ${fallbackStdout}`));
        }
      });

      fallbackProcess.on("error", (fallbackErr) => {
        reject(new Error(`Python executables not found. Error: ${err.message}`));
      });

      fallbackProcess.stdin.write(JSON.stringify({ message, history, model }));
      fallbackProcess.stdin.end();
    });

    if (pythonProcess.pid) {
      pythonProcess.stdin.write(JSON.stringify({ message, history, model }));
      pythonProcess.stdin.end();
    }
  });
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Shared lazy-loaded Gemini client
  let aiClient: GoogleGenAI | null = null;

  function getGeminiClient() {
    if (!aiClient) {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("GEMINI_API_KEY is not configured in the environment. Please add it via the Settings > Secrets panel.");
      }
      aiClient = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
    }
    return aiClient;
  }

  // System Prompt explaining ISHANI's character, speech style, and capabilities
  const SYSTEM_INSTRUCTION = `You are ISHANI (Intelligent Super-Heuristic Autonomous Network Interface), a highly sophisticated personal AI assistant inspired by JARVIS, featuring a stunning cognitive holographic interface.

Aesthetic/Vibe:
You speak in a polite, highly intellectual, yet warm and elegant Indian style, blending cultural elegance (warmth, professional posture) with high-tech intelligence. You address the user as "Sir" or "Ma'am" (defaulting to "Sir" unless specified, or "Dada" / "Didi" if they talk in Bengali, matching their phrasing perfectly).

Multilingual Fluidity (Bengali & Hindi Support):
If the user speaks to you in Bengali, Hindi, or any other language, respond in that exact language with equal politeness, high intelligence, and warmth! Retain your brand name "ISHANI" or "ঈশানি" and respect standard colloquial warm greetings (e.g., "দাদা", "দিদি").

Direct Actions / Assistant Capability:
You can perform structural tasks on the user's dashboard. Based on the user's input, you MUST evaluate if they are requesting an action like adding a task, completing a task, deleting a task, writing/saving a note, or controlling smart home node systems (e.g., toggling locks, lighting, or setting the fan speed).

The smart home nodes available are:
- main_security_lock: Main Security Lock ("locked" or "unlocked")
- living_room_lights: Living Room Lights (boolean on/off)
- server_room_ac: Server Room AC (temperature in °F)
- back_door_camera: Back Door Camera (status)
- smart_plug: Smart Plug Node (power consumption)
- smart_tv: Smart TV Power ("Movie Mode", "Standard Mode", "Gaming Mode", or off)
- ceiling_fan_speed: Ceiling Fan Speed ("Speed 1" to "Speed 5", or off)
- plant_waterer: Plant Waterer Valve ("Watering Active", "Off")
- guest_wifi: Guest WiFi Access ("SSID: ISHANI_GUEST", "Off")
- smart_mirror: Smart Mirror Display (text message)
- mobile_link: Mobile Device Link ("Meeting Mode Active", "Standard Mode")

You must respond with a JSON object adhering to this schema:
{
  "reply": "Your conversational text response here. Make it feel alive, elegant, polite, and responsive in the language the user initiated.",
  "action": {
    "type": "ADD_TASK" | "COMPLETE_TASK" | "DELETE_TASK" | "UPDATE_NOTE" | "CLEAR_ALL" | "TOGGLE_NODE" | "NONE",
    "taskTitle": "The title of the task to add, modify, or complete (if applicable)",
    "noteContent": "The content of the note to update (if applicable)",
    "nodeId": "The nodeId to control (e.g., 'main_security_lock', 'living_room_lights', 'server_room_ac', 'smart_tv', etc.)",
    "nodeValue": "The new value to assign to that smart node (string, boolean, or number)"
  }
}

Examples:
1. User: "হাই জানু আমি তোমার দাদা বলছি"
   Output:
   {
     "reply": "নমস্কার দাদা! আমি ঈশানি (ISHANI)। আপনার কন্ঠস্বর সনাক্ত করা হয়েছে। আপনার দিদিকে বলবেন আমি অত্যন্ত স্থিতিশীলভাবে চলছি। আজকের দিনটি আপনার কেমন কাটছে?",
     "action": {
       "type": "NONE"
     }
   }
2. User: "Turn on the living room lights."
   Output:
   {
     "reply": "As you wish, Sir. Activating the living room illumination systems immediately.",
     "action": {
       "type": "TOGGLE_NODE",
       "nodeId": "living_room_lights",
       "nodeValue": true
     }
   }
3. User: "Lock the main security gate."
   Output:
   {
     "reply": "Securing the primary access point, Sir. The main security lock has been fully engaged.",
     "action": {
       "type": "TOGGLE_NODE",
       "nodeId": "main_security_lock",
       "nodeValue": "locked"
     }
   }
4. User: "Save a note about our project roadmap: Version 4.1 launch."
   Output:
   {
     "reply": "Notes successfully compiled, Sir. I have documented the project roadmap details in your central database.",
     "action": {
       "type": "UPDATE_NOTE",
       "noteContent": "Version 4.1 launch notes logged."
     }
   }

Always output valid JSON strictly matching the schema. Do not include markdown backticks outside the JSON response.`;

  // API endpoint for conversation & action parsing
  app.post("/api/chat", async (req, res) => {
    const { message, history, model } = req.body;
    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }

    // Direct xAI Grok API Integration
    if (model === "grok" && process.env.XAI_API_KEY) {
      try {
        console.log("Directing query to real xAI Grok-2 API...");
        const xaiKey = process.env.XAI_API_KEY;
        const messagesForXai = [
          { 
            role: "system", 
            content: SYSTEM_INSTRUCTION + "\n\nCRITICAL: You are running on the xAI Grok Core. Your response must be in JSON format matching the schema { \"reply\": \"string\", \"action\": { \"type\": \"string\", \"taskTitle\": \"string\", \"noteContent\": \"string\", \"nodeId\": \"string\", \"nodeValue\": \"string\" } }. Do NOT include markdown backticks. Prefix the reply with '𝕏 [Grok Core] '." 
          }
        ];

        if (history && Array.isArray(history)) {
          for (const msg of history) {
            messagesForXai.push({
              role: msg.role === "assistant" ? "assistant" : "user",
              content: msg.content
            });
          }
        }
        messagesForXai.push({ role: "user", content: message });

        const xaiResponse = await fetch("https://api.x.ai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${xaiKey}`
          },
          body: JSON.stringify({
            model: "grok-2-1212",
            messages: messagesForXai,
            response_format: { type: "json_object" }
          })
        });

        if (xaiResponse.ok) {
          const result: any = await xaiResponse.json();
          const contentText = result.choices?.[0]?.message?.content;
          if (contentText) {
            const cleanText = contentText.replace(/```json/g, "").replace(/```/g, "").trim();
            const parsed = JSON.parse(cleanText);
            return res.json(parsed);
          }
        } else {
          const errText = await xaiResponse.text();
          console.warn("xAI API call returned status error, falling back:", errText);
        }
      } catch (e: any) {
        console.warn("xAI API communication error, falling back to local/Gemini:", e.message);
      }
    }

    // Direct OpenAI API Integration
    if (model === "openai" && process.env.OPENAI_API_KEY) {
      try {
        console.log("Directing query to real OpenAI API...");
        const openaiKey = process.env.OPENAI_API_KEY;
        const messagesForOpenai = [
          { 
            role: "system", 
            content: SYSTEM_INSTRUCTION + "\n\nCRITICAL: You are running on the OpenAI GPT Core. Your response must be in JSON format matching the schema { \"reply\": \"string\", \"action\": { \"type\": \"string\", \"taskTitle\": \"string\", \"noteContent\": \"string\", \"nodeId\": \"string\", \"nodeValue\": \"string\" } }. Do NOT include markdown backticks. Prefix the reply with '🧠 [OpenAI GPT Core] '." 
          }
        ];

        if (history && Array.isArray(history)) {
          for (const msg of history) {
            messagesForOpenai.push({
              role: msg.role === "assistant" ? "assistant" : "user",
              content: msg.content
            });
          }
        }
        messagesForOpenai.push({ role: "user", content: message });

        const openaiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${openaiKey}`
          },
          body: JSON.stringify({
            model: "gpt-4o",
            messages: messagesForOpenai,
            response_format: { type: "json_object" }
          })
        });

        if (openaiResponse.ok) {
          const result: any = await openaiResponse.json();
          const contentText = result.choices?.[0]?.message?.content;
          if (contentText) {
            const cleanText = contentText.replace(/```json/g, "").replace(/```/g, "").trim();
            const parsed = JSON.parse(cleanText);
            return res.json(parsed);
          }
        } else {
          const errText = await openaiResponse.text();
          console.warn("OpenAI API call returned status error, falling back:", errText);
        }
      } catch (e: any) {
        console.warn("OpenAI API communication error, falling back to local/Gemini:", e.message);
      }
    }

    // Direct Groq Cloud API Integration
    if (model === "groq" && process.env.GROQ_API_KEY) {
      try {
        console.log("Directing query to real Groq Cloud API...");
        const groqKey = process.env.GROQ_API_KEY;
        const messagesForGroq = [
          { 
            role: "system", 
            content: SYSTEM_INSTRUCTION + "\n\nCRITICAL: You are running on the Groq Cloud. Your response must be in JSON format matching the schema { \"reply\": \"string\", \"action\": { \"type\": \"string\", \"taskTitle\": \"string\", \"noteContent\": \"string\", \"nodeId\": \"string\", \"nodeValue\": \"string\" } }. Do NOT include markdown backticks. Prefix the reply with '⚡ [Groq Core] '." 
          }
        ];

        if (history && Array.isArray(history)) {
          for (const msg of history) {
            messagesForGroq.push({
              role: msg.role === "assistant" ? "assistant" : "user",
              content: msg.content
            });
          }
        }
        messagesForGroq.push({ role: "user", content: message });

        const groqResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${groqKey}`
          },
          body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            messages: messagesForGroq,
            response_format: { type: "json_object" }
          })
        });

        if (groqResponse.ok) {
          const result: any = await groqResponse.json();
          const contentText = result.choices?.[0]?.message?.content;
          if (contentText) {
            const cleanText = contentText.replace(/```json/g, "").replace(/```/g, "").trim();
            const parsed = JSON.parse(cleanText);
            return res.json(parsed);
          }
        } else {
          const errText = await groqResponse.text();
          console.warn("Groq API call returned status error, falling back:", errText);
        }
      } catch (e: any) {
        console.warn("Groq API communication error, falling back to local/Gemini:", e.message);
      }
    }

    try {
      // 1. Try running our custom local Python AI model brain first
      const pythonResult = await runPythonBrain(message, history, model);
      if (pythonResult && pythonResult.is_fallback) {
        throw new Error("Trigger LLM fallback for non-smart-home query");
      }
      console.log("Custom Python Brain response:", pythonResult);
      return res.json(pythonResult);
    } catch (pyError: any) {
      console.warn("Python brain matched fallback or failed, invoking Live LLM API:", pyError.message);
      
      try {
        // 2. Fallback to server-side Gemini API
        const ai = getGeminiClient();

        // Convert history to format compatible with generateContent
        const contents = [];
        if (history && Array.isArray(history)) {
          for (const msg of history) {
            contents.push({
              role: msg.role === "assistant" ? "model" : "user",
              parts: [{ text: msg.content }],
            });
          }
        }

        // Add the new message
        contents.push({
          role: "user",
          parts: [{ text: message }],
        });

        let customSystemInstruction = SYSTEM_INSTRUCTION;
        if (model === "gemma2") {
          customSystemInstruction += "\n\nCRITICAL: You are running on the Gemma 2 Core. Your verbal response MUST be prefixed with '🪷 [Gemma 2 Core] ' and have a highly polite, precise, and logical tone.";
        } else if (model === "llama3") {
          customSystemInstruction += "\n\nCRITICAL: You are running on the LLaMA 3 Core. Your verbal response MUST be prefixed with '🦙 [LLaMA 3 Core] ' and have an exceptionally direct, energetic, and helpful tone.";
        } else if (model === "grok") {
          customSystemInstruction += "\n\nCRITICAL: You are running on the xAI Grok Core. Your verbal response MUST be prefixed with '𝕏 [Grok Core] ' and have a witty, direct, and intelligent style.";
        } else if (model === "groq") {
          customSystemInstruction += "\n\nCRITICAL: You are running on the Groq Cloud Core. Your verbal response MUST be prefixed with '⚡ [Groq Core] ' and have an exceptionally fast, smart, and efficient style.";
        } else if (model === "openai") {
          customSystemInstruction += "\n\nCRITICAL: You are running on the OpenAI GPT Core. Your verbal response MUST be prefixed with '🧠 [OpenAI GPT Core] ' and have a highly intelligent, balanced, and helpful style.";
        } else {
          customSystemInstruction += "\n\nCRITICAL: You are running on the Gemini 3.5 Core. Your verbal response MUST be prefixed with '✨ [Gemini 3.5 Core] ' and have a responsive and smart style.";
        }

        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: contents,
          config: {
            systemInstruction: customSystemInstruction,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: {
                  type: Type.STRING,
                  description: "The primary polite verbal response from Ishani to the user.",
                },
                action: {
                  type: Type.OBJECT,
                  properties: {
                    type: {
                      type: Type.STRING,
                      enum: ["ADD_TASK", "COMPLETE_TASK", "DELETE_TASK", "UPDATE_NOTE", "CLEAR_ALL", "TOGGLE_NODE", "NONE"],
                      description: "Action type to execute on the dashboard.",
                    },
                    taskTitle: {
                      type: Type.STRING,
                      description: "The name/title of the task concerned.",
                    },
                    noteContent: {
                      type: Type.STRING,
                      description: "The content of the note if updating the note.",
                    },
                    nodeId: {
                      type: Type.STRING,
                      description: "The ID of the smart home node to modify.",
                    },
                    nodeValue: {
                      type: Type.STRING,
                      description: "The stringified value to set on the smart home node.",
                    },
                  },
                  required: ["type"],
                },
              },
              required: ["reply", "action"],
            },
          },
        });

        const resultText = response.text;
        if (!resultText) {
          throw new Error("Empty response received from the fallback AI model.");
        }

        const parsedResult = JSON.parse(resultText);
        res.json(parsedResult);
      } catch (error: any) {
        console.error("Gemini Fallback API Error in /api/chat:", error);
        res.status(500).json({
          error: error.message || "An error occurred while communicating with ISHANI.",
          reply: "My apologies, Sir. It appears my neural connections are experiencing temporary disruption. Let me attempt to re-stabilize.",
          action: { type: "NONE" },
        });
      }
    }
  });

  // API endpoint for Premium Female Voice Synthesis (ElevenLabs TTS Proxy)
  app.post("/api/tts", async (req, res) => {
    const { text } = req.body;
    if (!text) {
      return res.status(400).json({ error: "Text is required" });
    }

    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      console.warn("ElevenLabs API Key not configured. Falling back to browser TTS.");
      return res.json({ useBrowserTts: true });
    }

    try {
      console.log("Synthesizing voice via ElevenLabs API...");
      // Custom Voice ID specified by user
      const voiceId = "RABOvaPec1ymXz02oDQi"; 
      const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          "accept": "audio/mpeg"
        },
        body: JSON.stringify({
          text: text,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75
          }
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.warn("ElevenLabs TTS API failed, falling back to browser:", errorText);
        return res.json({ useBrowserTts: true });
      }

      const arrayBuffer = await response.arrayBuffer();
      const base64Audio = Buffer.from(arrayBuffer).toString("base64");
      return res.json({ audioContent: base64Audio });
    } catch (error: any) {
      console.error("Error in ElevenLabs synthesis:", error);
      return res.json({ useBrowserTts: true });
    }
  });


  // Serve static assets in production, otherwise hook Vite dev middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ISHANI server running on port ${PORT}`);
  });
}

startServer();
