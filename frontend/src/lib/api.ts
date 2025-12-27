// API client for the Unified Inbox backend

import type { Template } from '../types/api';

const API_BASE = '/api';

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  
  const defaultHeaders: HeadersInit = {
    'Content-Type': 'application/json',
  };

  const response = await fetch(url, {
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  return response.json();
}

// Conversations API
export const conversations = {
  list: (params?: {
    page?: number;
    limit?: number;
    channel?: string;
    status?: string;
    unreadOnly?: boolean;
    search?: string;
    sortBy?: 'date' | 'sender' | 'platform' | 'unread';
    sortOrder?: 'asc' | 'desc';
  }) => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.set('page', String(params.page));
    if (params?.limit) searchParams.set('limit', String(params.limit));
    if (params?.channel) searchParams.set('channel', params.channel);
    if (params?.status) searchParams.set('status', params.status);
    if (params?.unreadOnly) searchParams.set('unreadOnly', 'true');
    if (params?.search) searchParams.set('search', params.search);
    if (params?.sortBy) searchParams.set('sortBy', params.sortBy);
    if (params?.sortOrder) searchParams.set('sortOrder', params.sortOrder);

    const query = searchParams.toString();
    return request<any>(`/conversations${query ? `?${query}` : ''}`);
  },

  get: (id: string) => request<any>(`/conversations/${id}`),

  update: (id: string, data: { isUnread?: boolean; status?: string }) =>
    request<any>(`/conversations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  getMessages: (id: string, params?: { page?: number; limit?: number }) => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.set('page', String(params.page));
    if (params?.limit) searchParams.set('limit', String(params.limit));

    const query = searchParams.toString();
    return request<any>(`/conversations/${id}/messages${query ? `?${query}` : ''}`);
  },
};

// Messages API
export const messages = {
  send: (data: {
    conversationId: string;
    text: string;
    attachments?: Array<{ type: string; url: string; filename?: string }>;
  }) =>
    request<any>('/send', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};

// Channels API
export const channels = {
  list: () => request<any[]>('/channels'),
};

// Stats API
export const stats = {
  get: () => request<any>('/stats'),
};

// Export API
export const exportApi = {
  conversations: (params?: {
    channel?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
  }) => {
    const searchParams = new URLSearchParams();
    if (params?.channel) searchParams.set('channel', params.channel);
    if (params?.status) searchParams.set('status', params.status);
    if (params?.startDate) searchParams.set('startDate', params.startDate);
    if (params?.endDate) searchParams.set('endDate', params.endDate);

    const query = searchParams.toString();
    return `${API_BASE}/export/conversations${query ? `?${query}` : ''}`;
  },
};

// Settings API
export const settings = {
  get: () => request<any>('/settings'),

  update: (settingsData: Record<string, string>) =>
    request<any>('/settings', {
      method: 'PUT',
      body: JSON.stringify({ settings: settingsData }),
    }),

  getCredentials: () => request<any>('/settings/credentials'),

  saveCredentials: (channel: string, credentials: Record<string, string>) =>
    request<any>('/settings/credentials', {
      method: 'POST',
      body: JSON.stringify({ channel, credentials }),
    }),

  validateCredentials: (channel: string, credentials?: Record<string, string>) =>
    request<any>('/settings/credentials/validate', {
      method: 'POST',
      body: JSON.stringify({ channel, credentials }),
    }),

  getChannels: () => request<any[]>('/settings/channels'),

  updateChannel: (name: string, data: { isEnabled: boolean }) =>
    request<any>(`/settings/channels/${name}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
};

// Mock API
export const mock = {
  send: (data: {
    channel: string;
    senderName?: string;
    senderPhone?: string;
    senderEmail?: string;
    text: string;
    subject?: string;
  }) =>
    request<any>('/mock/send', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  testWebhook: (channel: string, payload: any) =>
    request<any>('/mock/webhooks', {
      method: 'POST',
      body: JSON.stringify({ channel, payload }),
    }),

  simulateAll: () =>
    request<any>('/mock/simulate-all', {
      method: 'POST',
    }),

  clear: (clearContacts = false) =>
    request<any>(`/mock/clear${clearContacts ? '?clearContacts=true' : ''}`, {
      method: 'DELETE',
    }),
};

// Templates API
export const templates = {
  list: () => request<Template[]>('/templates'),

  get: (id: string) => request<Template>(`/templates/${id}`),

  create: (data: { name: string; body: string; variables: string[]; isActive: boolean }) =>
    request<Template>('/templates', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: string, data: { name: string; body: string; variables: string[]; isActive: boolean }) =>
    request<Template>(`/templates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  delete: (id: string) =>
    request<{ success: boolean }>(`/templates/${id}`, {
      method: 'DELETE',
    }),

  duplicate: (id: string) =>
    request<Template>(`/templates/${id}/duplicate`, {
      method: 'POST',
    }),

  preview: (id: string, variables: Record<string, string>) =>
    request<{ preview: string; template: Template }>(`/templates/${id}/preview`, {
      method: 'POST',
      body: JSON.stringify({ variables }),
    }),

  send: (id: string, conversationId: string, variables?: Record<string, string>) =>
    request<{ success: boolean; message: any }>(`/templates/${id}/send`, {
      method: 'POST',
      body: JSON.stringify({ conversationId, variables }),
    }),
};

// Backup API
export const backup = {
  list: () => request<{ backups: any[] }>('/backup/list'),

  create: () =>
    request<any>('/backup/create', {
      method: 'POST',
    }),

  download: (filename: string) => `${API_BASE}/backup/download/${filename}`,

  restore: (filename: string) =>
    request<any>('/backup/restore', {
      method: 'POST',
      body: JSON.stringify({ filename }),
    }),

  upload: (file: File) => {
    const formData = new FormData();
    formData.append('backup', file);
    return fetch(`${API_BASE}/backup/upload`, {
      method: 'POST',
      body: formData,
    }).then((res) => res.json());
  },

  delete: (filename: string) =>
    request<{ success: boolean }>(`/backup/${filename}`, {
      method: 'DELETE',
    }),
};

export const api = {
  conversations,
  messages,
  channels,
  stats,
  export: exportApi,
  settings,
  mock,
  templates,
  backup,
};

export default api;
