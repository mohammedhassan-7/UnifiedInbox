// API Types matching the backend models

export interface Channel {
  id: string;
  name: string;
  displayName: string;
  icon: string | null;
  color: string | null;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Contact {
  id: string;
  externalId: string | null;
  channel: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  avatarUrl: string | null;
  metadata: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Conversation {
  id: string;
  channelId: string;
  channel: Channel;
  contactId: string;
  contact: Contact;
  subject: string | null;
  status: 'open' | 'resolved' | 'archived';
  isUnread: boolean;
  lastMessageAt: string;
  lastMessageText: string | null;
  metadata: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Attachment {
  id: string;
  messageId: string;
  filename: string;
  mimeType: string;
  size: number;
  url: string;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  externalId: string | null;
  direction: 'inbound' | 'outbound';
  content: string;
  contentType: 'text' | 'image' | 'file' | 'audio' | 'video';
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed';
  metadata: string | null;
  createdAt: string;
  updatedAt: string;
  attachments?: Attachment[];
  conversation?: Conversation;
}

export interface PaginatedResponse<T = unknown> {
  data?: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface ConversationsResponse extends PaginatedResponse<Conversation> {
  conversations: Conversation[];
}

export interface MessagesResponse extends PaginatedResponse<Message> {
  messages: Message[];
}

export interface Stats {
  total: number;
  unread: number;
  open: number;
  resolved: number;
  byChannel: Array<{
    channel: Channel;
    count: number;
  }>;
  mockMode: boolean;
}

export interface CredentialStatus {
  configured: boolean;
  fromEnv?: boolean;
  keys: Array<{
    key: string;
    isActive: boolean;
    updatedAt: string;
  }>;
}

export interface CredentialsStatus {
  whatsapp: CredentialStatus;
  instagram: CredentialStatus;
  messenger: CredentialStatus;
  telegram: CredentialStatus;
  email: CredentialStatus;
}

export interface Settings {
  settings: Record<string, string>;
  mockMode: boolean;
  envMockMode: boolean;
}

// Template types
export interface TemplateAttachment {
  id: string;
  templateId: string;
  filename: string;
  mimeType: string;
  size: number;
  url: string;
  createdAt: string;
}

export interface Template {
  id: string;
  name: string;
  body: string;
  variables: string[];
  category: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  attachments: TemplateAttachment[];
}

export interface TemplatePreview extends Template {
  previewBody: string;
  originalBody: string;
}

// Backup types
export interface BackupLog {
  id: string;
  filename: string;
  size: number;
  type: 'backup' | 'restore';
  status: 'completed' | 'failed' | 'deleted';
  error: string | null;
  createdAt: string;
  exists?: boolean;
}

export interface BackupResult {
  success: boolean;
  filename: string;
  size: number;
  timestamp: string;
  counts: {
    conversations: number;
    contacts: number;
    messages: number;
    templates: number;
    settings: number;
  };
}

export interface RestoreResult {
  success: boolean;
  restored: {
    conversations: number;
    contacts: number;
    messages: number;
    templates: number;
    settings: number;
  };
}

// Sorting types
export type SortField = 'date' | 'sender' | 'platform' | 'unread';
export type SortOrder = 'asc' | 'desc';
