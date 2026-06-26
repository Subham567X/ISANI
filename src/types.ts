export type AssistantState = "idle" | "listening" | "thinking" | "speaking";

export interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  state?: AssistantState;
}

export interface Task {
  id: string;
  title: string;
  completed: boolean;
  createdAt: Date;
}

export interface SmartNode {
  id: string;
  label: string;
  type: string;
  status: string;
  value?: string | number | boolean;
  category: "SYSTEM" | "AUDIO" | "NET";
}

export interface IshaniAction {
  type: "ADD_TASK" | "COMPLETE_TASK" | "DELETE_TASK" | "UPDATE_NOTE" | "CLEAR_ALL" | "TOGGLE_NODE" | "NONE";
  taskTitle?: string;
  noteContent?: string;
  nodeId?: string;
  nodeValue?: any;
}

export interface ChatResponse {
  reply: string;
  action: IshaniAction;
  error?: string;
}

export interface SystemDiagnostic {
  latency: number;
  uptime: string;
  cpuLoad: number;
  memoryUsage: string;
  temp: number;
  objectsCount: number;
}
