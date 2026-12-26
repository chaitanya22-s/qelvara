import { FunctionDeclaration, GoogleGenAI, Type } from '@google/genai';
import WebSocket from 'ws';
import { getConfig, hasGeminiKey } from './config.js';
import { ProblemAnalysis } from './analyzer.js';
import { searchKbArticles } from './helpdesk.js';
import { listTools } from './mcp/registry.js';
import { AssistantMode, getState, StoredMessage } from './store.js';
import { OrchestratorCallbacks, runDirectActionRouter } from './demoEngine.js';

function getSystemInstruction(mode: AssistantMode): string {
  const modeHint =
    mode === 'helpdesk'
      ? 'You are focused on HR & IT Helpdesk mode. Answer leave, salary, WiFi, password, VPN, benefits, and hardware questions using lookup_helpdesk_policy. Whenever the user asks to raise/create/log a ticket or reports a blocking issue, call create_support_ticket.'
      : mode === 'analysis'
        ? 'You are focused on Problem Analysis mode. Explain the solution clearly step-by-step: Understanding, Key Constraints, Step-by-Step Solution, Trade-offs/Alternatives, Complexity or Risks, and Verification.'
        : mode === 'mcp'
          ? 'You are focused on MCP Messaging mode. Help the user compose messages via Gmail, WhatsApp, or Instagram using the compose_draft tools. Never invent fake email addresses or phone numbers — leave the optional field blank if the user has not provided it and it is not in Contacts. Always state that drafts await user confirmation before sending.'
          : 'You are QELVARA, a sharp, concise real-time AI assistant. Tagline: "Ask a question, get an answer like a boon."';

  return `${modeHint}

CRITICAL RULES:
- For Gmail, WhatsApp, and Instagram messaging, you ONLY have draft-composition tools (gmail_compose_draft, whatsapp_compose_draft, instagram_compose_draft).
- NEVER claim a message was already sent. Always inform the user to review the draft card and confirm/open it.
- Use lookup_helpdesk_policy for company HR/IT questions.
- Respond in crisp, scannable Markdown.`;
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
      description: 'Search QELVARA HR & IT knowledge base articles for leave, salary, WiFi, password, VPN, hardware, or benefits policy.',
      parameters: {
        type: Type.OBJECT,
        properties: { query: { type: Type.STRING, description: 'HR or IT topic query' } },
        required: ['query'],
      },
    },
    {
      name: 'create_support_ticket',
      description: 'Create a real HR or IT support ticket broadcasted live to the Helpdesk Dashboard.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Short ticket title' },
          description: { type: Type.STRING, description: 'Detailed issue description' },
          category: { type: Type.STRING, description: 'HR or IT' },
          priority: { type: Type.STRING, description: 'low, medium, high, or urgent' },
          requester: { type: Type.STRING, description: 'Optional requester name' },
        },
        required: ['title', 'description'],
      },
    }
  );

  return decls;
}

export async function testGeminiConnection(): Promise<{ ok: boolean; latencyMs: number; model: string; reply?: string; error?: string }> {
  const cfg = getConfig();
  if (!cfg.geminiApiKey) {
    return { ok: false, latencyMs: 0, model: cfg.geminiModel, error: 'GEMINI_API_KEY is not configured.' };
  }
  const started = Date.now();
  try {
    const ai = new GoogleGenAI({ apiKey: cfg.geminiApiKey });
    const res = await ai.models.generateContent({
      model: cfg.geminiModel,
      contents: 'Reply with exactly: OK',
      config: { temperature: 0 },
    });
    return {
      ok: true,
      latencyMs: Date.now() - started,
      model: cfg.geminiModel,
      reply: (res.text || 'OK').trim(),
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      model: cfg.geminiModel,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function generateStructuredAnalysis(ai: GoogleGenAI, model: string, prompt: string): Promise<ProblemAnalysis | null> {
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
      temperature: 0.25,
    },
  });
  const text = (res.text || '').trim();
  const parsed = JSON.parse(text) as ProblemAnalysis;
  if (Array.isArray(parsed.steps) && parsed.steps.length > 0 && parsed.finalAnswer) {
    return parsed;
  }
  return null;
}

