import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { wsClient, WS_EVENTS } from './lib/websocket';
import Layout from './components/Layout';
import InboxPage from './pages/InboxPage';
import ConversationPage from './pages/ConversationPage';
import TemplatesPage from './pages/TemplatesPage';
import SettingsPage from './pages/SettingsPage';
import { ToastProvider } from './components/ToastProvider';
import { ThemeProvider } from './contexts/ThemeContext';
import { Conversation, Message } from './types/api';

export default function App() {
  const [isConnected, setIsConnected] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [newMessageCount, setNewMessageCount] = useState(0);

  useEffect(() => {
    // Connect to WebSocket
    wsClient.connect();

    // Listen for connection events
    const unsubConnect = wsClient.on('connected', () => {
      setIsConnected(true);
    });

    const unsubDisconnect = wsClient.on('disconnected', () => {
      setIsConnected(false);
    });

    // Listen for new messages
    const unsubNewMessage = wsClient.on(WS_EVENTS.NEW_MESSAGE, (data: Message & { conversation?: Conversation }) => {
      console.log('New message received:', data);
      setNewMessageCount((prev) => prev + 1);
      
      // Update conversations list if we have the conversation data
      if (data.conversation) {
        setConversations((prev) => {
          const existing = prev.find((c) => c.id === data.conversation!.id);
          if (existing) {
            return prev
              .map((c) => (c.id === data.conversation!.id ? data.conversation! : c))
              .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
          }
          return [data.conversation!, ...prev];
        });
      }
    });

    // Listen for conversation updates
    const unsubConversationUpdate = wsClient.on(WS_EVENTS.CONVERSATION_UPDATED, (data: Conversation) => {
      console.log('Conversation updated:', data);
      setConversations((prev) => {
        const existing = prev.find((c) => c.id === data.id);
        if (existing) {
          return prev
            .map((c) => (c.id === data.id ? data : c))
            .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
        }
        return [data, ...prev];
      });
    });

    // Cleanup
    return () => {
      unsubConnect();
      unsubDisconnect();
      unsubNewMessage();
      unsubConversationUpdate();
      wsClient.disconnect();
    };
  }, []);

  return (
    <ThemeProvider>
      <ToastProvider>
        <BrowserRouter>
          <Layout isConnected={isConnected} newMessageCount={newMessageCount}>
            <Routes>
              <Route
                path="/"
                element={
                  <InboxPage
                    conversations={conversations}
                    setConversations={setConversations}
                  />
                }
              />
              <Route
                path="/thread/:conversationId"
                element={<ConversationPage />}
              />
              <Route path="/templates" element={<TemplatesPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </ToastProvider>
    </ThemeProvider>
  );
}
