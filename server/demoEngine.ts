import { buildLocalProblemAnalysis, ProblemAnalysis } from './analyzer.js';
import { HelpdeskTicket, searchKb } from './helpdesk.js';
import { MessageDraft, PluginId } from './mcp/types.js';
import { AssistantMode, StoredMessage } from './store.js';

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

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

async function streamText(text: string, onDelta: (c: string) => void, signal: AbortSignal) {
  // Stream word-by-word smoothly like a real token stream
  const tokens = text.match(/\S+\s*|\n+/g) || [text];
  for (let i = 0; i < tokens.length; i++) {
    if (signal.aborted) return;
    onDelta(tokens[i]);
    const pause = tokens[i].includes('\n') ? 22 : i % 3 === 0 ? 18 : 10;
    await sleep(pause);
  }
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

  // Extract explicit email / handle / phone if present
  const emailMatch = prompt.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const handleMatch = prompt.match(/@([a-zA-Z0-9._]+)/);
  const phoneMatch = prompt.match(/\+?\d[\d\s-]{8,}\d/);

  // Extract recipient name
  let recipientName = '';
  const namePatterns = [
    /(?:to|email|mail|message|text|ping|dm|notify)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/,
    /(?:to|email|mail|message|text|ping|dm|notify)\s+([a-z]+(?:\s+[a-z]+)?)\s+(?:on|via|about|saying|that|with|asking|congratulating|reminding|for)/i,
    /(?:to|email|mail|message|text|ping|dm|notify)\s+([a-z]+)\b/i,
  ];
  const stopWords = new Set(['a', 'an', 'the', 'my', 'me', 'him', 'her', 'them', 'whatsapp', 'gmail', 'instagram', 'insta', 'email', 'mail', 'message', 'dm', 'note', 'draft']);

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
    recipientName = emailMatch[0].split('@')[0].replace(/[._]/g, ' ');
    recipientName = recipientName
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }
  if (!recipientName && handleMatch) {
    recipientName = handleMatch[1];
  }
  if (!recipientName) recipientName = 'Priya Sharma';

  // Extract subject & message intent
  let subject: string | undefined;
  const aboutMatch = prompt.match(/\b(?:about|regarding|re:|subject[:\s]+)\s*["“]?(.+?)["”]?(?=\s+\b(?:saying|that|with\s+message|asking|telling|body[:\s]+)\b|[,.;]|$)/i);
  if (pluginId === 'gmail') {
    subject = aboutMatch ? aboutMatch[1].trim().replace(/^\w/, (c) => c.toUpperCase()) : 'Quick Update';
  }

  let body = '';
  const sayingMatch = prompt.match(/\b(?:saying|that|message[:\s]+|text[:\s]+|body[:\s]+)\s*["“]?(.+?)["”]?$/i);
  const congratMatch = prompt.match(/\bcongratulat(?:e|ing)\s+(?:him|her|them|on)?\s*(.+)$/i);
  const remindMatch = prompt.match(/\bremind(?:ing)?\s+(?:him|her|them)?\s*(?:about|of|to)?\s*(.+)$/i);

  if (sayingMatch && sayingMatch[1].trim().length > 2) {
    const core = sayingMatch[1].trim().replace(/^["']|["']$/g, '');
    if (pluginId === 'gmail') {
      body = `Hi ${recipientName.split(' ')[0]},\n\n${core.charAt(0).toUpperCase() + core.slice(1)}${core.endsWith('.') || core.endsWith('!') || core.endsWith('?') ? '' : '.'}\n\nBest regards,\nSent via QELVARA`;
    } else {
      body = `Hey ${recipientName.split(' ')[0]}! ${core.charAt(0).toUpperCase() + core.slice(1)}${core.endsWith('.') || core.endsWith('!') || core.endsWith('?') ? '' : '.'}`;
    }
  } else if (congratMatch) {
    const topic = congratMatch[1].trim().replace(/^on\s+/i, '');
    body = `Hey ${recipientName.split(' ')[0]}! Huge congratulations on ${topic} — well deserved! 🎉`;
  } else if (remindMatch) {
    const topic = remindMatch[1].trim();
    body =
      pluginId === 'gmail'
        ? `Hi ${recipientName.split(' ')[0]},\n\nJust a quick reminder regarding ${topic}. Please let me know if you need anything beforehand.\n\nBest regards,\nSent via QELVARA`
        : `Hey ${recipientName.split(' ')[0]}, quick reminder about ${topic} — let me know if you need anything!`;
  } else if (aboutMatch) {
    const topic = aboutMatch[1].trim();
    body =
      pluginId === 'gmail'
        ? `Hi ${recipientName.split(' ')[0]},\n\nI wanted to reach out regarding ${topic}. Could we sync briefly when you have a moment?\n\nBest regards,\nSent via QELVARA`
        : `Hey ${recipientName.split(' ')[0]}, wanted to check in about ${topic}. Free for a quick update?`;
  } else {
    body =
      pluginId === 'gmail'
        ? `Hi ${recipientName.split(' ')[0]},\n\nHope you are doing well. Reaching out to connect quickly — please share a good time to chat.\n\nBest regards,\nSent via QELVARA`
        : `Hey ${recipientName.split(' ')[0]}, hope your day is going great! Reaching out with a quick update.`;
  }

  return {
    pluginId,
    recipientName,
    recipientTarget: emailMatch?.[0] || handleMatch?.[0] || phoneMatch?.[0],
    subject,
    body,
  };
}

function wantsTicketCreation(prompt: string): boolean {
  const lower = prompt.toLowerCase();
  return /\b(create|raise|open|log|file|submit|make)\b.{0,30}\b(ticket|request|issue|incident)\b/.test(lower) ||
    /\b(ticket|support request)\b.{0,20}\b(for|about)\b/.test(lower);
}

export async function runDemoEngine(
  prompt: string,
  mode: AssistantMode,
  _history: StoredMessage[],
  callbacks: OrchestratorCallbacks
): Promise<string> {
  const lower = prompt.toLowerCase();

  // 1. Check MCP Messaging Intent (Gmail / WhatsApp / Instagram)
  const composeIntent = detectComposeIntent(prompt);
  if (composeIntent) {
    callbacks.onToolEvent({
      name: `${composeIntent.pluginId}_compose_draft`,
      status: 'running',
      summary: `Resolving recipient "${composeIntent.recipientName}" & preparing ${composeIntent.pluginId} draft…`,
    });
    await sleep(220);

    try {
      const draft = callbacks.createDraft(composeIntent);
      callbacks.onDraft(draft);
      callbacks.onToolEvent({
        name: `${composeIntent.pluginId}_compose_draft`,
        status: 'awaiting_confirmation',
        summary: `Draft ${draft.id} ready — locked behind user confirmation gate.`,
      });

      const channelLabel =
        composeIntent.pluginId === 'gmail'
          ? 'Gmail email'
          : composeIntent.pluginId === 'whatsapp'
            ? 'WhatsApp message'
            : 'Instagram DM';

      const reply = `I've composed a **${channelLabel} draft** for **${draft.recipientName}** (\`${draft.recipientTarget}\`) using the **${composeIntent.pluginId.toUpperCase()} MCP plugin**.\n\nReview the draft card below — you can edit the recipient, ${composeIntent.pluginId === 'gmail' ? 'subject, ' : ''}or message directly. **Nothing has been sent yet.** Click **Confirm & Send** when you're ready.`;
      await streamText(reply, callbacks.onDelta, callbacks.signal);
      return reply;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const reply = `I couldn't compose that draft: **${msg}**`;
      await streamText(reply, callbacks.onDelta, callbacks.signal);
      return reply;
    }
  }

  // 2. Check Problem Analysis mode (or explicit problem-analysis prompt)
  const isAnalysisRequest =
    mode === 'analysis' ||
    /\b(analyze|analyse|step by step|step-by-step|break down|decompose|root cause|problem statement)\b/.test(lower);

  if (isAnalysisRequest) {
    callbacks.onToolEvent({
      name: 'problem_analyzer',
      status: 'running',
      summary: 'Decomposing problem statement, constraints, and solution steps…',
    });
    await sleep(250);
    const analysis = buildLocalProblemAnalysis(prompt);
    callbacks.onAnalysis(analysis);
    callbacks.onToolEvent({
      name: 'problem_analyzer',
      status: 'ok',
      summary: `Generated ${analysis.steps.length}-step structured analysis (${analysis.domain}).`,
    });

    const summary = `### ${analysis.title}\n\nI broke down your problem across **${analysis.steps.length} structured steps** in the interactive card below:\n\n${analysis.steps.map((s) => `${s.stepNumber}. **${s.title}** — ${s.keyTakeaway}`).join('\n')}\n\n**Bottom Line:** ${analysis.finalAnswer}\n\n> *Running on QELVARA Local Engine. Add your \`GEMINI_API_KEY\` in **Settings** for live custom Gemini reasoning on arbitrary equations, code, or domain scenarios.*`;
    await streamText(summary, callbacks.onDelta, callbacks.signal);
    return summary;
  }

  // 3. Check HR/IT Helpdesk KB & Ticket Creation
  const kbMatches = searchKb(prompt);
  const shouldTicket = wantsTicketCreation(prompt);

  if (shouldTicket || (mode === 'helpdesk' && kbMatches.length > 0)) {
    let createdTicket: HelpdeskTicket | null = null;

    if (shouldTicket) {
      callbacks.onToolEvent({
        name: 'create_support_ticket',
        status: 'running',
        summary: 'Creating HR/IT helpdesk ticket & broadcasting live dashboard update…',
      });
      await sleep(200);
      const cleanTitle = prompt
        .replace(/^(please\s+)?(create|raise|open|log|file|submit|make)\s+(a|an|me\s+a)?\s*(urgent|high priority|it|hr|support)?\s*(ticket|request|issue)\s*(for|about|saying|:)?\s*/i, '')
        .trim();
      createdTicket = callbacks.createTicket({
        title: (cleanTitle || prompt).slice(0, 90),
        description: prompt,
      });
      callbacks.onTicket(createdTicket);
      callbacks.onToolEvent({
        name: 'create_support_ticket',
        status: 'ok',
        summary: `Ticket ${createdTicket.id} assigned to ${createdTicket.assignee} (${createdTicket.priority.toUpperCase()}).`,
      });
    }

    if (kbMatches.length > 0) {
      callbacks.onToolEvent({
        name: 'lookup_helpdesk_policy',
        status: 'ok',
        summary: `Matched ${kbMatches.length} HR/IT knowledge base article(s).`,
      });
    }

    const parts: string[] = [];
    if (createdTicket) {
      parts.push(
        `Support ticket **${createdTicket.id}** is live on the Helpdesk Dashboard!\n\n- **Category**: ${createdTicket.category} · ${createdTicket.topic}\n- **Priority**: \`${createdTicket.priority.toUpperCase()}\`\n- **Assigned To**: ${createdTicket.assignee}\n- **Target SLA**: ${createdTicket.slaTarget}`
      );
    }

    if (kbMatches.length > 0) {
      const top = kbMatches[0];
      parts.push(
        `### ${top.title}\n\n${top.summary}\n\n${top.steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n')}\n\n*SLA:* ${top.slaNote}`
      );
    }

    if (!createdTicket && kbMatches.length > 0) {
      parts.push(
        `Need hands-on help? Just say **"Create a ${kbMatches[0].topic.toLowerCase()} ticket for ..."** and I'll log it live on the Helpdesk Dashboard.`
      );
    }

    const reply = parts.join('\n\n');
    await streamText(reply, callbacks.onDelta, callbacks.signal);
    return reply;
  }

  // Also answer HR/IT KB questions even from general chat
  if (kbMatches.length > 0) {
    callbacks.onToolEvent({
      name: 'lookup_helpdesk_policy',
      status: 'ok',
      summary: `Found HR/IT Helpdesk article: ${kbMatches[0].topic}`,
    });
    const top = kbMatches[0];
    const reply = `### ${top.title}\n\n${top.summary}\n\n${top.steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n')}\n\n*SLA:* ${top.slaNote}\n\nNeed this tracked? Say **"Create a ${top.topic.toLowerCase()} ticket for [your details]"** and it will appear immediately on the **Helpdesk Dashboard**.`;
    await streamText(reply, callbacks.onDelta, callbacks.signal);
    return reply;
  }

  // 4. General helpful response in Local Engine mode
  let reply: string;
  if (/^(hi|hello|hey|good morning|good evening|yo)\b/.test(lower.trim())) {
    reply = `Hello! I'm **QELVARA** — *Ask a question, get an answer like a boon.*\n\nHere's what you can test right now over this live WebSocket stream:\n- **Helpdesk**: *"What's our leave policy?"* or *"Create an urgent ticket — WiFi keeps dropping on Floor 4"*\n- **Problem Analysis**: *"Analyze how to fix a React memory leak step by step"*\n- **MCP Plugins**: *"Send a WhatsApp message to Priya saying I'll join standup in 5 mins"*\n- **Voice Conversation**: Click the **Mic / Voice** button in the top bar for live voice chat!`;
  } else if (/who are you|what is qelvara|what can you do|capabilities/.test(lower)) {
    reply = `I'm **QELVARA**, your real-time AI command center built with WebSocket streaming, Google Gemini integration, voice conversation, an HR/IT Helpdesk with live ticket dashboard updates, structured Problem Analysis, and a confirmation-gated **MCP plugin system** for **Gmail**, **WhatsApp**, and **Instagram**.\n\nTo switch from **Local Engine** to live **Gemini** models (including **Gemini Live** bidirectional voice), open **Settings** and add your ` + '`GEMINI_API_KEY`' + `.`;
  } else {
    reply = `Here's a quick answer from **QELVARA Local Engine** for:\n> "${prompt.length > 120 ? prompt.slice(0, 120) + '…' : prompt}"\n\nI'm currently running in **Local Demo Mode** (no \`GEMINI_API_KEY\` configured), so I can execute every interactive workflow right now:\n\n1. **HR/IT Helpdesk** — Ask about *leave, salary, WiFi, password, VPN, or benefits*, or say *"Create a ticket for..."* to watch the dashboard update live.\n2. **Problem Analysis** — Switch to **Analysis** mode (or include *"step by step"*) for a structured decomposition card.\n3. **MCP Messaging** — Say *"Email Arjun about Friday's launch"*, *"WhatsApp Priya I'll be late"*, or *"DM Rohan on Instagram congrats"* to test the draft → confirm → send safety gate.\n4. **Live Gemini Streaming** — Click **Settings** (top-right gear icon) to enter your \`GEMINI_API_KEY\` for full live Gemini answers and bidirectional Gemini Live voice.`;
  }

  await streamText(reply, callbacks.onDelta, callbacks.signal);
  return reply;
}
