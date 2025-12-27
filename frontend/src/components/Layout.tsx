import { useState, useEffect, ReactNode } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Cog6ToothIcon,
  BoltIcon,
  InboxIcon,
  SignalIcon,
  SignalSlashIcon,
  DocumentDuplicateIcon,
} from '@heroicons/react/24/outline';
import api from '../lib/api';
import { Stats } from '../types/api';
import SettingsModal from './SettingsModal';
import SimulateWebhookModal from './SimulateWebhookModal';

interface LayoutProps {
  children: ReactNode;
  isConnected: boolean;
  newMessageCount: number;
}

export default function Layout({ children, isConnected, newMessageCount: _newMessageCount }: LayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [stats, setStats] = useState<Stats | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showSimulate, setShowSimulate] = useState(false);

  useEffect(() => {
    loadStats();
    const interval = setInterval(loadStats, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  async function loadStats() {
    try {
      const data = await api.stats.get();
      setStats(data);
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  }

  return (
    <div className="h-full flex flex-col bg-gray-50 dark:bg-gray-900">
      {/* Top Bar */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 hover:opacity-80 transition-opacity"
          >
            <InboxIcon className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Unified Inbox</h1>
          </button>
          
          {/* Mode Badge */}
          <span
            className={`px-2 py-0.5 text-xs font-medium rounded ${
              stats?.mockMode
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
            }`}
          >
            {stats?.mockMode ? 'Mock Mode' : 'Live Mode'}
          </span>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-1 ml-4">
            <button
              onClick={() => navigate('/')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                location.pathname === '/' || location.pathname.startsWith('/thread')
                  ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <InboxIcon className="w-4 h-4" />
                Inbox
              </span>
            </button>
            <button
              onClick={() => navigate('/templates')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                location.pathname === '/templates'
                  ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <DocumentDuplicateIcon className="w-4 h-4" />
                Templates
              </span>
            </button>
            <button
              onClick={() => navigate('/settings')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                location.pathname === '/settings'
                  ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Cog6ToothIcon className="w-4 h-4" />
                Settings
              </span>
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-4">
          {/* Stats */}
          {stats && (
            <div className="hidden sm:flex items-center gap-4 text-sm text-gray-600 dark:text-gray-300">
              <span className="flex items-center gap-1">
                <span className="font-medium">{stats.total}</span> total
              </span>
              {stats.unread > 0 && (
                <span className="flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                  <span className="w-2 h-2 bg-indigo-600 dark:bg-indigo-400 rounded-full unread-pulse"></span>
                  <span className="font-medium">{stats.unread}</span> unread
                </span>
              )}
            </div>
          )}

          {/* Connection Status */}
          <div
            className={`flex items-center gap-1 text-sm ${
              isConnected ? 'text-green-600 dark:text-green-400' : 'text-gray-400 dark:text-gray-500'
            }`}
            title={isConnected ? 'Connected to realtime updates' : 'Disconnected'}
          >
            {isConnected ? (
              <SignalIcon className="w-4 h-4" />
            ) : (
              <SignalSlashIcon className="w-4 h-4" />
            )}
            <span className="hidden sm:inline">
              {isConnected ? 'Live' : 'Offline'}
            </span>
          </div>

          {/* Simulate Webhook Button */}
          <button
            onClick={() => setShowSimulate(true)}
            className="flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/30 hover:bg-amber-100 dark:hover:bg-amber-900/50 rounded-lg transition-colors"
          >
            <BoltIcon className="w-4 h-4" />
            <span className="hidden sm:inline">Simulate</span>
          </button>

          {/* Settings Button */}
          <button
            onClick={() => setShowSettings(true)}
            className="p-2 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
          >
            <Cog6ToothIcon className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden">
        {children}
      </main>

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          onClose={() => setShowSettings(false)}
          onRefresh={loadStats}
        />
      )}

      {/* Simulate Webhook Modal */}
      {showSimulate && (
        <SimulateWebhookModal onClose={() => setShowSimulate(false)} />
      )}
    </div>
  );
}
