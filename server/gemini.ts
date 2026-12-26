import { FunctionDeclaration, GoogleGenAI, Type } from '@google/genai';
import WebSocket from 'ws';
import { getConfig, hasGeminiKey } from './config.js';
import { buildLocalProblemAnalysis, ProblemAnalysis } from './analyzer.js';
import { searchKb } from './helpdesk.js';
import { listTools } from './mcp/registry.js';
import { AssistantMode, StoredMessage } from './store.js';
import { OrchestratorCallbacks, runDemoEngine } from './demoEngine.js';

function getSystemInstruction(mode: AssistantMode): string {
  const modeHint =
    mode === 'helpdesk'
      ? 'You are focused on HR & IT Helpdesk mode. Answer leave, salary, WiFi, password, VPN, benefits, and hardware questions using lookup_helpdesk_policy. Whenever the user asks to raise/create/log a ticket or reports a blocking issue, call create_support_ticket.'
      : mode === 'analysis'
        ? 'You are focused on Problem Analysis mode. Always explain the solution clearly step-by-step: Understanding, Key Constraints, Step-by-Step Solution, Trade-offs/Alternatives, Complexity or Risks, and Verification.'
        : mode === 'mcp'
          ? 'You are focused on MCP Messaging mode. Help the user compose messages via Gmail, WhatsApp, or Instagram using the compose_draft tools. ALWAYS emphasize that drafts await explicit user confirmation before sending.'
          : 'You are QELVARA, a sharp, warm, concise real-time AI assistant. Tagline: "Ask a question, get an answer like a boon."';

  return `${modeHint}

CRITICAL SAFETY RULE:
- For Gmail, WhatsApp, and Instagram messaging, you ONLY have draft-composition tools (gmail_compose_draft, whatsapp_compose_draft, instagram_compose_draft).
- You must NEVER claim a message was already sent. Always inform the user that a draft card is ready for their review and explicit confirmation before sending.
- When answering HR/IT questions (leave, salary, WiFi, password, VPN, hardware, benefits), use lookup_helpdesk_policy for accurate company policy.
- Format responses in crisp, scannable Markdown.`;
}

function getGeminiToolDeclarations(): FunctionDeclaration[] {
  const mcpComposeTools = listTools(true).filter((t) => t.name.endsWith('_compose_draft'));

  const decls: FunctionDeclaration[] = mcpComposeTools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parameters: {
      type: Type.OBJECT,
      properties: Object.fromEntries(
        Object.entries(tool.inputSchema.properties).map(([key, prop]) => [
          key,
          { type: Type.STRING, description: prop.description },
        ])
      ),
      required: tool.inputSchema.required,
    },
  }));

  decls.push(
    {
      name: 'lookup_helpdesk_policy',
      description: 'Search QELVARA internal HR & IT knowledge base for leave, salary, WiFi, password, VPN, hardware, or benefits policy.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'User HR or IT topic query' },
        },
        required: ['query'],
      },
    },
    {
      name: 'create_support_ticket',
      description: 'Create a live HR or IT support ticket that immediately appears on the QELVARA Helpdesk Dashboard.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Short descriptive ticket title' },
          description: { type: Type.STRING, description: 'Detailed description of the issue or request' },
          category: { type: Type.STRING, description: 'Either HR or IT' },
          priority: { type: Type.STRING, description: 'One of: low, medium, high, urgent' },
          requester: { type: Type.STRING, description: 'Name of the employee requesting help (optional)' },
        },
        required: ['title', 'description'],
      },
    }
  );

  return decls;
}

async function generateStructuredAnalysis(
  ai: GoogleGenAI,
  model: string,
  prompt: string
): Promise<ProblemAnalysis> {
  try {
    const res = await ai.models.generateContent({
      model,
      contents: `Analyze this problem thoroughly and return ONLY valid JSON matching the exact schema:
{
  "title": string,
  "domain": string,
  "difficulty": "Foundational" | "Intermediate" | "Advanced",
  "problemStatement": string,
  "understanding": string,
  "constraints": string[],
  "rootFactors": string[],
  "steps": [{ "stepNumber": number, "title": string, "explanation": string, "keyTakeaway": string, "snippet"?: string }],
  "alternatives": [{ "approach": string, "pros": string, "cons": string }],
  "complexityOrRisks": string,
  "verificationChecklist": string[],
  "finalAnswer": string
}

Problem: ${prompt}`,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.3,
      },
    });
    const text = res.text || '';
    const parsed = JSON.parse(text) as ProblemAnalysis;
    if (Array.isArray(parsed.steps) && parsed.steps.length > 0 && parsed.finalAnswer) {
      return parsed;
    }
  } catch (err) {
    console.warn('Structured analysis fallback:', err instanceof Error ? err.message : err);
  }
  return buildLocalProblemAnalysis(prompt);
}

