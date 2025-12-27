import { useState } from 'react';
import { XMarkIcon, BoltIcon, PlayIcon } from '@heroicons/react/24/outline';
import api from '../lib/api';
import ChannelIcon from './ChannelIcon';
import { getChannelDisplayName, getChannelColor } from '../lib/utils';

interface SimulateWebhookModalProps {
  onClose: () => void;
}

const sampleWebhooks = {
  whatsapp: {
    object: 'whatsapp_business_account',
    entry: [
      {
        id: 'WHATSAPP_BUSINESS_ACCOUNT_ID',
        changes: [
          {
            value: {
              messages: [
                {
                  from: '201234567890',
                  id: 'SAMPLE_MSG_ID',
                  timestamp: String(Math.floor(Date.now() / 1000)),
                  text: { body: 'Hello from WhatsApp! 👋 This is a test message.' },
                },
              ],
              contacts: [
                { wa_id: '201234567890', profile: { name: 'WhatsApp Test Student' } },
              ],
            },
            field: 'messages',
          },
        ],
      },
    ],
  },
  instagram: {
    object: 'instagram',
    entry: [
      {
        id: 'INSTAGRAM_USER_ID',
        changes: [
          {
            field: 'messages',
            value: {
              messaging: [
                {
                  sender: { id: 'IG_SENDER_12345' },
                  timestamp: Date.now(),
                  message: { text: 'Hey! This is a message from Instagram DM 📸', mid: 'IG_MSG_ID' },
                },
              ],
            },
          },
        ],
      },
    ],
  },
  messenger: {
    object: 'page',
    entry: [
      {
        id: 'PAGE_ID',
        time: Date.now(),
        messaging: [
          {
            sender: { id: 'MESSENGER_PSID_123' },
            recipient: { id: 'PAGE_ID' },
            timestamp: Date.now(),
            message: {
              mid: 'FB_MSG_ID',
              text: 'Hi from Facebook Messenger! 💬',
            },
          },
        ],
      },
    ],
  },
  telegram: {
    update_id: 123456789,
    message: {
      message_id: 1,
      from: {
        id: 987654321,
        first_name: 'Telegram',
        last_name: 'Student',
        username: 'telegram_student',
      },
      chat: { id: 987654321, type: 'private' },
      date: Math.floor(Date.now() / 1000),
      text: 'Hello from Telegram! 🤖 How can I help you today?',
    },
  },
  email: {
    from: 'Email Student <email.student@university.edu>',
    to: ['teacher@school.edu'],
    subject: 'Question about Assignment',
    text: 'Dear Teacher,\n\nI have a question about the upcoming assignment. Could you please clarify the requirements for section 3?\n\nThank you!\nStudent',
    date: new Date().toISOString(),
    messageId: `email_${Date.now()}@example.com`,
  },
};

