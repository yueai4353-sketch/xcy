export interface RedPacketData {
  amount: string;
  memo: string;
  accepted?: boolean;
}

export interface MindCardData {
  attire: string;
  action: string;
  thought: string;
  darkSide: string;
}

export interface ParsedBubbleSegment {
  type: 'bubble' | 'text' | 'red_packet' | 'narration';
  text: string;
  redPacket?: RedPacketData;
}

export function parseRedPacket(text: string): RedPacketData | null {
  const match = /^\[红包[:：]([^:：\]]*?)[:：]([^:：\]]*?)(?:[:：]([^\]]*?))?\]$/.exec(text.trim());
  if (match) {
    const status = match[3]?.trim();
    return {
      amount: match[1]?.trim() || '0.00',
      memo: match[2]?.trim() || '恭喜发财，大吉大利',
      accepted: status === '已被接受' || status === '已领取',
    };
  }
  return null;
}

export function parseBubbleSegments(raw: string): ParsedBubbleSegment[] {
  if (!raw) return [];
  const text = raw.trim();
  if (!text) return [];

  // Check if text has [红包:金额:留言] or [红包:金额:留言:已被接受]
  const rpRegex = /\[红包[:：]([^:：\]]*?)[:：]([^:：\]]*?)(?:[:：]([^\]]*?))?\]/g;
  if (rpRegex.test(text)) {
    rpRegex.lastIndex = 0;
    const segments: ParsedBubbleSegment[] = [];
    let lastIdx = 0;
    let match: RegExpExecArray | null;
    while ((match = rpRegex.exec(text)) !== null) {
      if (match.index > lastIdx) {
        const preceding = text.slice(lastIdx, match.index).trim();
        if (preceding) {
          segments.push(...parseBubbleSegments(preceding));
        }
      }
      const status = match[3]?.trim();
      segments.push({
        type: 'red_packet',
        text: match[0],
        redPacket: {
          amount: match[1]?.trim() || '0.00',
          memo: match[2]?.trim() || '恭喜发财，大吉大利',
          accepted: status === '已被接受' || status === '已领取',
        },
      });
      lastIdx = rpRegex.lastIndex;
    }
    if (lastIdx < text.length) {
      const remaining = text.slice(lastIdx).trim();
      if (remaining) {
        segments.push(...parseBubbleSegments(remaining));
      }
    }
    return segments;
  }

  // If text has no quotation marks or bracket quotes at all, render whole text as a single bubble
  const hasQuotes = /(?:“[^”]+”|"[^"]+"|「[^」]+」)/.test(text);
  if (!hasQuotes) {
    return [{type: 'bubble', text}];
  }

  const segments: ParsedBubbleSegment[] = [];
  // Match “...” or "..." as bubble, 「...」 as narration
  const regex = /(?:“([^”]+)”|"([^"]+)"|「([^」]+)」)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const nonBubble = text.slice(lastIndex, match.index).trim();
      if (nonBubble) {
        segments.push({type: 'text', text: nonBubble});
      }
    }
    // match[1] = Chinese “”, match[2] = English "", match[3] = 「」
    if (match[3] != null) {
      const narrationContent = match[3].trim();
      if (narrationContent) {
        segments.push({type: 'narration', text: narrationContent});
      }
    } else {
      const bubbleContent = (match[1] ?? match[2] ?? '').trim();
      if (bubbleContent) {
        segments.push({type: 'bubble', text: bubbleContent});
      }
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    const trailing = text.slice(lastIndex).trim();
    if (trailing) {
      segments.push({type: 'text', text: trailing});
    }
  }

  return segments.length > 0 ? segments : [{type: 'bubble', text}];
}

export function removeBubbleFromMessage(raw: string, targetText: string): string {
  if (!raw) return '';
  // Try to remove “targetText” or "targetText" or 「targetText」
  const escaped = escapeRegExp(targetText);
  const regex = new RegExp(`(?:“${escaped}”|"${escaped}"|「${escaped}」)`, 'g');
  const replaced = raw.replace(regex, '').trim();
  if (replaced.length === 0 || replaced === raw) {
    // If not matched or was whole text, return empty
    return '';
  }
  return replaced;
}

function escapeRegExp(string: string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Parse [心声] block from AI response text.
 * Format: [心声:attire|action|thought|darkSide]
 * Returns the MindCardData and the text with the mind card block removed.
 */
/**
 * Parse [地点变更:xxx] from AI response text.
 * Returns the new location and text with the tag removed.
 */
export function parseLocationChange(raw: string): {
  newLocation: string | null;
  cleanText: string;
} {
  if (!raw) return {newLocation: null, cleanText: raw};
  const regex = /\[地点变更[:：]([^\]]+?)\]/g;
  let lastMatch: string | null = null;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(raw)) !== null) {
    lastMatch = m[1]?.trim() || null;
  }
  const cleanText = raw.replace(/\[地点变更[:：][^\]]+?\]/g, '').trim();
  return {newLocation: lastMatch, cleanText};
}

export function parseMindCard(raw: string): {
  mindCard: MindCardData | null;
  cleanText: string;
} {
  if (!raw) return {mindCard: null, cleanText: raw};
  const regex = /\[心声[:：]([^|]*?)\|([^|]*?)\|([^|]*?)\|([^\]]*?)\]/;
  const match = regex.exec(raw);
  if (!match) return {mindCard: null, cleanText: raw};
  const mindCard: MindCardData = {
    attire: match[1]?.trim() || '',
    action: match[2]?.trim() || '',
    thought: match[3]?.trim() || '',
    darkSide: match[4]?.trim() || '',
  };
  const cleanText = raw.replace(regex, '').trim();
  return {mindCard, cleanText};
}
