import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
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

  const difficultyTone =
    analysis.difficulty === 'Advanced'
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
      : analysis.difficulty === 'Intermediate'
        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';

  return (
    <div className="animate-in-soft my-3 overflow-hidden rounded-2xl border border-cyan-500/25 bg-[#0b111e]/95 shadow-lg shadow-black/30">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-gradient-to-r from-cyan-500/10 via-transparent to-amber-500/8 px-4 py-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              Structured Problem Analysis
            </span>
            <span className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[10.5px] font-medium text-slate-300">
              {analysis.domain}
            </span>
            <span className={`rounded-md border px-2 py-0.5 text-[10.5px] font-semibold ${difficultyTone}`}>
              {analysis.difficulty}
            </span>
          </div>
          <h4 className="mt-1 font-display text-base font-semibold text-white">{analysis.title}</h4>
        </div>
        <button
          onClick={copySummary}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-200"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy Plan'}
        </button>
      </div>

      <div className="space-y-4 p-4">
        {/* Understanding + Constraints */}
        <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Understanding the Problem</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-200">{analysis.understanding}</p>
          {analysis.constraints.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {analysis.constraints.map((c, idx) => (
                <span
                  key={idx}
                  className="rounded-lg border border-slate-700/70 bg-slate-900/70 px-2.5 py-1 text-[11px] text-slate-300"
                >
                  {c}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Step-by-step accordion */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/90">
            Step-by-Step Solution ({analysis.steps.length} steps)
          </p>
          {analysis.steps.map((step) => {
            const open = expandedSteps.has(step.stepNumber);
            return (
              <div
                key={step.stepNumber}
                className="overflow-hidden rounded-xl border border-slate-800/90 bg-slate-900/45 transition hover:border-cyan-500/30"
              >
                <button
                  onClick={() => toggleStep(step.stepNumber)}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500/25 to-amber-500/20 font-mono text-xs font-bold text-cyan-200 border border-cyan-500/30">
                      {step.stepNumber}
                    </span>
                    <span className="truncate font-medium text-sm text-white">{step.title}</span>
                  </div>
                  {open ? (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                  )}
                </button>
                {open && (
                  <div className="space-y-2.5 border-t border-slate-800/70 px-3.5 py-3 text-sm text-slate-300">
                    <p className="leading-relaxed">{step.explanation}</p>
                    {step.snippet && (
                      <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-[#05070c] p-3 font-mono text-xs leading-relaxed text-cyan-100">
                        <code>{step.snippet}</code>
                      </pre>
                    )}
                    <div className="flex items-start gap-2 rounded-lg bg-amber-500/8 border border-amber-500/20 px-3 py-2 text-xs text-amber-200">
                      <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span>
                        <strong className="font-semibold">Key Takeaway:</strong> {step.keyTakeaway}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Alternatives / Trade-offs */}
        {analysis.alternatives.length > 0 && (
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Scale className="h-3.5 w-3.5 text-cyan-400" />
              Approaches &amp; Trade-Offs
            </p>
            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/90 text-slate-400">
                  <tr>
                    <th className="px-3 py-2 font-medium">Approach</th>
                    <th className="px-3 py-2 font-medium text-emerald-300/90">Pros</th>
                    <th className="px-3 py-2 font-medium text-rose-300/90">Cons</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 bg-[#070b14]">
                  {analysis.alternatives.map((alt, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-medium text-white">{alt.approach}</td>
                      <td className="px-3 py-2 text-slate-300">{alt.pros}</td>
                      <td className="px-3 py-2 text-slate-400">{alt.cons}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Complexity & Checklist */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-rose-300/90">
              <ShieldAlert className="h-3.5 w-3.5" />
              Complexity &amp; Risks
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{analysis.complexityOrRisks}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300/90">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Verification Checklist
            </p>
            <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
              {analysis.verificationChecklist.map((item, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Line Boon */}
        <div className="rounded-xl border border-amber-400/35 bg-gradient-to-r from-amber-500/12 via-cyan-500/10 to-transparent px-4 py-3">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-amber-300">Final Answer</p>
          <p className="mt-1 text-sm font-medium leading-relaxed text-white">{analysis.finalAnswer}</p>
        </div>
      </div>
    </div>
  );
}
