import { io, Socket } from 'socket.io-client';

// WebSocket event types (matching backend)
export const WS_EVENTS = {
  // Client -> Server
  JOIN_CONVERSATION: 'join:conversation',
  LEAVE_CONVERSATION: 'leave:conversation',
  TYPING_START: 'typing:start',
  TYPING_STOP: 'typing:stop',

  // Server -> Client
  NEW_MESSAGE: 'message:new',
  MESSAGE_UPDATED: 'message:updated',
  CONVERSATION_UPDATED: 'conversation:updated',
  USER_TYPING: 'user:typing',
  CONNECTION_STATUS: 'connection:status',
};

class WebSocketClient {
  private socket: Socket | null = null;
  private listeners: Map<string, Set<(data: any) => void>> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  connect(): Socket {
    if (this.socket?.connected) {
      return this.socket;
    }

    // Connect to the backend server
    this.socket = io(window.location.origin, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });

    this.socket.on('connect', () => {
      console.log('🔌 WebSocket connected:', this.socket?.id);
      this.reconnectAttempts = 0;
      this.emit('connected', { socketId: this.socket?.id });
    });

    this.socket.on('disconnect', (reason) => {
      console.log('🔌 WebSocket disconnected:', reason);
      this.emit('disconnected', { reason });
    });

    this.socket.on('connect_error', (error) => {
      console.error('🔌 WebSocket connection error:', error);
      this.reconnectAttempts++;
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        console.error('Max reconnection attempts reached');
      }
    });

    // Listen for server events
    this.socket.on(WS_EVENTS.NEW_MESSAGE, (data) => {
      this.emit(WS_EVENTS.NEW_MESSAGE, data);
    });

    this.socket.on(WS_EVENTS.MESSAGE_UPDATED, (data) => {
      this.emit(WS_EVENTS.MESSAGE_UPDATED, data);
    });

    this.socket.on(WS_EVENTS.CONVERSATION_UPDATED, (data) => {
      this.emit(WS_EVENTS.CONVERSATION_UPDATED, data);
    });

    this.socket.on(WS_EVENTS.USER_TYPING, (data) => {
      this.emit(WS_EVENTS.USER_TYPING, data);
    });

    this.socket.on(WS_EVENTS.CONNECTION_STATUS, (data) => {
      this.emit(WS_EVENTS.CONNECTION_STATUS, data);
    });

    return this.socket;
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  // Join a conversation room for targeted updates
  joinConversation(conversationId: string): void {
    this.socket?.emit(WS_EVENTS.JOIN_CONVERSATION, conversationId);
  }

  // Leave a conversation room
  leaveConversation(conversationId: string): void {
    this.socket?.emit(WS_EVENTS.LEAVE_CONVERSATION, conversationId);
  }

  // Send typing indicator
  startTyping(conversationId: string): void {
    this.socket?.emit(WS_EVENTS.TYPING_START, { conversationId });
  }

  stopTyping(conversationId: string): void {
    this.socket?.emit(WS_EVENTS.TYPING_STOP, { conversationId });
  }

  // Event listener management
  on(event: string, callback: (data: any) => void): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);

    // Return unsubscribe function
    return () => {
      this.listeners.get(event)?.delete(callback);
    };
  }

  off(event: string, callback: (data: any) => void): void {
    this.listeners.get(event)?.delete(callback);
  }

  private emit(event: string, data: any): void {
    this.listeners.get(event)?.forEach((callback) => {
      try {
        callback(data);
      } catch (error) {
        console.error('Error in WebSocket listener:', error);
      }
    });
  }

  get isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  get socketId(): string | undefined {
    return this.socket?.id;
  }
}

// Export singleton instance
export const wsClient = new WebSocketClient();