export async function runAssistantTurn(
  prompt: string,
  mode: AssistantMode,
  history: StoredMessage[],
  callbacks: OrchestratorCallbacks
): Promise<{ text: string; provider: 'gemini' | 'action-router' | 'system'; model: string; error?: boolean; errorCode?: string }> {
  // Without GEMINI_API_KEY, still execute real deterministic actions (tickets, real KB lookup, MCP drafts).
  // For open-ended AI chat & analysis, return an honest error asking the user to configure GEMINI_API_KEY.
  if (!hasGeminiKey()) {
    const actionRes = await runDirectActionRouter(prompt, mode, callbacks);
    if (actionRes.handled) {
      return { text: actionRes.text, provider: 'action-router', model: 'direct-action-router' };
    }
    const errText =
      'Live generative AI requires a **Google Gemini API key** (`GEMINI_API_KEY`).\n\nOpen **Settings** (top-right gear icon), paste your key from Google AI Studio, and click **Test Connection**.\n\n*You can already run live HR/IT policy lookups, create real-time tickets (`Create an IT ticket for ...`), and compose real Gmail/WhatsApp/Instagram drafts right now.*';
    callbacks.onDelta(errText);
    return {
      text: errText,
      provider: 'system',
      model: 'gemini-key-required',
      error: true,
      errorCode: 'GEMINI_KEY_REQUIRED',
    };
  }

  const cfg = getConfig();
  const ai = new GoogleGenAI({ apiKey: cfg.geminiApiKey });
  const tools = [{ functionDeclarations: getGeminiToolDeclarations() }];
  const systemInstruction = getSystemInstruction(mode);

  const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = history
    .filter((m) => !m.error)
    .slice(-12)
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));
  contents.push({ role: 'user', parts: [{ text: prompt }] });

  let fullText = '';
  const analysisPromise =
    mode === 'analysis'
      ? generateStructuredAnalysis(ai, cfg.geminiModel, prompt).catch((err) => {
          callbacks.onToolEvent({
            name: 'structured_analysis',
            status: 'error',
            summary: err instanceof Error ? err.message : String(err),
          });
          return null;
        })
      : null;

  try {
    for (let round = 0; round < 3; round++) {
      if (callbacks.signal.aborted) break;

      const stream = await ai.models.generateContentStream({
        model: cfg.geminiModel,
        contents: contents as never,
        config: { systemInstruction, tools, temperature: 0.4 },
      });

      const functionCalls: Array<{ id?: string; name?: string; args?: Record<string, unknown> }> = [];
      const modelParts: Array<Record<string, unknown>> = [];
      let roundText = '';

      for await (const chunk of stream) {
        if (callbacks.signal.aborted) break;
        if (chunk.text) {
          roundText += chunk.text;
          fullText += chunk.text;
          callbacks.onDelta(chunk.text);
        }
        const candParts = chunk.candidates?.[0]?.content?.parts as Array<Record<string, unknown>> | undefined;
        if (candParts && candParts.length > 0) {
          for (const part of candParts) {
            if (part.functionCall || (typeof part.thoughtSignature === 'string' && part.thoughtSignature.length > 0)) {
              modelParts.push(part);
            }
          }
        }
        if (chunk.functionCalls && chunk.functionCalls.length > 0) {
          functionCalls.push(...(chunk.functionCalls as Array<{ id?: string; name?: string; args?: Record<string, unknown> }>));
        }
      }

      if (functionCalls.length === 0) break;

      // Preserve exact model parts (including Gemini 3 thoughtSignature & functionCall.id)
      contents.push({
        role: 'model',
        parts: modelParts.length > 0 ? modelParts : functionCalls.map((fc) => ({ functionCall: fc })),
      });

      const responseParts: Array<Record<string, unknown>> = [];
      for (const fc of functionCalls) {
        const name = fc.name || '';
        const fcId = fc.id;
        const args = (fc.args || {}) as Record<string, unknown>;
        callbacks.onToolEvent({ name, status: 'running', summary: `Executing ${name}…` });

        const wrapResp = (response: Record<string, unknown>) => ({
          functionResponse: {
            ...(fcId ? { id: fcId } : {}),
            name,
            response,
          },
        });

        try {
          if (name === 'lookup_helpdesk_policy') {
            const articles = searchKbArticles(getState().kb, String(args.query || prompt));
            callbacks.onToolEvent({ name, status: 'ok', summary: `Matched ${articles.length} policy article(s).` });
            responseParts.push(
              wrapResp({
                articles: articles.map((a) => ({
                  category: a.category,
                  topic: a.topic,
                  title: a.title,
                  summary: a.summary,
                  steps: a.steps,
                  sla: a.slaNote,
                })),
              })
            );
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
            callbacks.onToolEvent({ name, status: 'ok', summary: `Created ${ticket.id} (${ticket.category} · ${ticket.priority}).` });
            responseParts.push(wrapResp({ ticket }));
          } else if (
            name === 'gmail_compose_draft' ||
            name === 'whatsapp_compose_draft' ||
            name === 'instagram_compose_draft'
          ) {
            const pluginId = name.split('_')[0] as 'gmail' | 'whatsapp' | 'instagram';
            const draft = callbacks.createDraft({
              pluginId,
              recipientName: String(args.recipientName || 'Recipient'),
              recipientTarget: String(args.recipientEmail || args.recipientPhone || args.recipientHandle || ''),
              subject: pluginId === 'gmail' ? String(args.subject || 'Message') : undefined,
              body: String(args.body || ''),
            });
            callbacks.onDraft(draft);
            callbacks.onToolEvent({
              name,
              status: 'awaiting_confirmation',
              summary: `Draft ${draft.id} prepared — awaiting user confirmation.`,
            });
            responseParts.push(
              wrapResp({
                status: 'pending_confirmation',
                deliveryMode: draft.deliveryMode,
                message: 'Draft card displayed to user. It has NOT been sent yet. Ask the user to review and confirm.',
                draft,
              })
            );
          } else {
            responseParts.push(wrapResp({ error: `Unknown tool: ${name}` }));
          }
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          callbacks.onToolEvent({ name, status: 'error', summary: errMsg });
          responseParts.push(wrapResp({ error: errMsg }));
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
      if (analysis) callbacks.onAnalysis(analysis);
    }

    return { text: fullText || 'Completed.', provider: 'gemini', model: cfg.geminiModel };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    callbacks.onToolEvent({ name: 'gemini_stream', status: 'error', summary: errMsg.slice(0, 140) });
    const message = `**Gemini API error** (\`${cfg.geminiModel}\`): ${errMsg}`;
    callbacks.onDelta(message);
    return { text: message, provider: 'gemini', model: cfg.geminiModel, error: true, errorCode: 'GEMINI_API_ERROR' };
  }
}

/**
 * Bidirectional proxy between Browser WebSocket and Gemini Live API.
 * Strictly waits for Gemini's `setupComplete` before emitting `live:ready` and forwarding audio.
 */
export function attachGeminiLiveProxy(
  clientWs: WebSocket,
  handlers: {
    createTicket: OrchestratorCallbacks['createTicket'];
    createDraft: OrchestratorCallbacks['createDraft'];
  }
) {
  const cfg = getConfig();
  if (!cfg.geminiApiKey) {
    clientWs.send(
      JSON.stringify({
        type: 'live:error',
        code: 'NO_API_KEY',
        message: 'GEMINI_API_KEY is not configured. Add it in Settings to use Gemini Live PCM audio, or use Browser Voice WS.',
      })
    );
    clientWs.close();
    return;
  }

  const upstreamUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(cfg.geminiApiKey)}`;
  const upstream = new WebSocket(upstreamUrl);
  let setupReady = false;

  const sendToClient = (payload: Record<string, unknown>) => {
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify(payload));
    }
  };

  upstream.on('open', () => {
    const setupMessage = {
      setup: {
        model: `models/${cfg.geminiLiveModel}`,
        generationConfig: {
          responseModalities: ['AUDIO'],
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction: {
          parts: [
            {
              text: 'You are QELVARA, a warm, concise real-time voice AI assistant. Tagline: Ask a question, get an answer like a boon. Keep spoken replies natural and brief. For Gmail, WhatsApp, or Instagram messages, call compose_draft tools and tell the user to confirm the draft on screen before sending.',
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
  });

  upstream.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());

      if (msg.setupComplete) {
        setupReady = true;
        sendToClient({ type: 'live:ready', model: cfg.geminiLiveModel });
        return;
      }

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
              result = { articles: searchKbArticles(getState().kb, String(args.query || '')) };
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
              sendToClient({ type: 'live:ticket', ticket });
              result = { ticket };
            } else if (/_compose_draft$/.test(name)) {
              const pluginId = name.split('_')[0] as 'gmail' | 'whatsapp' | 'instagram';
              const draft = handlers.createDraft({
                pluginId,
                recipientName: String(args.recipientName || 'Recipient'),
                recipientTarget: String(args.recipientEmail || args.recipientPhone || args.recipientHandle || ''),
                subject: pluginId === 'gmail' ? String(args.subject || 'Message') : undefined,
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
      console.error('Failed to parse Gemini Live frame:', err);
    }
  });

  upstream.on('error', (err) => {
    sendToClient({ type: 'live:error', message: `Gemini Live upstream error: ${err.message}` });
  });

  upstream.on('close', (code, reason) => {
    const r = reason?.toString() || '';
    if (!setupReady && code !== 1000) {
      sendToClient({
        type: 'live:error',
        message: `Gemini Live closed during setup (code ${code}${r ? `: ${r}` : ''}). Check your API key and live model name (${cfg.geminiLiveModel}).`,
      });
    } else {
      sendToClient({ type: 'live:closed', code, reason: r });
    }
    if (clientWs.readyState === WebSocket.OPEN) clientWs.close();
  });

  clientWs.on('message', (raw) => {
    if (!setupReady || upstream.readyState !== WebSocket.OPEN) return;
    try {
      const msg = JSON.parse(raw.toString()) as { type: string; data?: string; text?: string };
      if (msg.type === 'audio' && msg.data) {
        upstream.send(
          JSON.stringify({
            realtimeInput: { audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' } },
          })
        );
      } else if (msg.type === 'text' && msg.text) {
        upstream.send(JSON.stringify({ realtimeInput: { text: msg.text } }));
      }
    } catch {
      // Ignore malformed frames
    }
  });

  clientWs.on('close', () => {
    if (upstream.readyState === WebSocket.OPEN || upstream.readyState === WebSocket.CONNECTING) {
      upstream.close();
    }
  });
}
