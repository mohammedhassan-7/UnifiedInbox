import { Message } from '../types/api';
import { formatMessageTime } from '../lib/utils';
import clsx from 'clsx';
import {
  CheckIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  ClockIcon,
  PaperClipIcon,
} from '@heroicons/react/24/outline';

interface MessageBubbleProps {
  message: Message;
}

export default function MessageBubble({ message }: MessageBubbleProps) {
  const isOutbound = message.direction === 'outbound';

  return (
    <div
      className={clsx(
        'message-bubble flex',
        isOutbound ? 'justify-end' : 'justify-start'
      )}
    >
      <div
        className={clsx(
          'max-w-[70%] rounded-2xl px-4 py-2 shadow-sm',
          isOutbound
            ? 'bg-indigo-600 text-white rounded-br-md'
            : 'bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-bl-md'
        )}
      >
        {/* Content type indicator */}
        {message.contentType !== 'text' && (
          <div
            className={clsx(
              'flex items-center gap-1 text-sm mb-1',
              isOutbound ? 'text-indigo-200' : 'text-gray-500 dark:text-gray-400'
            )}
          >
            <PaperClipIcon className="w-4 h-4" />
            <span className="capitalize">{message.contentType}</span>
          </div>
        )}

        {/* Message content */}
        <p className="whitespace-pre-wrap break-words">{message.content}</p>

        {/* Attachments */}
        {message.attachments && message.attachments.length > 0 && (
          <div className="mt-2 space-y-1">
            {message.attachments.map((att) => (
              <div
                key={att.id}
                className={clsx(
                  'flex items-center gap-2 text-sm',
                  isOutbound ? 'text-indigo-200' : 'text-gray-500 dark:text-gray-400'
                )}
              >
                <PaperClipIcon className="w-4 h-4" />
                <span className="truncate">{att.filename}</span>
              </div>
            ))}
          </div>
        )}

        {/* Footer: time and status */}
        <div
          className={clsx(
            'flex items-center justify-end gap-1 mt-1 text-xs',
            isOutbound ? 'text-indigo-200' : 'text-gray-400 dark:text-gray-500'
          )}
        >
          <span>{formatMessageTime(message.createdAt)}</span>
          
          {/* Status indicator for outbound messages */}
          {isOutbound && (
            <span className="ml-1">
              {message.status === 'pending' && (
                <ClockIcon className="w-3.5 h-3.5" />
              )}
              {message.status === 'sent' && (
                <CheckIcon className="w-3.5 h-3.5" />
              )}
              {message.status === 'delivered' && (
                <div className="flex -space-x-1">
                  <CheckIcon className="w-3.5 h-3.5" />
                  <CheckIcon className="w-3.5 h-3.5" />
                </div>
              )}
              {message.status === 'read' && (
                <CheckCircleIcon className="w-3.5 h-3.5 text-green-400" />
              )}
              {message.status === 'failed' && (
                <ExclamationCircleIcon className="w-3.5 h-3.5 text-red-400" />
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