export async function runAssistantTurn(
  prompt: string,
  mode: AssistantMode,
  history: StoredMessage[],
  callbacks: OrchestratorCallbacks
): Promise<{ text: string; provider: 'gemini' | 'local'; model: string }> {
  if (!hasGeminiKey()) {
    const text = await runDemoEngine(prompt, mode, history, callbacks);
    return { text, provider: 'local', model: 'qelvara-local-engine' };
  }

  const cfg = getConfig();
  const ai = new GoogleGenAI({ apiKey: cfg.geminiApiKey });
  const tools = [{ functionDeclarations: getGeminiToolDeclarations() }];
  const systemInstruction = getSystemInstruction(mode);

  const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = history
    .slice(-12)
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));
  contents.push({ role: 'user', parts: [{ text: prompt }] });

  try {
    let fullText = '';

    // Kick off structured problem analysis in parallel if in analysis mode
    const analysisPromise =
      mode === 'analysis' ? generateStructuredAnalysis(ai, cfg.geminiModel, prompt) : null;

    // Loop up to 3 tool rounds
    for (let round = 0; round < 3; round++) {
      if (callbacks.signal.aborted) break;

      const stream = await ai.models.generateContentStream({
        model: cfg.geminiModel,
        contents: contents as never,
        config: {
          systemInstruction,
          tools,
          temperature: 0.4,
        },
      });

      const functionCalls: Array<{ name?: string; args?: Record<string, unknown> }> = [];
      let roundText = '';

      for await (const chunk of stream) {
        if (callbacks.signal.aborted) break;
        if (chunk.text) {
          roundText += chunk.text;
          fullText += chunk.text;
          callbacks.onDelta(chunk.text);
        }
        if (chunk.functionCalls && chunk.functionCalls.length > 0) {
          functionCalls.push(...(chunk.functionCalls as Array<{ name?: string; args?: Record<string, unknown> }>));
        }
      }

      if (functionCalls.length === 0) break;

      // Append model turn containing function calls
      contents.push({
        role: 'model',
        parts: functionCalls.map((fc) => ({ functionCall: fc })),
      });

      const responseParts: Array<Record<string, unknown>> = [];
      for (const fc of functionCalls) {
        const name = fc.name || '';
        const args = (fc.args || {}) as Record<string, unknown>;
        callbacks.onToolEvent({
          name,
          status: 'running',
          summary: `Executing tool ${name}…`,
        });

        try {
          if (name === 'lookup_helpdesk_policy') {
            const articles = searchKb(String(args.query || prompt));
            callbacks.onToolEvent({
              name,
              status: 'ok',
              summary: `Matched ${articles.length} policy article(s).`,
            });
            responseParts.push({
              functionResponse: {
                name,
                response: {
                  articles: articles.map((a) => ({
                    category: a.category,
                    topic: a.topic,
                    title: a.title,
                    summary: a.summary,
                    steps: a.steps,
                    sla: a.slaNote,
                  })),
                },
              },
            });
          } else if (name === 'create_support_ticket') {
            const ticket = callbacks.createTicket({
              title: String(args.title || 'Helpdesk request'),
              description: String(args.description || prompt),
              category: args.category === 'HR' || args.category === 'IT' ? args.category : undefined,
              priority:
                args.priority === 'low' ||
                args.priority === 'medium' ||
                args.priority === 'high' ||
                args.priority === 'urgent'
                  ? args.priority
                  : undefined,
              requester: args.requester ? String(args.requester) : undefined,
            });
            callbacks.onTicket(ticket);
            callbacks.onToolEvent({
              name,
              status: 'ok',
              summary: `Created ticket ${ticket.id} (${ticket.category} · ${ticket.priority}).`,
            });
            responseParts.push({
              functionResponse: { name, response: { ticket } },
            });
          } else if (name === 'gmail_compose_draft' || name === 'whatsapp_compose_draft' || name === 'instagram_compose_draft') {
            const pluginId = name.split('_')[0] as 'gmail' | 'whatsapp' | 'instagram';
            const draft = callbacks.createDraft({
              pluginId,
              recipientName: String(args.recipientName || 'Recipient'),
              recipientTarget: String(args.recipientEmail || args.recipientPhone || args.recipientHandle || ''),
              subject: pluginId === 'gmail' ? String(args.subject || 'Quick note') : undefined,
              body: String(args.body || ''),
            });
            callbacks.onDraft(draft);
            callbacks.onToolEvent({
              name,
              status: 'awaiting_confirmation',
              summary: `Draft ${draft.id} created — awaiting explicit user confirmation.`,
            });
            responseParts.push({
              functionResponse: {
                name,
                response: {
                  status: 'pending_confirmation',
                  message: 'Draft card displayed to user. It has NOT been sent. Ask the user to review and click Confirm & Send.',
                  draft,
                },
              },
            });
          } else {
            responseParts.push({
              functionResponse: { name, response: { error: `Unknown tool: ${name}` } },
            });
          }
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          callbacks.onToolEvent({ name, status: 'error', summary: errMsg });
          responseParts.push({
            functionResponse: { name, response: { error: errMsg } },
          });
        }
      }

      contents.push({ role: 'user', parts: responseParts });
      if (roundText.length > 0 && !roundText.endsWith('\n')) {
        callbacks.onDelta('\n\n');
        fullText += '\n\n';
      }
    }

    if (analysisPromise) {
      const analysis = await analysisPromise;
      callbacks.onAnalysis(analysis);
    }

    return { text: fullText || 'Done — check the interactive cards above for details.', provider: 'gemini', model: cfg.geminiModel };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error('Gemini error, falling back gracefully:', errMsg);
    callbacks.onToolEvent({
      name: 'gemini_stream',
      status: 'error',
      summary: `Gemini API failed (${errMsg.slice(0, 80)}); using Local Engine fallback.`,
    });
    const fallbackNote = `> *Note: Live Gemini request returned an error (\`${errMsg.slice(0, 120)}\`). Answering via QELVARA Local Engine:*\n\n`;
    callbacks.onDelta(fallbackNote);
    const localText = await runDemoEngine(prompt, mode, history, callbacks);
    return { text: fallbackNote + localText, provider: 'local', model: 'qelvara-local-fallback' };
  }
}

