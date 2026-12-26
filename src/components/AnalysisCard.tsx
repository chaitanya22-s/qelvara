import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Lightbulb,
  Scale,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { ProblemAnalysis } from '../types';

export function AnalysisCard({ analysis }: { analysis: ProblemAnalysis }) {
  const [expandedSteps, setExpandedSteps] = useState<Set<number>>(
    () => new Set(analysis.steps.map((s) => s.stepNumber))
  );
  const [copied, setCopied] = useState(false);

  const toggleStep = (num: number) => {
    setExpandedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(num)) next.delete(num);
      else next.add(num);
      return next;
    });
  };

  const copySummary = () => {
    const text = [
      `# ${analysis.title} (${analysis.domain})`,
      `Understanding: ${analysis.understanding}`,
      '',
      ...analysis.steps.map((s) => `Step ${s.stepNumber}: ${s.title}\n${s.explanation}\nKey takeaway: ${s.keyTakeaway}`),
      '',
      `Bottom Line: ${analysis.finalAnswer}`,
    ].join('\n');
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="cream-card animate-in-soft my-4 overflow-hidden rounded-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7DACB] bg-[#F5ECE0]/70 px-6 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#35251C]">
              <Sparkles className="h-3.5 w-3.5" />
              Problem Analysis
            </span>
            <span className="rounded-full bg-[#FFFBF2] px-2.5 py-0.5 text-[10.5px] font-medium text-[#665043] border border-[#E7DACB]">
              {analysis.domain}
            </span>
            <span className="rounded-full bg-[#35251C] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#FFFBF2]">
              {analysis.difficulty}
            </span>
          </div>
          <h4 className="mt-1.5 font-display text-lg font-semibold text-[#35251C]">{analysis.title}</h4>
        </div>
        <button
          onClick={copySummary}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DACB] bg-[#FFFBF2] px-3.5 py-1.5 text-xs font-medium text-[#35251C] transition hover:border-[#B59F8E]"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy Plan'}
        </button>
      </div>

      <div className="space-y-5 p-6">
        <div className="rounded-2xl border border-[#E7DACB] bg-[#FFF6E8] p-4">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#665043]">
            Understanding the Problem
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-[#35251C]">{analysis.understanding}</p>
          {analysis.constraints.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {analysis.constraints.map((c, idx) => (
                <span key={idx} className="rounded-full border border-[#E7DACB] bg-[#FFFBF2] px-3 py-1 text-[11px] text-[#665043]">
                  {c}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#665043]">
            Step-by-Step Solution ({analysis.steps.length} steps)
          </p>
          {analysis.steps.map((step) => {
            const open = expandedSteps.has(step.stepNumber);
            return (
              <div key={step.stepNumber} className="overflow-hidden rounded-2xl border border-[#E7DACB] bg-[#FFF6E8]/60">
                <button
                  onClick={() => toggleStep(step.stepNumber)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#35251C] font-mono text-xs font-semibold text-[#FFFBF2]">
                      {step.stepNumber}
                    </span>
                    <span className="truncate font-semibold text-sm text-[#35251C]">{step.title}</span>
                  </div>
                  {open ? <ChevronDown className="h-4 w-4 text-[#665043]" /> : <ChevronRight className="h-4 w-4 text-[#665043]" />}
                </button>
                {open && (
                  <div className="space-y-3 border-t border-[#E7DACB] bg-[#FFFBF2] px-4 py-4 text-sm text-[#35251C]">
                    <p className="leading-relaxed">{step.explanation}</p>
                    {step.snippet && (
                      <pre className="overflow-x-auto rounded-xl bg-[#35251C] p-3.5 font-mono text-xs leading-relaxed text-[#FFFBF2]">
                        <code>{step.snippet}</code>
                      </pre>
                    )}
                    <div className="flex items-start gap-2 rounded-xl bg-[#F5ECE0] px-3.5 py-2.5 text-xs text-[#35251C]">
                      <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#35251C]" />
                      <span>
                        <strong className="font-semibold">Takeaway:</strong> {step.keyTakeaway}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {analysis.alternatives.length > 0 && (
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#665043]">
              <Scale className="h-3.5 w-3.5 text-[#35251C]" />
              Approaches &amp; Trade-Offs
            </p>
            <div className="overflow-x-auto rounded-2xl border border-[#E7DACB]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F5ECE0] text-[#35251C]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Approach</th>
                    <th className="px-4 py-2.5 font-semibold">Pros</th>
                    <th className="px-4 py-2.5 font-semibold text-[#665043]">Cons</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7DACB] bg-[#FFFBF2]">
                  {analysis.alternatives.map((alt, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-3 font-semibold text-[#35251C]">{alt.approach}</td>
                      <td className="px-4 py-3 text-[#35251C]">{alt.pros}</td>
                      <td className="px-4 py-3 text-[#665043]">{alt.cons}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#E7DACB] bg-[#FFF6E8] p-4">
            <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#35251C]">
              <ShieldAlert className="h-3.5 w-3.5" /> Complexity &amp; Risks
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#665043]">{analysis.complexityOrRisks}</p>
          </div>
          <div className="rounded-2xl border border-[#E7DACB] bg-[#FFF6E8] p-4">
            <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#35251C]">
              <CheckCircle2 className="h-3.5 w-3.5" /> Verification
            </p>
            <ul className="mt-1.5 space-y-1.5 text-xs text-[#665043]">
              {analysis.verificationChecklist.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#35251C]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-2xl bg-[#35251C] px-5 py-4 text-[#FFFBF2]">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#FFF6E8]/75">Final Answer</p>
          <p className="mt-1 text-sm font-medium leading-relaxed">{analysis.finalAnswer}</p>
        </div>
      </div>
    </div>
  );
}