export default function SimulateWebhookModal({ onClose }: SimulateWebhookModalProps) {
  const [selectedChannel, setSelectedChannel] = useState<string>('whatsapp');
  const [customPayload, setCustomPayload] = useState('');
  const [useCustom, setUseCustom] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [result, setResult] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSimulatingAll, setIsSimulatingAll] = useState(false);

  const channels = ['whatsapp', 'instagram', 'messenger', 'telegram', 'email'];

  const handleSendWebhook = async () => {
    setIsSending(true);
    setResult(null);

    try {
      let payload;
      if (useCustom) {
        payload = JSON.parse(customPayload);
      } else {
        payload = sampleWebhooks[selectedChannel as keyof typeof sampleWebhooks];
      }

      const response = await api.mock.testWebhook(selectedChannel, payload);

      if (response.success) {
        setResult({ type: 'success', text: `Webhook processed successfully! Check your inbox.` });
      } else {
        setResult({ type: 'error', text: response.result?.error || 'Failed to process webhook' });
      }
    } catch (error) {
      setResult({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to send webhook',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleSimulateMockMessage = async () => {
    setIsSending(true);
    setResult(null);

    try {
      await api.mock.send({
        channel: selectedChannel,
        senderName: `${getChannelDisplayName(selectedChannel)} Test User`,
        text: `Test message from ${getChannelDisplayName(selectedChannel)} - ${new Date().toLocaleTimeString()}`,
        senderPhone: selectedChannel === 'whatsapp' ? '+1234567890' : undefined,
        senderEmail: selectedChannel === 'email' ? 'test@example.com' : undefined,
      });

      setResult({ type: 'success', text: 'Mock message sent! Check your inbox.' });
    } catch (error) {
      setResult({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to send mock message',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleSimulateAll = async () => {
    setIsSimulatingAll(true);
    setResult(null);

    try {
      const response = await api.mock.simulateAll();
      const successCount = response.results.filter((r: any) => r.success).length;
      setResult({
        type: 'success',
        text: `Simulated ${successCount}/${response.results.length} messages across all channels!`,
      });
    } catch (error) {
      setResult({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to simulate',
      });
    } finally {
      setIsSimulatingAll(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <BoltIcon className="w-6 h-6 text-amber-500" />
            <h2 className="text-xl font-semibold text-gray-900">Simulate Webhook</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
          {/* Quick Actions */}
          <div className="mb-6 p-4 bg-amber-50 rounded-lg">
            <h3 className="font-medium text-amber-800 mb-2">Quick Actions</h3>
            <div className="flex gap-2">
              <button
                onClick={handleSimulateAll}
                disabled={isSimulatingAll}
                className="flex items-center gap-2 px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 transition-colors"
              >
                <PlayIcon className="w-4 h-4" />
                {isSimulatingAll ? 'Simulating...' : 'Simulate All Channels'}
              </button>
            </div>
            <p className="text-sm text-amber-600 mt-2">
              This will create sample messages from all channels at once.
            </p>
          </div>

          {/* Channel Selection */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select Channel
            </label>
            <div className="grid grid-cols-5 gap-2">
              {channels.map((channel) => (
                <button
                  key={channel}
                  onClick={() => setSelectedChannel(channel)}
                  className={`flex flex-col items-center gap-1 p-3 rounded-lg border-2 transition-all ${
                    selectedChannel === channel
                      ? 'border-indigo-500 bg-indigo-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: getChannelColor(channel) }}
                  >
                    <ChannelIcon channel={channel} className="w-4 h-4 text-white" />
                  </div>
                  <span className="text-xs font-medium text-gray-700">
                    {getChannelDisplayName(channel)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Payload Type Toggle */}
          <div className="mb-4">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={useCustom}
                onChange={(e) => setUseCustom(e.target.checked)}
                className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-sm font-medium text-gray-700">Use custom payload</span>
            </label>
          </div>

          {/* Payload Display/Editor */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {useCustom ? 'Custom Payload (JSON)' : 'Sample Payload'}
            </label>
            <textarea
              value={
                useCustom
                  ? customPayload
                  : JSON.stringify(sampleWebhooks[selectedChannel as keyof typeof sampleWebhooks], null, 2)
              }
              onChange={(e) => useCustom && setCustomPayload(e.target.value)}
              readOnly={!useCustom}
              rows={10}
              className={`w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm ${
                useCustom ? '' : 'bg-gray-50'
              } focus:outline-none focus:ring-2 focus:ring-indigo-500`}
            />
          </div>

          {/* Result Message */}
          {result && (
            <div
              className={`mb-4 p-3 rounded-lg text-sm ${
                result.type === 'success'
                  ? 'bg-green-50 text-green-700'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {result.text}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2">
            <button
              onClick={handleSimulateMockMessage}
              disabled={isSending}
              className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg disabled:opacity-50 transition-colors"
            >
              Send Quick Mock Message
            </button>
            <button
              onClick={handleSendWebhook}
              disabled={isSending}
              className="flex-1 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg disabled:opacity-50 transition-colors"
            >
              {isSending ? 'Sending...' : 'Send Webhook Payload'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