/**
 * Bidirectional proxy between Browser WebSocket and Gemini Live API (gemini-3.8-live).
 */
export function attachGeminiLiveProxy(
  clientWs: WebSocket,
  handlers: {
    createTicket: OrchestratorCallbacks['createTicket'];
    createDraft: OrchestratorCallbacks['createDraft'];
    onEvent: (event: Record<string, unknown>) => void;
  }
) {
  const cfg = getConfig();
  if (!cfg.geminiApiKey) {
    clientWs.send(
      JSON.stringify({
        type: 'live:error',
        code: 'NO_API_KEY',
        message: 'GEMINI_API_KEY not configured. Use Instant Browser Voice mode or add a key in Settings.',
      })
    );
    clientWs.close();
    return;
  }

  const upstreamUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(cfg.geminiApiKey)}`;
  const upstream = new WebSocket(upstreamUrl);

  const sendToClient = (payload: Record<string, unknown>) => {
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify(payload));
    }
  };

  upstream.on('open', () => {
    const setupMessage = {
      setup: {
        model: `models/${cfg.geminiLiveModel}`,
        responseModalities: ['AUDIO'],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction: {
          parts: [
            {
              text: 'You are QELVARA, a warm, concise real-time voice AI assistant. Tagline: Ask a question, get an answer like a boon. Keep spoken replies crisp and natural. For Gmail, WhatsApp, or Instagram messages, use compose_draft tools and tell the user to confirm the draft on screen before sending.',
            },
          ],
        },
        tools: [
          {
            functionDeclarations: getGeminiToolDeclarations().map((d) => ({
              name: d.name,
              description: d.description,
              parameters: d.parameters,
            })),
          },
        ],
      },
    };
    upstream.send(JSON.stringify(setupMessage));
    sendToClient({ type: 'live:ready', model: cfg.geminiLiveModel });
  });

  upstream.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());
      if (msg.serverContent) {
        const sc = msg.serverContent;
        if (sc.modelTurn?.parts) {
          for (const part of sc.modelTurn.parts) {
            if (part.inlineData?.data) {
              sendToClient({
                type: 'live:audio',
                data: part.inlineData.data,
                mimeType: part.inlineData.mimeType || 'audio/pcm;rate=24000',
              });
            }
          }
        }
        if (sc.inputTranscription?.text) {
          sendToClient({ type: 'live:input_transcript', text: sc.inputTranscription.text });
        }
        if (sc.outputTranscription?.text) {
          sendToClient({ type: 'live:output_transcript', text: sc.outputTranscription.text });
        }
        if (sc.turnComplete) {
          sendToClient({ type: 'live:turn_complete' });
        }
        if (sc.interrupted) {
          sendToClient({ type: 'live:interrupted' });
        }
      }

      if (msg.toolCall?.functionCalls) {
        const responses: Array<Record<string, unknown>> = [];
        for (const fc of msg.toolCall.functionCalls) {
          const name = String(fc.name || '');
          const args = (fc.args || {}) as Record<string, unknown>;
          let result: unknown = { ok: false };
          try {
            if (name === 'lookup_helpdesk_policy') {
              result = { articles: searchKb(String(args.query || '')) };
            } else if (name === 'create_support_ticket') {
              const ticket = handlers.createTicket({
                title: String(args.title || 'Voice support request'),
                description: String(args.description || 'Logged via QELVARA Live Voice'),
                category: args.category === 'HR' || args.category === 'IT' ? args.category : undefined,
                priority:
                  args.priority === 'low' ||
                  args.priority === 'medium' ||
                  args.priority === 'high' ||
                  args.priority === 'urgent'
                    ? args.priority
                    : undefined,
              });
              handlers.onEvent({ type: 'ticket:created', payload: ticket });
              sendToClient({ type: 'live:ticket', ticket });
              result = { ticket };
            } else if (/_compose_draft$/.test(name)) {
              const pluginId = name.split('_')[0] as 'gmail' | 'whatsapp' | 'instagram';
              const draft = handlers.createDraft({
                pluginId,
                recipientName: String(args.recipientName || 'Recipient'),
                recipientTarget: String(args.recipientEmail || args.recipientPhone || args.recipientHandle || ''),
                subject: pluginId === 'gmail' ? String(args.subject || 'Quick note') : undefined,
                body: String(args.body || ''),
              });
              sendToClient({ type: 'live:draft', draft });
              result = { status: 'awaiting_confirmation', draft };
            }
          } catch (err) {
            result = { error: err instanceof Error ? err.message : String(err) };
          }
          responses.push({ id: fc.id, name, response: { result } });
        }
        if (upstream.readyState === WebSocket.OPEN) {
          upstream.send(JSON.stringify({ toolResponse: { functionResponses: responses } }));
        }
      }
    } catch (err) {
      console.error('Failed to parse Gemini Live message:', err);
    }
  });

  upstream.on('error', (err) => {
    sendToClient({ type: 'live:error', message: err.message });
  });

  upstream.on('close', () => {
    sendToClient({ type: 'live:closed' });
    if (clientWs.readyState === WebSocket.OPEN) clientWs.close();
  });

  clientWs.on('message', (raw) => {
    if (upstream.readyState !== WebSocket.OPEN) return;
    try {
      const msg = JSON.parse(raw.toString()) as { type: string; data?: string; text?: string };
      if (msg.type === 'audio' && msg.data) {
        upstream.send(
          JSON.stringify({
            realtimeInput: {
              audio: {
                data: msg.data,
                mimeType: 'audio/pcm;rate=16000',
              },
            },
          })
        );
      } else if (msg.type === 'text' && msg.text) {
        upstream.send(JSON.stringify({ realtimeInput: { text: msg.text } }));
      }
    } catch {
      // Ignore malformed client frames
    }
  });

  clientWs.on('close', () => {
    if (upstream.readyState === WebSocket.OPEN || upstream.readyState === WebSocket.CONNECTING) {
      upstream.close();
    }
  });
}
