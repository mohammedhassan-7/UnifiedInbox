import { useState, useEffect } from 'react';
import { XMarkIcon } from '@heroicons/react/24/outline';
import api from '../lib/api';
import { CredentialsStatus } from '../types/api';
import ChannelIcon from './ChannelIcon';
import { getChannelColor, getChannelDisplayName } from '../lib/utils';

interface SettingsModalProps {
  onClose: () => void;
  onRefresh?: () => void;
}

type Tab = 'general' | 'whatsapp' | 'instagram' | 'messenger' | 'telegram' | 'email';

const channelFields: Record<string, { key: string; label: string; type: string; placeholder: string }[]> = {
  whatsapp: [
    { key: 'phoneNumberId', label: 'Phone Number ID', type: 'text', placeholder: 'Your WhatsApp Phone Number ID' },
    { key: 'accessToken', label: 'Access Token', type: 'password', placeholder: 'Your WhatsApp Access Token' },
    { key: 'verifyToken', label: 'Verify Token', type: 'text', placeholder: 'Custom webhook verify token' },
  ],
  instagram: [
    { key: 'accessToken', label: 'Access Token', type: 'password', placeholder: 'Instagram Page Access Token' },
  ],
  messenger: [
    { key: 'pageAccessToken', label: 'Page Access Token', type: 'password', placeholder: 'Facebook Page Access Token' },
    { key: 'pageId', label: 'Page ID', type: 'text', placeholder: 'Your Facebook Page ID' },
  ],
  telegram: [
    { key: 'botToken', label: 'Bot Token', type: 'password', placeholder: 'Your Telegram Bot Token from @BotFather' },
  ],
  email: [
    { key: 'smtpHost', label: 'SMTP Host', type: 'text', placeholder: 'smtp.gmail.com' },
    { key: 'smtpPort', label: 'SMTP Port', type: 'text', placeholder: '587' },
    { key: 'imapHost', label: 'IMAP Host', type: 'text', placeholder: 'imap.gmail.com' },
    { key: 'imapPort', label: 'IMAP Port', type: 'text', placeholder: '993' },
    { key: 'emailUser', label: 'Email Address', type: 'email', placeholder: 'your-email@example.com' },
    { key: 'emailPass', label: 'Password / App Password', type: 'password', placeholder: 'Your email password' },
  ],
};

