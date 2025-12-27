import { formatDistanceToNow, format, isToday, isYesterday, isThisWeek } from 'date-fns';

/**
 * Format a timestamp for display in conversation list
 */
export function formatConversationTime(date: string | Date): string {
  const d = new Date(date);

  if (isToday(d)) {
    return format(d, 'h:mm a');
  }

  if (isYesterday(d)) {
    return 'Yesterday';
  }

  if (isThisWeek(d)) {
    return format(d, 'EEEE'); // Day name
  }

  return format(d, 'MMM d');
}

/**
 * Format a timestamp for message display
 */
export function formatMessageTime(date: string | Date): string {
  const d = new Date(date);
  return format(d, 'h:mm a');
}

/**
 * Format a date for message separator
 */
export function formatMessageDate(date: string | Date): string {
  const d = new Date(date);

  if (isToday(d)) {
    return 'Today';
  }

  if (isYesterday(d)) {
    return 'Yesterday';
  }

  return format(d, 'MMMM d, yyyy');
}

/**
 * Format relative time
 */
export function formatRelativeTime(date: string | Date): string {
  return formatDistanceToNow(new Date(date), { addSuffix: true });
}

/**
 * Get channel color
 */
export function getChannelColor(channelName: string): string {
  const colors: Record<string, string> = {
    whatsapp: '#25D366',
    instagram: '#E4405F',
    messenger: '#0084FF',
    telegram: '#0088CC',
    email: '#EA4335',
  };

  return colors[channelName.toLowerCase()] || '#6B7280';
}

/**
 * Get channel display name
 */
export function getChannelDisplayName(channelName: string): string {
  const names: Record<string, string> = {
    whatsapp: 'WhatsApp',
    instagram: 'Instagram',
    messenger: 'Messenger',
    telegram: 'Telegram',
    email: 'Email',
  };

  return names[channelName.toLowerCase()] || channelName;
}

/**
 * Get initials from a name
 */
export function getInitials(name: string | null | undefined): string {
  if (!name) return '?';

  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }

  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

/**
 * Truncate text with ellipsis
 */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength - 3) + '...';
}

/**
 * Check if two dates are on the same day
 */
export function isSameDay(date1: string | Date, date2: string | Date): boolean {
  const d1 = new Date(date1);
  const d2 = new Date(date2);

  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

/**
 * Generate a random color for avatars
 */
export function getAvatarColor(id: string): string {
  const colors = [
    'bg-red-500',
    'bg-orange-500',
    'bg-amber-500',
    'bg-yellow-500',
    'bg-lime-500',
    'bg-green-500',
    'bg-emerald-500',
    'bg-teal-500',
    'bg-cyan-500',
    'bg-sky-500',
    'bg-blue-500',
    'bg-indigo-500',
    'bg-violet-500',
    'bg-purple-500',
    'bg-fuchsia-500',
    'bg-pink-500',
    'bg-rose-500',
  ];

  // Simple hash function
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  }

  return colors[Math.abs(hash) % colors.length];
}

/**
 * Copy text to clipboard
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
