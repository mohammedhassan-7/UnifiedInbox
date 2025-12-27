import { Conversation } from '../types/api';
import {
  formatConversationTime,
  getChannelColor,
  getInitials,
  getAvatarColor,
  truncate,
} from '../lib/utils';
import ChannelIcon from './ChannelIcon';

// Extend the Conversation type if isUnread is not defined
type ConversationWithUnread = Conversation & {
  isUnread?: boolean;
};

interface ConversationItemProps {
  conversation: ConversationWithUnread;
  isSelected: boolean;
  onClick: () => void;
}

export default function ConversationItem({
  conversation,
  isSelected,
  onClick,
}: ConversationItemProps) {
  const contact = conversation.contact;
  const channel = conversation.channel;
  const displayName = contact.name || contact.email || contact.phone || 'Unknown';

  return (
    <button
      onClick={onClick}
      className={`w-full px-4 py-3 flex items-start gap-3 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-left ${
        isSelected ? 'bg-indigo-50 dark:bg-indigo-900/30 border-r-2 border-indigo-600' : ''
      } ${conversation.isUnread ? 'bg-white dark:bg-gray-800' : 'bg-gray-50/50 dark:bg-gray-800/50'}`}
    >
      {/* Avatar */}
      <div className="relative flex-shrink-0">
        <div
          className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-medium ${getAvatarColor(
            conversation.id
          )}`}
        >
          {getInitials(displayName)}
        </div>
        {/* Channel badge */}
        <div
          className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full flex items-center justify-center border-2 border-white dark:border-gray-800"
          style={{ backgroundColor: getChannelColor(channel.name) }}
        >
          <ChannelIcon channel={channel.name} className="w-3 h-3 text-white" />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`font-medium truncate ${
              conversation.isUnread ? 'text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-300'
            }`}
          >
            {displayName}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400 flex-shrink-0">
            {formatConversationTime(conversation.lastMessageAt)}
          </span>
        </div>

        {/* Subject (for emails) */}
        {conversation.subject && (
          <p className="text-sm text-gray-600 dark:text-gray-400 truncate">{conversation.subject}</p>
        )}

        {/* Last message preview */}
        <div className="flex items-center gap-2 mt-0.5">
          <p
            className={`text-sm truncate ${
              conversation.isUnread ? 'text-gray-800 dark:text-gray-200' : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            {truncate(conversation.lastMessageText || '', 60)}
          </p>
        </div>

        {/* Status badges */}
        <div className="flex items-center gap-2 mt-1">
          {/* Channel tag */}
          <span
            className="inline-flex items-center gap-1 px-1.5 py-0.5 text-xs rounded"
            style={{
              backgroundColor: `${getChannelColor(channel.name)}20`,
              color: getChannelColor(channel.name),
            }}
          >
            <ChannelIcon channel={channel.name} className="w-3 h-3" />
            {channel.displayName}
          </span>

          {/* Unread indicator */}
          {conversation.isUnread && (
            <span className="w-2 h-2 bg-indigo-600 dark:bg-indigo-400 rounded-full"></span>
          )}

          {/* Status badge */}
          {conversation.status === 'resolved' && (
            <span className="text-xs text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30 px-1.5 py-0.5 rounded">
              Resolved
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
