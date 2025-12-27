import { Server, Socket } from 'socket.io';

/**
 * WebSocket event types
 */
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

/**
 * Setup WebSocket handlers
 */
export function setupWebSocket(io: Server): void {
  io.on('connection', (socket: Socket) => {
    console.log(`📡 Client connected: ${socket.id}`);

    // Send connection status
    socket.emit(WS_EVENTS.CONNECTION_STATUS, {
      connected: true,
      socketId: socket.id,
      timestamp: new Date().toISOString(),
    });

    // Join a conversation room
    socket.on(WS_EVENTS.JOIN_CONVERSATION, (conversationId: string) => {
      socket.join(`conversation:${conversationId}`);
      console.log(`Socket ${socket.id} joined conversation ${conversationId}`);
    });

    // Leave a conversation room
    socket.on(WS_EVENTS.LEAVE_CONVERSATION, (conversationId: string) => {
      socket.leave(`conversation:${conversationId}`);
      console.log(`Socket ${socket.id} left conversation ${conversationId}`);
    });

    // Handle typing indicators
    socket.on(WS_EVENTS.TYPING_START, (data: { conversationId: string }) => {
      socket.to(`conversation:${data.conversationId}`).emit(WS_EVENTS.USER_TYPING, {
        conversationId: data.conversationId,
        isTyping: true,
      });
    });

    socket.on(WS_EVENTS.TYPING_STOP, (data: { conversationId: string }) => {
      socket.to(`conversation:${data.conversationId}`).emit(WS_EVENTS.USER_TYPING, {
        conversationId: data.conversationId,
        isTyping: false,
      });
    });

    // Handle disconnection
    socket.on('disconnect', (reason: string) => {
      console.log(`📴 Client disconnected: ${socket.id} (${reason})`);
    });
  });
}

/**
 * Broadcast a new message to all connected clients
 */
export function broadcastNewMessage(io: Server, message: any): void {
  // Broadcast to all clients
  io.emit(WS_EVENTS.NEW_MESSAGE, message);
  
  // Also send to specific conversation room
  if (message.conversationId) {
    io.to(`conversation:${message.conversationId}`).emit(WS_EVENTS.NEW_MESSAGE, message);
  }
}

/**
 * Broadcast conversation update
 */
export function broadcastConversationUpdate(io: Server, conversation: any): void {
  io.emit(WS_EVENTS.CONVERSATION_UPDATED, conversation);
}

/**
 * Broadcast message status update
 */
export function broadcastMessageUpdate(io: Server, message: any): void {
  io.emit(WS_EVENTS.MESSAGE_UPDATED, message);
  
  if (message.conversationId) {
    io.to(`conversation:${message.conversationId}`).emit(WS_EVENTS.MESSAGE_UPDATED, message);
  }
}
