import { ProblemAnalysis } from './analyzer.js';
import { HelpdeskTicket, searchKbArticles } from './helpdesk.js';
import { MessageDraft, PluginId } from './mcp/types.js';
import { AssistantMode, getState } from './store.js';

export interface OrchestratorCallbacks {
  onDelta: (chunk: string) => void;
  onToolEvent: (evt: { name: string; status: string; summary: string }) => void;
  onTicket: (ticket: HelpdeskTicket) => void;
  onDraft: (draft: Omit<MessageDraft, 'confirmToken'>) => void;
  onAnalysis: (analysis: ProblemAnalysis) => void;
  createTicket: (args: {
    title: string;
    description: string;
    category?: 'HR' | 'IT';
    priority?: 'low' | 'medium' | 'high' | 'urgent';
    requester?: string;
  }) => HelpdeskTicket;
  createDraft: (args: {
    pluginId: PluginId;
    recipientName: string;
    recipientTarget?: string;
    subject?: string;
    body: string;
  }) => Omit<MessageDraft, 'confirmToken'>;
  signal: AbortSignal;
}

export function detectComposeIntent(prompt: string): {
  pluginId: PluginId;
  recipientName: string;
  recipientTarget?: string;
  subject?: string;
  body: string;
} | null {
  const lower = prompt.toLowerCase();

  let pluginId: PluginId | null = null;
  if (/\b(gmail|email|mail)\b/.test(lower)) pluginId = 'gmail';
  else if (/\b(whatsapp|wa|whats app)\b/.test(lower)) pluginId = 'whatsapp';
  else if (/\b(instagram|insta|ig dm|dm on ig)\b/.test(lower)) pluginId = 'instagram';
  else if (/\bdm\b/.test(lower)) pluginId = 'instagram';

  const hasVerb = /\b(send|compose|draft|write|message|text|tell|ping|email|mail|dm|reach out|notify)\b/.test(lower);
  if (!pluginId || !hasVerb) return null;

  const emailMatch = prompt.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const handleMatch = prompt.match(/@([a-zA-Z0-9._]+)/);
  const phoneMatch = prompt.match(/\+?\d[\d\s-]{7,}\d/);

  let recipientName = '';
  const namePatterns = [
    /(?:to|email|mail|message|text|ping|dm|notify)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/,
    /(?:to|email|mail|message|text|ping|dm|notify)\s+([a-z]+(?:\s+[a-z]+)?)\s+(?:on|via|about|saying|that|with|asking|congratulating|reminding|for)/i,
    /(?:to|email|mail|message|text|ping|dm|notify)\s+([a-z]+)\b/i,
  ];
  const stopWords = new Set([
    'a', 'an', 'the', 'my', 'me', 'him', 'her', 'them', 'someone', 'anyone',
    'whatsapp', 'gmail', 'instagram', 'insta', 'email', 'mail', 'message', 'dm', 'note', 'draft',
  ]);

  for (const rx of namePatterns) {
    const m = prompt.match(rx);
    if (m && m[1]) {
      const candidate = m[1].trim();
      const firstWord = candidate.toLowerCase().split(/\s+/)[0];
      if (!stopWords.has(firstWord)) {
        recipientName = candidate
          .split(/\s+/)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ');
        break;
      }
    }
  }
  if (!recipientName && emailMatch) {
    recipientName = emailMatch[0]
      .split('@')[0]
      .replace(/[._]/g, ' ')
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }
  if (!recipientName && handleMatch) {
    recipientName = handleMatch[1];
  }

  let subject: string | undefined;
  const aboutMatch = prompt.match(
    /\b(?:about|regarding|re:|subject[:\s]+)\s*["“]?(.+?)["”]?(?=\s+\b(?:saying|that|with\s+message|asking|telling|body[:\s]+)\b|[,.;]|$)/i
  );
  if (pluginId === 'gmail') {
    subject = aboutMatch ? aboutMatch[1].trim().replace(/^\w/, (c) => c.toUpperCase()) : '';
  }

  const sayingMatch = prompt.match(/\b(?:saying|that|message[:\s]+|text[:\s]+|body[:\s]+)\s*["“]?(.+?)["”]?$/i);
  const congratMatch = prompt.match(/\bcongratulat(?:e|ing)\s+(?:him|her|them|on)?\s*(.+)$/i);
  const remindMatch = prompt.match(/\bremind(?:ing)?\s+(?:him|her|them)?\s*(?:about|of|to)?\s*(.+)$/i);

  let body = '';
  const salutationName = recipientName ? recipientName.split(' ')[0] : 'there';

  if (sayingMatch && sayingMatch[1].trim().length > 1) {
    const core = sayingMatch[1].trim().replace(/^["']|["']$/g, '');
    body =
      pluginId === 'gmail'
        ? `Hi ${salutationName},\n\n${core.charAt(0).toUpperCase() + core.slice(1)}${/[.!?]$/.test(core) ? '' : '.'}`
        : `Hey ${salutationName}! ${core.charAt(0).toUpperCase() + core.slice(1)}${/[.!?]$/.test(core) ? '' : '.'}`;
  } else if (congratMatch) {
    const topic = congratMatch[1].trim().replace(/^on\s+/i, '');
    body = `Hey ${salutationName}! Huge congratulations on ${topic} — well deserved!`;
  } else if (remindMatch) {
    const topic = remindMatch[1].trim();
    body =
      pluginId === 'gmail'
        ? `Hi ${salutationName},\n\nQuick reminder regarding ${topic}.`
        : `Hey ${salutationName}, quick reminder about ${topic}.`;
  } else if (aboutMatch) {
    const topic = aboutMatch[1].trim();
    body =
      pluginId === 'gmail'
        ? `Hi ${salutationName},\n\nReaching out regarding ${topic}.`
        : `Hey ${salutationName}, reaching out about ${topic}.`;
  }

  // Never invent fake recipients or fake messages if user didn't give enough detail
  if (!recipientName && !emailMatch && !handleMatch && !phoneMatch) {
    return null;
  }

  return {
    pluginId,
    recipientName: recipientName || emailMatch?.[0] || phoneMatch?.[0] || handleMatch?.[0] || '',
    recipientTarget: emailMatch?.[0] || handleMatch?.[0] || phoneMatch?.[0],
    subject,
    body: body || `Hi ${salutationName},`,
  };
}

function wantsTicketCreation(prompt: string): boolean {
  const lower = prompt.toLowerCase();
  return (
    /\b(create|raise|open|log|file|submit|make)\b.{0,30}\b(ticket|request|issue|incident)\b/.test(lower) ||
    /\b(ticket|support request)\b.{0,20}\b(for|about)\b/.test(lower)
  );
}

export interface DirectActionResult {
  handled: boolean;
  text: string;
  error?: boolean;
  errorCode?: string;
}

/**
 * Handles deterministic real actions (tickets, real KB lookup, MCP draft creation)
 * without needing a Gemini key. Returns handled=false for open-ended AI prompts.
 */
export async function runDirectActionRouter(
  prompt: string,
  mode: AssistantMode,
  callbacks: OrchestratorCallbacks
): Promise<DirectActionResult> {
  // 1. Real MCP draft composition
  const composeIntent = detectComposeIntent(prompt);
  if (composeIntent) {
    callbacks.onToolEvent({
      name: `${composeIntent.pluginId}_compose_draft`,
      status: 'running',
      summary: `Preparing real ${composeIntent.pluginId} draft for ${composeIntent.recipientName}…`,
    });
    const draft = callbacks.createDraft(composeIntent);
    callbacks.onDraft(draft);
    callbacks.onToolEvent({
      name: `${composeIntent.pluginId}_compose_draft`,
      status: 'awaiting_confirmation',
      summary: `Draft ${draft.id} created — awaiting confirmation.`,
    });

    const missingTargetNote = draft.recipientTarget
      ? ''
      : `\n\n> Enter the recipient's ${composeIntent.pluginId === 'gmail' ? 'email address' : composeIntent.pluginId === 'whatsapp' ? 'phone number with country code' : 'Instagram @handle or IGSID'} by clicking **Edit** on the draft card below.`;

    const modeNote =
      draft.deliveryMode === 'live'
        ? `Live ${composeIntent.pluginId.toUpperCase()} API is connected — clicking **Confirm & Send** will send this message immediately.`
        : `No live ${composeIntent.pluginId.toUpperCase()} API credentials are configured yet — after reviewing, you can click **Open in ${composeIntent.pluginId === 'gmail' ? 'Gmail' : composeIntent.pluginId === 'whatsapp' ? 'WhatsApp' : 'Instagram'}** to send it from your real app, or add credentials in **MCP Hub → Configure**.`;

    const text = `Draft **${draft.id}** is ready for **${draft.recipientName}**${draft.recipientTarget ? ` (\`${draft.recipientTarget}\`)` : ''}.\n\n${modeNote}${missingTargetNote}`;
    callbacks.onDelta(text);
    return { handled: true, text };
  }

  // 2. Real Helpdesk ticket creation + KB lookup
  const kbMatches = searchKbArticles(getState().kb, prompt);
  const shouldTicket = wantsTicketCreation(prompt);

  if (shouldTicket) {
    callbacks.onToolEvent({
      name: 'create_support_ticket',
      status: 'running',
      summary: 'Creating real ticket & broadcasting via WebSocket…',
    });
    const cleanTitle = prompt
      .replace(
        /^(please\s+)?(create|raise|open|log|file|submit|make)\s+(a|an|me\s+a)?\s*(urgent|high priority|low priority|it|hr|support)?\s*(ticket|request|issue)\s*(for|about|saying|:|-|—)?\s*/i,
        ''
      )
      .trim();
    const ticket = callbacks.createTicket({
      title: (cleanTitle || prompt).slice(0, 120),
      description: prompt,
    });
    callbacks.onTicket(ticket);
    callbacks.onToolEvent({
      name: 'create_support_ticket',
      status: 'ok',
      summary: `Ticket ${ticket.id} saved & broadcasted (${ticket.category} · ${ticket.priority}).`,
    });

    const parts = [
      `Support ticket **${ticket.id}** has been created and broadcasted live to the Helpdesk Dashboard.`,
      `- **Category / Topic**: ${ticket.category} · ${ticket.topic}\n- **Priority**: \`${ticket.priority.toUpperCase()}\`\n- **Assigned To**: ${ticket.assignee}\n- **SLA Target**: ${ticket.slaTarget}`,
    ];
    if (kbMatches.length > 0) {
      parts.push(`### Related Policy: ${kbMatches[0].title}\n\n${kbMatches[0].summary}`);
    }
    const text = parts.join('\n\n');
    callbacks.onDelta(text);
    return { handled: true, text };
  }

  // 3. Exact HR/IT Knowledge Base retrieval
  if (kbMatches.length > 0 && (mode === 'helpdesk' || /\b(leave|salary|payroll|payslip|wifi|wi-fi|password|vpn|mfa|benefits|hardware)\b/i.test(prompt))) {
    callbacks.onToolEvent({
      name: 'lookup_helpdesk_policy',
      status: 'ok',
      summary: `Matched KB article: ${kbMatches[0].title}`,
    });
    const top = kbMatches[0];
    const text = `### ${top.title}\n\n${top.summary}\n\n${top.steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n')}\n\n*SLA:* ${top.slaNote}`;
    callbacks.onDelta(text);
    return { handled: true, text };
  }

  // 4. Open-ended AI / Problem Analysis requires a real GEMINI_API_KEY
  return {
    handled: false,
    text: '',
    error: true,
    errorCode: 'GEMINI_KEY_REQUIRED',
  };
}
