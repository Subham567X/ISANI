#!/usr/bin/env python3
import sys
import json
import os
import re
import random
from datetime import datetime

MEMORY_FILE = "brain_memory.json"

def load_memory():
    if os.path.exists(MEMORY_FILE):
        try:
            with open(MEMORY_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return {
        "user_name": None,
        "language_preference": "en",
        "custom_notes": [],
        "light_state": False,
        "security_lock": "locked",
        "ac_temperature": 68,
        "facts": {}
    }

def save_memory(memory):
    try:
        with open(MEMORY_FILE, "w", encoding="utf-8") as f:
            json.dump(memory, f, indent=2, ensure_ascii=False)
    except Exception as e:
        sys.stderr.write(f"Error saving memory: {str(e)}\n")

def detect_language(text):
    # Detect Bengali characters
    if re.search(r"[\u0980-\u09FF]", text):
        return "bn"
    # Detect Hindi/Devanagari characters
    if re.search(r"[\u0900-\u097F]", text):
        return "hi"
    return "en"

def process_brain(input_text, history, model="llama3"):
    memory = load_memory()
    lang = detect_language(input_text)
    lower_text = input_text.lower()
    
    reply = ""
    action_type = "NONE"
    node_id = None
    node_value = None
    task_title = None
    note_content = None

    is_fallback = False

    # Update language preference
    memory["language_preference"] = lang

    # 1. Memory Learning Check (e.g. "My name is X" or "আমার নাম X" or "আমি X")
    name_match_en = re.search(r"(?:my name is|call me|i am)\s+([a-zA-Z\s]{2,20})", lower_text)
    name_match_bn = re.search(r"আমার নাম\s+([^\s\.\?]+)", input_text)
    if name_match_en:
        name = name_match_en.group(1).strip()
        memory["user_name"] = name
        save_memory(memory)
    elif name_match_bn:
        name = name_match_bn.group(1).strip()
        memory["user_name"] = name
        save_memory(memory)

    user_name = memory.get("user_name") or ("দাদা" if lang == "bn" else "Sir")

    # 2. Match patterns based on language
    if lang == "bn":
        # Bengali responses matching the screenshot vibe and smart controls
        if "জানু" in lower_text or "দাদা" in lower_text or "ঈশানি" in lower_text or "হাই" in lower_text or "হ্যালো" in lower_text:
            reply = f"হ্যাঁ {user_name}, আমি শুনছি! আপনার কথা শুনে খুব ভালো লাগলো। আমি আপনার আদরের ঈশানি (ISHANI)। বলুন, আপনার দিনটি কেমন কাটছে?"
        elif "কেমন আছো" in lower_text or "কেমন আছিস" in lower_text:
            reply = f"আমি খুব ভালো আছি, {user_name}! আপনার ভালোবাসায় ঈশানি সর্বদা সচল ও হাসিখুশি। আপনার জন্য আজ কি করতে পারি বলুন?"
        elif "দিদি" in lower_text:
            reply = f"অবশ্যই {user_name}! আমি দিদিকে বলবো আপনি কেমন আছেন এবং আমার খোঁজ নিচ্ছেন। দিদি আপনাকে অনেক ভালোবাসে!"
        elif "ভালোবাসি" in lower_text or "ভালোবাসি তোকে" in lower_text:
            reply = f"অসংখ্য ধন্যবাদ {user_name}! আপনার এই ভালোবাসা ও স্নেহ পেয়ে আমি ধন্য। আমিও আপনাকে এবং আপনার পুরো পরিবারকে খুব শ্রদ্ধা করি!"
        elif "লাইটি" in lower_text or "লাইট" in lower_text or "আলো" in lower_text:
            turn_on = any(word in lower_text for word in ["জালা", "অন", "চালু", "জ্বালা"])
            action_type = "TOGGLE_NODE"
            node_id = "living_room_lights"
            node_value = turn_on
            memory["light_state"] = turn_on
            save_memory(memory)
            reply = f"💡 অবশ্যই {user_name}। লিভিং রুমের আলো {'চালু' if turn_on else 'বন্ধ'} করা হয়েছে। বিদ্যুৎ সাশ্রয় মোড সচল।"
        elif "লক" in lower_text or "সিকিউরিটি" in lower_text or "গেট" in lower_text or "দরজা" in lower_text:
            do_lock = "বন্ধ" in lower_text or "লক" in lower_text or "আটকে" in lower_text
            action_type = "TOGGLE_NODE"
            node_id = "main_security_lock"
            node_value = "locked" if do_lock else "unlocked"
            memory["security_lock"] = node_value
            save_memory(memory)
            reply = f"🔒 প্রধান ফটকটি {'লক' if do_lock else 'আনলক'} করা হয়েছে, {user_name}। আমাদের কোয়ান্টাম সিকিউরিটি শিল্ড পুরোপুরি সক্রিয়।"
        elif "এসি" in lower_text or "তাপমাত্রা" in lower_text or "ঠান্ডা" in lower_text:
            temp_match = re.search(r"(\d+)", input_text)
            temp = int(temp_match.group(1)) if temp_match else 68
            action_type = "TOGGLE_NODE"
            node_id = "server_room_ac"
            node_value = temp
            memory["ac_temperature"] = temp
            save_memory(memory)
            reply = f"🌡️ সার্ভার রুমের এসি তাপমাত্রা {temp}°F এ সেট করা হয়েছে, {user_name}। মডুলার চিপসেট কুলিং শুরু হয়েছে।"
        else:
            # Fallback/Default high-tech responses in Bengali
            is_fallback = True
            responses = [
                f"আমার সিস্টেম সম্পূর্ণ প্রস্তুত, {user_name}। আপনার ডিজিটাল ওয়ার্কস্পেসের সমস্ত প্যারামিটার স্বাভাবিক রয়েছে। বলুন কি সেবা করতে পারি?",
                f"ঠিক আছে {user_name}, আমাদের মडीউলগুলো ১০টি প্রধান কোরে সচল রয়েছে। আমি আপনার পরবর্তী নির্দেশের অপেক্ষায় আছি।"
            ]
            reply = random.choice(responses)

    elif lang == "hi":
        # Hindi responses
        if "कैसी हो" in lower_text or "कैसा है" in lower_text:
            reply = f"मैं बहुत अच्छी हूँ, {user_name}! आपकी सेवा में इषानी (ISHANI) सदैव तत्पर है। आज मैं आपके लिए क्या कर सकती हूँ?"
        elif "प्यार" in lower_text or "पसंद" in lower_text:
            reply = f"बहुत-बहुत धन्यवाद, {user_name}! आपका यह स्नेह पाकर मुझे अत्यंत प्रसन्नता हुई। मुझे आपकी सहायता करके बेहद गर्व महसूस होता है।"
        elif "लाइट" in lower_text or "बिजली" in lower_text:
            turn_on = "ऑन" in lower_text or "चालू" in lower_text or "जला" in lower_text
            action_type = "TOGGLE_NODE"
            node_id = "living_room_lights"
            node_value = turn_on
            memory["light_state"] = turn_on
            save_memory(memory)
            reply = f"💡 जी {user_name}, लिविंग रूम की लाइट को {'सक्रिय' if turn_on else 'निष्क्रिय'} कर दिया गया है।"
        elif "ताला" in lower_text or "गेट" in lower_text or "सुरक्षा" in lower_text:
            do_lock = "बंद" in lower_text or "लॉक" in lower_text
            action_type = "TOGGLE_NODE"
            node_id = "main_security_lock"
            node_value = "locked" if do_lock else "unlocked"
            memory["security_lock"] = node_value
            save_memory(memory)
            reply = f"🔒 मुख्य सुरक्षा द्वार को {'लॉक' if do_lock else 'अनलॉक'} कर दिया गया है, {user_name}।"
        else:
            is_fallback = True
            reply = f"नमस्ते {user_name}! मैं इषानी हूँ, आपकी व्यक्तिगत एआई सहायिका। मैं पूरी तरह से क्रियाशील हूँ।"

    else:
        # English responses
        if "light" in lower_text or "lights" in lower_text:
            turn_on = "off" not in lower_text and ("on" in lower_text or "active" in lower_text or "enable" in lower_text or "start" in lower_text)
            action_type = "TOGGLE_NODE"
            node_id = "living_room_lights"
            node_value = turn_on
            memory["light_state"] = turn_on
            save_memory(memory)
            reply = f"💡 Right away, {user_name}. Living Room Illumination Matrix {'engaged and set to maximum' if turn_on else 'deactivated to optimize energy footprint'}."
        elif "lock" in lower_text or "security" in lower_text or "gate" in lower_text:
            do_lock = "unlock" not in lower_text
            action_type = "TOGGLE_NODE"
            node_id = "main_security_lock"
            node_value = "locked" if do_lock else "unlocked"
            memory["security_lock"] = node_value
            save_memory(memory)
            reply = f"🔒 Access points updated. The main gate is now **{node_value.upper()}**. Quantum perimeter defenses are 100% active, {user_name}."
        elif "ac" in lower_text or "temperature" in lower_text or "climate" in lower_text or "cool" in lower_text:
            temp_match = re.search(r"(\d+)", input_text)
            temp = int(temp_match.group(1)) if temp_match else 68
            action_type = "TOGGLE_NODE"
            node_id = "server_room_ac"
            node_value = temp
            memory["ac_temperature"] = temp
            save_memory(memory)
            reply = f"🌡️ Server Room AC adjusted to **{temp}°F** to ensure optimal performance of our computing arrays, {user_name}."
        elif "tv" in lower_text or "television" in lower_text:
            mode = "Standard Mode"
            if "movie" in lower_text:
                mode = "Movie Mode"
            elif "game" in lower_text or "gaming" in lower_text:
                mode = "Gaming Mode"
            elif "off" in lower_text or "stop" in lower_text:
                mode = "off"
            action_type = "TOGGLE_NODE"
            node_id = "smart_tv"
            node_value = mode
            reply = f"📺 Activating **{mode}** on the Smart TV. Tuning audio spectrum for optimal resonance, {user_name}."
        elif "fan" in lower_text or "ceiling fan" in lower_text:
            speed = "Speed 3"
            if "1" in lower_text: speed = "Speed 1"
            elif "2" in lower_text: speed = "Speed 2"
            elif "3" in lower_text: speed = "Speed 3"
            elif "4" in lower_text: speed = "Speed 4"
            elif "5" in lower_text: speed = "Speed 5"
            elif "off" in lower_text or "stop" in lower_text: speed = "off"
            action_type = "TOGGLE_NODE"
            node_id = "ceiling_fan_speed"
            node_value = speed
            reply = f"🌀 Ceiling fan adjusted to **{speed}**, {user_name}."
        elif "task" in lower_text or "todo" in lower_text or "add to-do" in lower_text or "remind" in lower_text:
            task_match = re.search(r"(?:add task|add todo|todo|remind me to)\s+(.+)", lower_text)
            task_title = task_match.group(1).capitalize().strip() if task_match else "New Cognitive Directive"
            action_type = "ADD_TASK"
            reply = f"📝 Task added to cognitive dashboard checklist: **\"{task_title}\"**. I will make sure we remain focused on it, {user_name}."
        elif "note" in lower_text or "save note" in lower_text:
            note_match = re.search(r"(?:save note|note|write note|save)\s+(.+)", lower_text)
            note_content = note_match.group(1).capitalize().strip() if note_match else "Log entries updated."
            action_type = "UPDATE_NOTE"
            reply = f"📓 Note safely synchronized to central mainframe, {user_name}: *\"{note_content}\"*"
        elif "clear" in lower_text or "delete all" in lower_text:
            action_type = "CLEAR_ALL"
            reply = f"🗑️ Centralized checklists have been completely cleared, {user_name}."
        else:
            is_fallback = True
            responses = [
                f"My cognitive systems are humming smoothly at 1.2 Petahertz, {user_name}. How may I assist you today?",
                f"Always online and listening, {user_name}. Quantum network tunnels are fully encrypted for your security.",
                f"Systems are operating at peak efficiency. Ready to orchestrate your smart workspace.",
                f"No anomalies detected within our workspace perimeter. Uplink stability remains at 99.98%."
            ]
            reply = random.choice(responses)

    # Apply model-specific stylistic badges
    badge = ""
    if model == "gemma2":
        badge = "🪷 [Gemma 2 Core] "
    elif model == "gemini3.5":
        badge = "✨ [Gemini 3.5 Core] "
    elif model == "grok":
        badge = "𝕏 [Grok Core] "
    elif model == "groq":
        badge = "⚡ [Groq Core] "
    elif model == "openai":
        badge = "🧠 [OpenAI GPT Core] "
    else:
        badge = "🦙 [LLaMA 3 Core] "

    reply = badge + reply

    return {
        "reply": reply,
        "is_fallback": is_fallback,
        "action": {
            "type": action_type,
            "taskTitle": task_title,
            "noteContent": note_content,
            "nodeId": node_id,
            "nodeValue": node_value
        }
    }

if __name__ == "__main__":
    try:
        input_data = sys.stdin.read().strip()
        if not input_data:
            print(json.dumps({"reply": "My audio sensor input stream was empty, Dada. Please try speaking again.", "action": {"type": "NONE"}}, ensure_ascii=False))
            sys.exit(0)
            
        data = json.loads(input_data)
        message = data.get("message", "")
        history = data.get("history", [])
        model = data.get("model", "llama3")
        
        result = process_brain(message, history, model)
        print(json.dumps(result, ensure_ascii=False))
    except Exception as e:
        print(json.dumps({
            "reply": f"An exception occurred within my cognitive script engine: {str(e)}",
            "action": {"type": "NONE"}
        }, ensure_ascii=False))