export default function SettingsModal({ onClose, onRefresh }: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<Tab>('general');
  const [credentialsStatus, setCredentialsStatus] = useState<CredentialsStatus | null>(null);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [mockMode, setMockMode] = useState(true);

  useEffect(() => {
    loadCredentialsStatus();
    loadSettings();
  }, []);

  async function loadCredentialsStatus() {
    try {
      const status = await api.settings.getCredentials();
      setCredentialsStatus(status);
    } catch (error) {
      console.error('Failed to load credentials status:', error);
    }
  }

  async function loadSettings() {
    try {
      const data = await api.settings.get();
      setMockMode(data.mockMode);
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  }

  const handleInputChange = (key: string, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveCredentials = async (channel: string) => {
    setIsSaving(true);
    setMessage(null);

    try {
      await api.settings.saveCredentials(channel, formData);
      setMessage({ type: 'success', text: 'Credentials saved successfully!' });
      await loadCredentialsStatus();
      setFormData({});
      if (onRefresh) onRefresh();
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Failed to save' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleValidateCredentials = async (channel: string) => {
    setIsValidating(true);
    setMessage(null);

    try {
      const result = await api.settings.validateCredentials(channel, formData);
      if (result.valid) {
        setMessage({ type: 'success', text: 'Credentials are valid!' });
      } else {
        setMessage({ type: 'error', text: 'Credentials are invalid or connection failed' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Validation failed' });
    } finally {
      setIsValidating(false);
    }
  };

  const tabs: { id: Tab; label: string; icon?: string }[] = [
    { id: 'general', label: 'General' },
    { id: 'whatsapp', label: 'WhatsApp' },
    { id: 'instagram', label: 'Instagram' },
    { id: 'messenger', label: 'Messenger' },
    { id: 'telegram', label: 'Telegram' },
    { id: 'email', label: 'Email' },
  ];

  const renderChannelForm = (channel: string) => {
    const fields = channelFields[channel];
    const status = credentialsStatus?.[channel as keyof CredentialsStatus];

    return (
      <div className="space-y-4">
        {/* Status indicator */}
        <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
          <div
            className={`w-3 h-3 rounded-full ${
              status?.configured ? 'bg-green-500' : 'bg-gray-300'
            }`}
          />
          <span className="text-sm text-gray-600">
            {status?.configured
              ? status.fromEnv
                ? 'Configured via environment variables'
                : 'Configured'
              : 'Not configured'}
          </span>
        </div>

        {/* Form fields */}
        {fields.map((field) => (
          <div key={field.key}>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {field.label}
            </label>
            <input
              type={field.type}
              value={formData[field.key] || ''}
              onChange={(e) => handleInputChange(field.key, e.target.value)}
              placeholder={field.placeholder}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        ))}

        {/* Message */}
        {message && (
          <div
            className={`p-3 rounded-lg text-sm ${
              message.type === 'success'
                ? 'bg-green-50 text-green-700'
                : 'bg-red-50 text-red-700'
            }`}
          >
            {message.text}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          <button
            onClick={() => handleValidateCredentials(channel)}
            disabled={isValidating || !Object.keys(formData).length}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg disabled:opacity-50 transition-colors"
          >
            {isValidating ? 'Validating...' : 'Validate'}
          </button>
          <button
            onClick={() => handleSaveCredentials(channel)}
            disabled={isSaving || !Object.keys(formData).length}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg disabled:opacity-50 transition-colors"
          >
            {isSaving ? 'Saving...' : 'Save Credentials'}
          </button>
        </div>

        {/* Documentation link */}
        <div className="pt-4 border-t border-gray-200">
          <p className="text-sm text-gray-500">
            See the README.md for detailed setup instructions for {getChannelDisplayName(channel)}.
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Settings</h2>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        <div className="flex h-[500px]">
          {/* Tabs sidebar */}
          <div className="w-48 border-r border-gray-200 bg-gray-50 p-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setMessage(null);
                  setFormData({});
                }}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-indigo-100 text-indigo-700'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {tab.id !== 'general' && (
                  <ChannelIcon channel={tab.id} className="w-4 h-4" />
                )}
                {tab.label}
                {tab.id !== 'general' && credentialsStatus?.[tab.id as keyof CredentialsStatus]?.configured && (
                  <span className="ml-auto w-2 h-2 bg-green-500 rounded-full" />
                )}
              </button>
            ))}
          </div>

          {/* Content */}
          <div className="flex-1 p-6 overflow-y-auto">
            {activeTab === 'general' ? (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-4">General Settings</h3>
                  
                  {/* Mock Mode Toggle */}
                  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-medium text-gray-900">Mock Mode</p>
                      <p className="text-sm text-gray-500">
                        When enabled, messages are processed locally without calling external APIs.
                      </p>
                    </div>
                    <div className={`px-3 py-1 rounded text-sm font-medium ${
                      mockMode ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'
                    }`}>
                      {mockMode ? 'Enabled' : 'Disabled'}
                    </div>
                  </div>
                  
                  <p className="mt-2 text-sm text-gray-500">
                    Mock mode is controlled by the MOCK_MODE environment variable on the server.
                  </p>
                </div>

                {/* Export Section */}
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Export Data</h4>
                  <a
                    href={api.export.conversations()}
                    download
                    className="inline-flex items-center px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                  >
                    Export Conversations as CSV
                  </a>
                </div>

                {/* Channel Status */}
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Channel Status</h4>
                  <div className="space-y-2">
                    {Object.entries(credentialsStatus || {}).map(([channel, status]) => (
                      <div
                        key={channel}
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                      >
                        <div className="flex items-center gap-2">
                          <ChannelIcon channel={channel} className="w-5 h-5" style={{ color: getChannelColor(channel) }} />
                          <span className="font-medium">{getChannelDisplayName(channel)}</span>
                        </div>
                        <span
                          className={`text-sm ${
                            status.configured ? 'text-green-600' : 'text-gray-400'
                          }`}
                        >
                          {status.configured ? 'Configured' : 'Not configured'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-2 mb-6">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center"
                    style={{ backgroundColor: getChannelColor(activeTab) }}
                  >
                    <ChannelIcon channel={activeTab} className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-medium text-gray-900">
                      {getChannelDisplayName(activeTab)} Configuration
                    </h3>
                    <p className="text-sm text-gray-500">
                      Configure API credentials for {getChannelDisplayName(activeTab)}
                    </p>
                  </div>
                </div>

                {renderChannelForm(activeTab)}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
