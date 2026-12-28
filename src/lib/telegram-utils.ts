export interface NormalizedTelegramTarget {
  chatId: string;
  threadId?: number;
  note?: string;
}

export function normalizeTelegramTarget(rawChatId: string, rawThreadId?: string): NormalizedTelegramTarget {
  let chat = (rawChatId || '').trim();
  let threadRaw = (rawThreadId || '').trim();
  let note: string | undefined;

  // Handle pasted private Telegram links like https://t.me/c/3736021533/1 or https://t.me/c/3736021533/8/42
  const privateLink = /(?:https?:\/\/)?(?:www\.)?t\.me\/c\/(\d+)(?:\/(\d+))?(?:\/(\d+))?/i.exec(chat);
  if (privateLink) {
    chat = `-100${privateLink[1]}`;
    if (!threadRaw && privateLink[3] && privateLink[2]) {
      threadRaw = privateLink[2];
    } else if (!threadRaw && privateLink[2] && privateLink[2] !== '1') {
      threadRaw = privateLink[2];
    }
    note = `Converted t.me/c link to ${chat}`;
  } else {
    // Public link like https://t.me/channelname/123
    const publicLink = /(?:https?:\/\/)?(?:www\.)?t\.me\/([a-zA-Z0-9_]{4,})(?:\/(\d+))?/i.exec(chat);
    if (publicLink && publicLink[1].toLowerCase() !== 'c') {
      chat = `@${publicLink[1]}`;
    }
  }

  // If someone pasted a t.me/c/... link inside Thread ID box
  const threadLink = /(?:https?:\/\/)?(?:www\.)?t\.me\/c\/\d+\/(\d+)(?:\/\d+)?/i.exec(threadRaw);
  if (threadLink) {
    threadRaw = threadLink[1];
  }

  // Telegram General topic has id=1, which MUST be omitted from message_thread_id
  let threadId: number | undefined;
  if (threadRaw && /^\d+$/.test(threadRaw)) {
    const parsed = Number(threadRaw);
    if (parsed > 1) {
      threadId = parsed;
    } else {
      note = 'Ignored thread_id=1 (General topic sends without message_thread_id).';
    }
  }

  return { chatId: chat, threadId, note };
}
