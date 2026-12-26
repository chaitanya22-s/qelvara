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
    <div className="animate-in-soft my-4 overflow-hidden rounded-2xl border border-[#6B587C] bg-[#362E3E]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#6B587C]/50 bg-[#2C2830]/60 px-6 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F3BF4C]">
              <Sparkles className="h-3.5 w-3.5" />
              Structured Problem Analysis
            </span>
            <span className="rounded-md border border-[#6B587C]/70 bg-[#362E3E] px-2.5 py-0.5 text-[10.5px] font-medium text-[#C8C0D0]">
              {analysis.domain}
            </span>
            <span className="rounded-md border border-[#6B587C] bg-[#2C2830] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#F7F5F9]">
              {analysis.difficulty}
            </span>
          </div>
          <h4 className="mt-2 font-display text-lg font-semibold text-[#F7F5F9]">{analysis.title}</h4>
        </div>
        <button
          onClick={copySummary}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#6B587C] bg-[#2C2830] px-3.5 py-2 text-xs font-medium text-[#F7F5F9] transition hover:border-[#F3BF4C] hover:text-[#F3BF4C]"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-[#F3BF4C]" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy Plan'}
        </button>
      </div>

      <div className="space-y-5 p-6">
        <div className="rounded-xl border border-[#6B587C]/55 bg-[#2C2830] p-4">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#C8C0D0]">
            Understanding the Problem
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#F7F5F9]">{analysis.understanding}</p>
          {analysis.constraints.length > 0 && (
            <div className="mt-3.5 flex flex-wrap gap-2">
              {analysis.constraints.map((c, idx) => (
                <span
                  key={idx}
                  className="rounded-lg border border-[#6B587C]/55 bg-[#362E3E] px-3 py-1 text-[11px] text-[#C8C0D0]"
                >
                  {c}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#F3BF4C]">
            Step-by-Step Solution ({analysis.steps.length} steps)
          </p>
          {analysis.steps.map((step) => {
            const open = expandedSteps.has(step.stepNumber);
            return (
              <div
                key={step.stepNumber}
                className="overflow-hidden rounded-xl border border-[#6B587C]/60 bg-[#2C2830]/75 transition hover:border-[#F3BF4C]/70"
              >
                <button
                  onClick={() => toggleStep(step.stepNumber)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#F3BF4C] font-mono text-xs font-bold text-[#231F27]">
                      {step.stepNumber}
                    </span>
                    <span className="truncate font-medium text-sm text-[#F7F5F9]">{step.title}</span>
                  </div>
                  {open ? (
                    <ChevronDown className="h-4 w-4 shrink-0 text-[#C8C0D0]" />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#C8C0D0]" />
                  )}
                </button>
                {open && (
                  <div className="space-y-3 border-t border-[#6B587C]/40 px-4 py-4 text-sm text-[#F7F5F9]/95">
                    <p className="leading-relaxed">{step.explanation}</p>
                    {step.snippet && (
                      <pre className="overflow-x-auto rounded-lg border border-[#6B587C]/55 bg-[#231F27] p-3.5 font-mono text-xs leading-relaxed text-[#F7F5F9]">
                        <code>{step.snippet}</code>
                      </pre>
                    )}
                    <div className="flex items-start gap-2.5 rounded-lg border border-[#F3BF4C]/40 bg-[#F3BF4C]/10 px-3.5 py-2.5 text-xs text-[#F7F5F9]">
                      <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F3BF4C]" />
                      <span>
                        <strong className="font-semibold text-[#F3BF4C]">Takeaway:</strong> {step.keyTakeaway}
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
            <p className="mb-2.5 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#C8C0D0]">
              <Scale className="h-3.5 w-3.5 text-[#F3BF4C]" />
              Approaches &amp; Trade-Offs
            </p>
            <div className="overflow-x-auto rounded-xl border border-[#6B587C]/60">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#231F27] text-[#C8C0D0]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Approach</th>
                    <th className="px-4 py-2.5 font-semibold text-[#F3BF4C]">Pros</th>
                    <th className="px-4 py-2.5 font-semibold text-[#C8C0D0]">Cons</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#6B587C]/35 bg-[#2C2830]">
                  {analysis.alternatives.map((alt, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-3 font-medium text-[#F7F5F9]">{alt.approach}</td>
                      <td className="px-4 py-3 text-[#F7F5F9]/90">{alt.pros}</td>
                      <td className="px-4 py-3 text-[#C8C0D0]">{alt.cons}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#6B587C]/55 bg-[#2C2830] p-4">
            <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#F3BF4C]">
              <ShieldAlert className="h-3.5 w-3.5" />
              Complexity &amp; Risks
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#C8C0D0]">{analysis.complexityOrRisks}</p>
          </div>
          <div className="rounded-xl border border-[#6B587C]/55 bg-[#2C2830] p-4">
            <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#F3BF4C]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Verification Checklist
            </p>
            <ul className="mt-2 space-y-1.5 text-xs text-[#C8C0D0]">
              {analysis.verificationChecklist.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F3BF4C]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-xl border border-[#F3BF4C] bg-[#2C2830] px-5 py-4">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#F3BF4C]">Final Answer</p>
          <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#F7F5F9]">{analysis.finalAnswer}</p>
        </div>
      </div>
    </div>
  );
}
