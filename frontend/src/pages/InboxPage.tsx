import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  MagnifyingGlassIcon,
  FunnelIcon,
  InboxIcon,
} from '@heroicons/react/24/outline';
import api from '../lib/api';
import { Conversation, Channel } from '../types/api';
import ConversationItem from '../components/ConversationItem';
import ChannelIcon from '../components/ChannelIcon';
import SortDropdown, { SortField, SortOrder } from '../components/SortDropdown';
import { getChannelColor } from '../lib/utils';

interface InboxPageProps {
  conversations: Conversation[];
  setConversations: (conversations: Conversation[] | ((prev: Conversation[]) => Conversation[])) => void;
}

export default function InboxPage({ conversations, setConversations }: InboxPageProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [channels, setChannels] = useState<Channel[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<string>(searchParams.get('channel') || 'all');
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [showUnreadOnly, setShowUnreadOnly] = useState(searchParams.get('unread') === 'true');
  const [sortBy, setSortBy] = useState<SortField>((searchParams.get('sortBy') as SortField) || 'date');
  const [sortOrder, setSortOrder] = useState<SortOrder>((searchParams.get('sortOrder') as SortOrder) || 'desc');
  const [isLoading, setIsLoading] = useState(true);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);

  // Load channels
  useEffect(() => {
    api.channels.list().then(setChannels).catch(console.error);
  }, []);

  // Load conversations
  const loadConversations = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: any = { limit: 50, sortBy, sortOrder };
      if (selectedChannel !== 'all') {
        params.channel = selectedChannel;
      }
      if (searchQuery) {
        params.search = searchQuery;
      }
      if (showUnreadOnly) {
        params.unreadOnly = true;
      }

      const data = await api.conversations.list(params);
      setConversations(data.conversations);
    } catch (error) {
      console.error('Failed to load conversations:', error);
    } finally {
      setIsLoading(false);
    }
  }, [selectedChannel, searchQuery, showUnreadOnly, sortBy, sortOrder, setConversations]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Update URL params
  useEffect(() => {
    const params = new URLSearchParams();
    if (selectedChannel !== 'all') params.set('channel', selectedChannel);
    if (searchQuery) params.set('search', searchQuery);
    if (showUnreadOnly) params.set('unread', 'true');
    if (sortBy !== 'date') params.set('sortBy', sortBy);
    if (sortOrder !== 'desc') params.set('sortOrder', sortOrder);
    setSearchParams(params, { replace: true });
  }, [selectedChannel, searchQuery, showUnreadOnly, sortBy, sortOrder, setSearchParams]);

  const handleSortChange = (field: SortField, order: SortOrder) => {
    setSortBy(field);
    setSortOrder(order);
  };

  const handleSelectConversation = (conversation: Conversation) => {
    setSelectedConversationId(conversation.id);
    navigate(`/thread/${conversation.id}`);
  };

  const channelTabs = [
    { id: 'all', name: 'All Channels', icon: null },
    ...channels.map((c) => ({ id: c.name, name: c.displayName, icon: c.name })),
  ];

  const unreadCount = conversations.filter((c) => c.isUnread).length;

  return (
    <div className="h-full flex">
      {/* Sidebar */}
      <div className="w-96 flex flex-col border-r border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
        {/* Search */}
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="relative">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-gray-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>

          {/* Filters */}
          <div className="flex items-center justify-between mt-3">
            <button
              onClick={() => setShowUnreadOnly(!showUnreadOnly)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-full transition-colors ${
                showUnreadOnly
                  ? 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              <FunnelIcon className="w-4 h-4" />
              Unread
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 text-xs bg-indigo-600 text-white rounded-full">
                  {unreadCount}
                </span>
              )}
            </button>
            <SortDropdown 
              value={{ field: sortBy, order: sortOrder }} 
              onChange={handleSortChange} 
            />
          </div>
        </div>

        {/* Channel Tabs */}
        <div className="flex overflow-x-auto border-b border-gray-200 dark:border-gray-700 px-2 py-1 gap-1">
          {channelTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSelectedChannel(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg whitespace-nowrap transition-colors ${
                selectedChannel === tab.id
                  ? 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700'
              }`}
            >
              {tab.icon && (
                <ChannelIcon
                  channel={tab.icon}
                  className="w-4 h-4"
                  style={{ color: selectedChannel === tab.id ? getChannelColor(tab.icon) : undefined }}
                />
              )}
              {tab.id === 'all' ? 'All' : tab.name}
            </button>
          ))}
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-500 dark:text-gray-400 px-4">
              <InboxIcon className="w-12 h-12 mb-2" />
              <p className="text-center">
                {searchQuery
                  ? 'No conversations match your search'
                  : showUnreadOnly
                  ? 'No unread conversations'
                  : 'No conversations yet'}
              </p>
              <p className="text-sm text-center mt-1">
                Use the "Simulate" button to create test messages
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-gray-700">
              {conversations.map((conversation) => (
                <ConversationItem
                  key={conversation.id}
                  conversation={conversation}
                  isSelected={selectedConversationId === conversation.id}
                  onClick={() => handleSelectConversation(conversation)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Area - Placeholder */}
      <div className="flex-1 flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center text-gray-500 dark:text-gray-400">
          <InboxIcon className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
          <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300">Select a conversation</h3>
          <p className="mt-1">Choose a conversation from the list to view messages</p>
        </div>
      </div>
    </div>
  );
}
