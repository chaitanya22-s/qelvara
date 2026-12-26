export interface AnalysisStep {
  stepNumber: number;
  title: string;
  explanation: string;
  keyTakeaway: string;
  snippet?: string;
}

export interface ProblemAnalysis {
  title: string;
  domain: string;
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  problemStatement: string;
  understanding: string;
  constraints: string[];
  rootFactors: string[];
  steps: AnalysisStep[];
  alternatives: { approach: string; pros: string; cons: string }[];
  complexityOrRisks: string;
  verificationChecklist: string[];
  finalAnswer: string;
}

export function buildLocalProblemAnalysis(prompt: string): ProblemAnalysis {
  const q = prompt.trim();
  const lower = q.toLowerCase();

  // Detect domain smartly so demo mode produces genuinely tailored, sharp analysis
  if (/two sum|array|hash|algorithm|leetcode|time complexity|sort|binary search|graph|dp|dynamic programming/.test(lower)) {
    return {
      title: 'Algorithmic Optimization & Step-by-Step Solution',
      domain: 'Algorithms & Data Structures',
      difficulty: 'Intermediate',
      problemStatement: q,
      understanding:
        'Identify the bottleneck in the naive brute-force solution, choose a data structure that trades a small amount of memory for dramatically faster lookups, and verify edge cases (duplicates, empty input, negative values).',
      constraints: [
        'Handle empty or minimal-length inputs without crashing.',
        'Avoid unnecessary nested loops that degrade to O(n²).',
        'Preserve correctness across duplicates and boundary values.',
      ],
      rootFactors: [
        'Repeated linear scanning causes quadratic time complexity.',
        'Storing already-seen state in a hash map or sorted window reduces lookup to O(1) or O(log n).',
        'Single-pass state maintenance simplifies invariants and minimizes bugs.',
      ],
      steps: [
        {
          stepNumber: 1,
          title: 'Define the Baseline (Brute Force)',
          explanation: 'Start by checking all candidate pairs or subproblems explicitly. This confirms your exact acceptance criteria and gives a reference oracle for small test cases.',
          keyTakeaway: 'Baseline is simple and exact, typically O(n²) time / O(1) space.',
        },
        {
          stepNumber: 2,
          title: 'Spot the Redundant Work',
          explanation: 'Ask: "What information am I re-computing on every iteration?" Usually you are scanning backward/forward to check whether a complement, target, or optimal prior state exists.',
          keyTakeaway: 'Eliminating repeated searches is where the speedup lives.',
        },
        {
          stepNumber: 3,
          title: 'Introduce a Hash Map / State Table',
          explanation: 'Keep a map from `value -> index` (or `state -> bestValue`). At each element `x`, compute the needed complement first, check if it already exists in the map, and only then insert `x`.',
          keyTakeaway: 'Checking before inserting prevents an element from matching itself.',
          snippet: `function solveWithMap(nums: number[], target: number): [number, number] | null {\n  const seen = new Map<number, number>();\n  for (let i = 0; i < nums.length; i++) {\n    const complement = target - nums[i];\n    if (seen.has(complement)) {\n      return [seen.get(complement)!, i];\n    }\n    seen.set(nums[i], i);\n  }\n  return null;\n}`,
        },
        {
          stepNumber: 4,
          title: 'Trace Edge Cases & Invariants',
          explanation: 'Dry-run on: (a) duplicate numbers (`[3, 3]`, target 6), (b) negative values (`[-3, 4, 3, 90]`, target 0), (c) no valid solution, and (d) large input sizes to confirm memory stays linear.',
          keyTakeaway: 'Explicit dry runs catch off-by-one and self-matching bugs early.',
        },
      ],
      alternatives: [
        {
          approach: 'Brute Force Nested Loop',
          pros: 'O(1) extra space, trivial to implement',
          cons: 'O(n²) time — times out on large inputs',
        },
        {
          approach: 'Sort + Two Pointers',
          pros: 'O(1)–O(n) space, works cleanly when values (not original indices) are needed',
          cons: 'O(n log n) time and alters original order',
        },
        {
          approach: 'Single-Pass Hash Map (Recommended)',
          pros: 'O(n) time, preserves original indices, handles duplicates cleanly',
          cons: 'O(n) auxiliary memory',
        },
      ],
      complexityOrRisks: 'Time Complexity: O(n) average | Space Complexity: O(n). Risk: watch integer overflow in strongly typed languages and hash collisions on adversarial keys.',
      verificationChecklist: [
        'Verified against duplicate values and negative numbers.',
        'Confirmed no element pairs with itself.',
        'Checked return shape when no match exists.',
        'Benchmarked behavior for n = 10⁵ elements.',
      ],
      finalAnswer: 'Use a single-pass Hash Map (check complement before insert) to reach O(n) time and O(n) space while preserving exact input indices.',
    };
  }

  if (/bug|error|crash|memory leak|latency|slow|timeout|500|exception|api|websocket|react|database|sql|query/.test(lower)) {
    return {
      title: 'Root-Cause Debugging & Resolution Plan',
      domain: 'Systems & Software Engineering',
      difficulty: 'Intermediate',
      problemStatement: q,
      understanding:
        'Isolate where the failure originates along the request/execution path (client → transport → service → data store), reproduce it deterministically, apply the smallest root-cause fix, and lock it in with telemetry and a regression test.',
      constraints: [
        'Avoid blind guesswork or masking symptoms with broad retries/catch-all blocks.',
        'Preserve uptime and rollback safety while rolling out the fix.',
        'Verify under realistic concurrency and payload sizes.',
      ],
      rootFactors: [
        'Unbounded resource growth, missing timeouts, or unindexed queries commonly drive latency/crashes.',
        'Silent state mismatches (stale cache, missing cleanup hook, race condition) cause intermittent bugs.',
        'Insufficient observability makes the symptom look random when the trigger is deterministic.',
      ],
      steps: [
        {
          stepNumber: 1,
          title: 'Reproduce & Capture Exact Evidence',
          explanation: 'Pin down the exact input, stack trace, HTTP/WS status code, timestamp, and environment where the issue fires. Reduce it to the smallest reproducible case.',
          keyTakeaway: 'A 10-line reproducer cuts debugging time by 80%.',
        },
        {
          stepNumber: 2,
          title: 'Bisect the Layer Boundary',
          explanation: 'Check timings and logs at each boundary: browser network tab → API handler → downstream query/external service. Measure p50/p95 latency and active handle/connection counts.',
          keyTakeaway: 'Prove which layer introduces the error before editing code.',
        },
        {
          stepNumber: 3,
          title: 'Apply the Minimal Root-Cause Fix',
          explanation: 'Fix the underlying defect — e.g. add explicit `AbortController` timeouts, clean up listeners/intervals in teardown hooks, parameterize/index the hot query, or serialize conflicting writes with an idempotency key.',
          keyTakeaway: 'Small, targeted fixes minimize blast radius and simplify review.',
        },
        {
          stepNumber: 4,
          title: 'Add Guardrails & Regression Coverage',
          explanation: 'Write an automated test asserting the broken scenario now passes. Add structured error logs and alert thresholds so the regression can never recur silently.',
          keyTakeaway: 'Turn every incident into permanent system resilience.',
        },
      ],
      alternatives: [
        {
          approach: 'Restart / Increase Memory Limit',
          pros: 'Fast temporary relief during an active outage',
          cons: 'Does not eliminate the leak or bug — failure returns',
        },
        {
          approach: 'Root-Cause Fix + Regression Test (Recommended)',
          pros: 'Permanently removes failure mode and protects future releases',
          cons: 'Requires focused diagnosis before deploying',
        },
      ],
      complexityOrRisks: 'Operational Risk: Low-to-Medium. Mitigate by shipping behind a feature flag or staged rollout and verifying p95 latency and error rate for 15–30 minutes post-deploy.',
      verificationChecklist: [
        'Deterministic reproduction fails before patch and passes after patch.',
        'All listeners, sockets, and timers properly disposed on unmount/close.',
        'Timeouts and explicit error boundaries protect downstream calls.',
        'Logs include correlation IDs without leaking secrets or PII.',
      ],
      finalAnswer: 'Isolate the failing layer with logs/metrics, ship the minimal root-cause fix (timeouts, cleanup, or query optimization), verify against the reproducer, and lock in a regression test.',
    };
  }

  if (/design|architecture|scale|microservice|system|product|launch|strategy|roadmap|budget|team|decision|plan/.test(lower)) {
    return {
      title: 'Structured Decision & Architecture Analysis',
      domain: 'System & Strategy Design',
      difficulty: 'Advanced',
      problemStatement: q,
      understanding:
        'Translate an open-ended requirement into measurable goals, clear trade-offs, and a phased execution blueprint so you can ship quickly without painting yourself into a corner.',
      constraints: [
        'Optimize for clarity, reversibility, and measurable milestones.',
        'Separate must-have v1 requirements from future scaling optimizations.',
        'Account for reliability, security, cost, and team bandwidth.',
      ],
      rootFactors: [
        'Premature complexity slows delivery more than missing scale on day one.',
        'Clear interfaces and boundaries let components evolve independently.',
        'Explicit success metrics prevent endless debate during implementation.',
      ],
      steps: [
        {
          stepNumber: 1,
          title: 'Clarify Scope & Success Metrics',
          explanation: 'Write down 3 concrete outcomes (e.g., target latency, active users, cost ceiling, delivery date) and explicitly list non-goals for phase 1.',
          keyTakeaway: 'Non-goals protect focus better than feature lists.',
        },
        {
          stepNumber: 2,
          title: 'Map Core Components & Data Flow',
          explanation: 'Sketch the simplest end-to-end flow: Input → Core Logic/Orchestrator → Persistence → Real-Time Notification/UI. Keep boundaries clean with strict typed contracts.',
          keyTakeaway: 'A modular monolith beats premature microservices until team size demands splitting.',
        },
        {
          stepNumber: 3,
          title: 'Evaluate Risks & Mitigations',
          explanation: 'Identify top failure modes (single points of failure, data loss, auth gaps, cost spikes) and assign each a lightweight safeguard (backups, rate limits, human confirmation gates, monitoring).',
          keyTakeaway: 'Design safe failure modes before optimizing happy-path speed.',
        },
        {
          stepNumber: 4,
          title: 'Sequence a Phased Rollout',
          explanation: 'Ship Phase 1 (vertical slice with real telemetry) → gather user signal → run Phase 2 (hardening, caching, horizontal scale) only where metrics justify it.',
          keyTakeaway: 'Real usage data outperforms speculative architecture every time.',
        },
      ],
      alternatives: [
        {
          approach: 'Big-Bang Full Architecture',
          pros: 'Looks complete on paper from day one',
          cons: 'High delivery delay and costly rework if assumptions shift',
        },
        {
          approach: 'Modular Vertical Slice + Phased Scale (Recommended)',
          pros: 'Fast time-to-value, clean interfaces, easy to evolve',
          cons: 'Requires discipline to keep internal boundaries crisp',
        },
      ],
      complexityOrRisks: 'Key risk is scope creep or under-specified ownership. Assign single owners per boundary and revisit architecture metrics after the first live milestone.',
      verificationChecklist: [
        'Quantifiable success metric defined for Phase 1.',
        'Top 3 failure modes paired with explicit mitigations.',
        'API/data contracts versioned and documented.',
        'Rollback path tested before launch.',
      ],
      finalAnswer: 'Define crisp Phase 1 metrics and non-goals, build a cleanly bounded modular slice with built-in safeguards, and scale components only where live telemetry proves a bottleneck.',
    };
  }

  // General universal step-by-step decomposition
  return {
    title: 'Step-by-Step Problem Analysis',
    domain: 'Analytical Reasoning',
    difficulty: 'Foundational',
    problemStatement: q,
    understanding: `Break down "${q.length > 140 ? q.slice(0, 140) + '…' : q}" into clear premises, unknowns, actionable steps, and a concrete verification check.`,
    constraints: [
      'Separate known facts from unverified assumptions.',
      'Solve one sub-problem at a time to prevent compounding errors.',
      'Validate the final answer directly against the original question.',
    ],
    rootFactors: [
      'Most difficult questions become straightforward once restated in smaller, concrete parts.',
      'Identifying the hidden constraint or key variable early clarifies the best method.',
      'Sanity-checking units, edge cases, or real-world feasibility catches mistakes immediately.',
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Restate the Goal & List Knowns',
        explanation: 'Extract the exact target outcome from the prompt alongside every given fact, number, or boundary condition. Note any missing context you need to assume explicitly.',
        keyTakeaway: 'Clear framing prevents answering the wrong question.',
      },
      {
        stepNumber: 2,
        title: 'Break Into Independent Sub-Problems',
        explanation: 'Divide the core question into 2–3 smaller logical milestones ordered by dependency so each output cleanly feeds the next step.',
        keyTakeaway: 'Small sub-steps are easier to verify and easier to explain.',
      },
      {
        stepNumber: 3,
        title: 'Execute & Justify Each Step',
        explanation: 'Work through each milestone methodically, stating the rule, formula, or reasoning used so anyone reviewing can follow the chain without leaps.',
        keyTakeaway: 'Show the "why" alongside the "what".',
      },
      {
        stepNumber: 4,
        title: 'Sanity-Check & Synthesize',
        explanation: 'Plug your result back into the original statement, check extreme/boundary cases, and present a concise summary followed by recommended next actions.',
        keyTakeaway: 'A verified answer is twice as trustworthy — ask follow-ups anytime or add a Gemini API key in Settings for live deep model reasoning.',
      },
    ],
    alternatives: [
      {
        approach: 'Direct First-Principles Breakdown (Recommended)',
        pros: 'Transparent, auditable, and works on any topic',
        cons: 'Takes one extra minute of framing up front',
      },
      {
        approach: 'Analogy / Pattern Matching',
        pros: 'Fast when solving a familiar textbook case',
        cons: 'Can miss subtle differences in the current problem',
      },
    ],
    complexityOrRisks: 'Main risk is unstated assumptions changing the conclusion. Re-check assumptions whenever new constraints emerge (tip: add your `GEMINI_API_KEY` in Settings for live Gemini-powered custom solving).',
    verificationChecklist: [
      'Every premise from the prompt is accounted for.',
      'No logical gap exists between consecutive steps.',
      'Result makes intuitive sense at boundary values.',
      'Next actionable step is clear.',
    ],
    finalAnswer: 'Frame the exact target, split the question into dependent sub-steps, solve each with explicit justification, and sanity-check the result against the original constraints. Connect a live Gemini API key in Settings for bespoke, real-time Gemini reasoning on exact domain calculations or code.',
  };
}
