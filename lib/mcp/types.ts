import type { ChatAttachment } from '@/lib/storage/uploaded-files';

// MCP 相關類型定義

export interface MCPClientConfig {
  serverUrl: string;
  apiKey?: string;
}

export interface MCPRequest {
  message: string;
  workloadLevel: 'instant' | 'basic' | 'standard' | 'professional';
  selectedFunction?: 'lab' | 'radiology' | 'medical_record' | 'medication';
  fileUrl?: string;
  /** Content of fileUrl, already read from storage. */
  attachment?: ChatAttachment;
  localAttachment?: {
    fileName: string;
    fileType: string;
    buffer: Buffer;
  };
  modelName?: string;  // 新增：模型名稱
  conversationHistory?: Array<{
    role: 'user' | 'assistant';
    content: string;
    attachment?: ChatAttachment;
  }>;
}

export interface MCPResponse {
  content: string;
  skillsUsed?: string[];
  metadata?: Record<string, any>;
}
