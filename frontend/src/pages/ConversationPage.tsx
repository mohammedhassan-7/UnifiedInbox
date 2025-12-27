import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeftIcon,
  EllipsisVerticalIcon,
  CheckCircleIcon,
  ArchiveBoxIcon,
  PhoneIcon,
  EnvelopeIcon,
} from '@heroicons/react/24/outline';
import api from '../lib/api';
import { wsClient, WS_EVENTS } from '../lib/websocket';
import { Conversation, Message } from '../types/api';
import MessageBubble from '../components/MessageBubble';
import MessageInput from '../components/MessageInput';
import ChannelIcon from '../components/ChannelIcon';
import {
  getChannelColor,
  getInitials,
  getAvatarColor,
  formatMessageDate,
} from '../lib/utils';

export default function ConversationPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const navigate = useNavigate();

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);

  // Load conversation and messages
  useEffect(() => {
    if (!conversationId) return;

    const loadData = async () => {
      setIsLoading(true);
      try {
        const [convData, msgData] = await Promise.all([
          api.conversations.get(conversationId),
          api.conversations.getMessages(conversationId),
        ]);

        setConversation(convData);
        setMessages(msgData.messages);

        // Mark as read
        if (convData.isUnread) {
          api.conversations.update(conversationId, { isUnread: false });
        }
      } catch (error) {
        console.error('Failed to load conversation:', error);
        navigate('/');
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [conversationId, navigate]);

  // Join WebSocket room
  useEffect(() => {
    if (!conversationId) return;

    wsClient.joinConversation(conversationId);

    return () => {
      wsClient.leaveConversation(conversationId);
    };
  }, [conversationId]);

  // Listen for new messages
  useEffect(() => {
    const unsubNewMessage = wsClient.on(WS_EVENTS.NEW_MESSAGE, (data: Message) => {
      if (data.conversationId === conversationId) {
        setMessages((prev) => {
          // Avoid duplicates
          if (prev.find((m) => m.id === data.id)) {
            return prev;
          }
          return [...prev, data];
        });
      }
    });

    const unsubTyping = wsClient.on(WS_EVENTS.USER_TYPING, (data: { conversationId: string; isTyping: boolean }) => {
      if (data.conversationId === conversationId) {
        setIsTyping(data.isTyping);
      }
    });

    return () => {
      unsubNewMessage();
      unsubTyping();
    };
  }, [conversationId]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Close actions menu on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (actionsRef.current && !actionsRef.current.contains(e.target as Node)) {
        setShowActions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSendMessage = async (text: string) => {
    if (!conversationId || isSending) return;

    setIsSending(true);
    try {
      await api.messages.send({ conversationId, text });
      // Message will be added via WebSocket
    } catch (error) {
      console.error('Failed to send message:', error);
      throw error;
    } finally {
      setIsSending(false);
    }
  };

  const handleMarkResolved = async () => {
    if (!conversationId) return;

    try {
      const updated = await api.conversations.update(conversationId, { status: 'resolved' });
      setConversation(updated);
      setShowActions(false);
    } catch (error) {
      console.error('Failed to update conversation:', error);
    }
  };

  const handleArchive = async () => {
    if (!conversationId) return;

    try {
      await api.conversations.update(conversationId, { status: 'archived' });
      navigate('/');
    } catch (error) {
      console.error('Failed to archive conversation:', error);
    }
  };

  const handleTypingStart = useCallback(() => {
    if (conversationId) {
      wsClient.startTyping(conversationId);
    }
  }, [conversationId]);

  const handleTypingStop = useCallback(() => {
    if (conversationId) {
      wsClient.stopTyping(conversationId);
    }
  }, [conversationId]);

  // Group messages by date
  const groupedMessages: { date: string; messages: Message[] }[] = [];
  let currentDate = '';

  for (const message of messages) {
    const messageDate = formatMessageDate(message.createdAt);
    if (messageDate !== currentDate) {
      currentDate = messageDate;
      groupedMessages.push({ date: messageDate, messages: [message] });
    } else {
      groupedMessages[groupedMessages.length - 1].messages.push(message);
    }
  }

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <p className="text-gray-500 dark:text-gray-400">Conversation not found</p>
      </div>
    );
  }

  const contact = conversation.contact;
  const channel = conversation.channel;
  const displayName = contact.name || contact.email || contact.phone || 'Unknown';

  return (
    <div className="h-full flex flex-col bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          {/* Back button */}
          <button
            onClick={() => navigate('/')}
            className="p-2 -ml-2 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
          >
            <ArrowLeftIcon className="w-5 h-5" />
          </button>

          {/* Avatar */}
          <div className="relative">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-medium ${getAvatarColor(
                conversation.id
              )}`}
            >
              {getInitials(displayName)}
            </div>
            <div
              className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center border-2 border-white dark:border-gray-800"
              style={{ backgroundColor: getChannelColor(channel.name) }}
            >
              <ChannelIcon channel={channel.name} className="w-2.5 h-2.5 text-white" />
            </div>
          </div>

          {/* Contact info */}
          <div>
            <h2 className="font-semibold text-gray-900 dark:text-white">{displayName}</h2>
            <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs"
                style={{
                  backgroundColor: `${getChannelColor(channel.name)}20`,
                  color: getChannelColor(channel.name),
                }}
              >
                <ChannelIcon channel={channel.name} className="w-3 h-3" />
                {channel.displayName}
              </span>
              {conversation.status === 'resolved' && (
                <span className="text-xs text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30 px-1.5 py-0.5 rounded">
                  Resolved
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="relative" ref={actionsRef}>
          <button
            onClick={() => setShowActions(!showActions)}
            className="p-2 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
          >
            <EllipsisVerticalIcon className="w-5 h-5" />
          </button>

          {showActions && (
            <div className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-1 z-10">
              {contact.phone && (
                <a
                  href={`tel:${contact.phone}`}
                  className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  <PhoneIcon className="w-4 h-4" />
                  Call {contact.phone}
                </a>
              )}
              {contact.email && (
                <a
                  href={`mailto:${contact.email}`}
                  className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  <EnvelopeIcon className="w-4 h-4" />
                  Email {contact.email}
                </a>
              )}
              <button
                onClick={handleMarkResolved}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                <CheckCircleIcon className="w-4 h-4" />
                Mark as Resolved
              </button>
              <button
                onClick={handleArchive}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
              >
                <ArchiveBoxIcon className="w-4 h-4" />
                Archive
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Subject (for emails) */}
      {conversation.subject && (
        <div className="bg-gray-100 dark:bg-gray-800 px-4 py-2 text-sm text-gray-900 dark:text-gray-100 border-b border-gray-200 dark:border-gray-700">
          <span className="font-medium">Subject:</span> {conversation.subject}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <div className="text-center text-gray-500 dark:text-gray-400 mt-8">
            <p>No messages yet</p>
            <p className="text-sm">Send a message to start the conversation</p>
          </div>
        ) : (
          <div className="space-y-4">
            {groupedMessages.map((group) => (
              <div key={group.date}>
                {/* Date separator */}
                <div className="flex items-center justify-center my-4">
                  <span className="px-3 py-1 bg-gray-200 dark:bg-gray-700 rounded-full text-xs text-gray-600 dark:text-gray-300">
                    {group.date}
                  </span>
                </div>

                {/* Messages */}
                <div className="space-y-2">
                  {group.messages.map((message) => (
                    <MessageBubble key={message.id} message={message} />
                  ))}
                </div>
              </div>
            ))}

            {/* Typing indicator */}
            {isTyping && (
              <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 text-sm">
                <div className="flex gap-1">
                  <span className="typing-dot w-2 h-2 bg-gray-400 dark:bg-gray-500 rounded-full"></span>
                  <span className="typing-dot w-2 h-2 bg-gray-400 dark:bg-gray-500 rounded-full"></span>
                  <span className="typing-dot w-2 h-2 bg-gray-400 dark:bg-gray-500 rounded-full"></span>
                </div>
                <span>Typing...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Message Input */}
      <MessageInput
        onSend={handleSendMessage}
        disabled={conversation.status === 'archived'}
        placeholder={
          conversation.status === 'archived'
            ? 'This conversation is archived'
            : `Message ${displayName}...`
        }
        onTypingStart={handleTypingStart}
        onTypingStop={handleTypingStop}
      />
    </div>
  );
}
