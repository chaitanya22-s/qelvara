export type TicketCategory = 'HR' | 'IT';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface HelpdeskTicket {
  id: string;
  title: string;
  description: string;
  category: TicketCategory;
  topic: 'Leave' | 'Salary' | 'WiFi' | 'Password' | 'VPN' | 'Hardware' | 'Benefits' | 'Other';
  priority: TicketPriority;
  status: TicketStatus;
  requester: string;
  assignee: string;
  slaTarget: string;
  createdAt: string;
  updatedAt: string;
}

export interface KbArticle {
  id: string;
  category: TicketCategory;
  topic: HelpdeskTicket['topic'];
  title: string;
  summary: string;
  steps: string[];
  keywords: string[];
  slaNote: string;
}

export const HELPDESK_KB: KbArticle[] = [
  {
    id: 'kb-leave',
    category: 'HR',
    topic: 'Leave',
    title: 'Leave Balance, Casual/Sick Leave & Approval Policy',
    summary: 'Full-time employees receive 18 Annual (Earned) Leaves, 10 Sick Leaves, and 6 Casual Leaves per calendar year (pro-rated for joiners). Up to 12 unused Annual Leaves carry forward.',
    steps: [
      'Annual / Earned Leave: Submit at least 3 working days ahead for requests under 5 days (14 days ahead for extended leave).',
      'Sick Leave: Notify your manager before 10:00 AM; medical note required for 3+ consecutive days.',
      'Casual Leave: Max 2 consecutive days; subject to team coverage.',
      'Parental Leave: 26 weeks primary caregiver, 4 weeks secondary caregiver at full pay.',
      'Want me to file a formal leave request or balance correction ticket? Just ask "Create a leave ticket for [dates]".',
    ],
    keywords: ['leave', 'vacation', 'pto', 'sick', 'casual', 'holiday', 'time off', 'maternity', 'paternity', 'carry forward', 'balance'],
    slaNote: 'HR Leave Desk responds within 4 business hours.',
  },
  {
    id: 'kb-salary',
    category: 'HR',
    topic: 'Salary',
    title: 'Payroll Schedule, Payslips, Tax & Reimbursements',
    summary: 'Salaries are disbursed on the last working day of each month via direct bank deposit. Payslips unlock on the 28th inside the Employee Portal.',
    steps: [
      'Pay Date: Last business day of every month (if it falls on a weekend/holiday, payout moves to the prior Friday).',
      'Payslips & Form 16: Portal → Payroll → Statements → Download PDF.',
      'Tax Declarations: Update investments & HRA proofs before the 15th of each month to reflect in that cycle.',
      'Expense Reimbursements: Upload receipts by the 20th; approved claims settle with the next payroll run.',
      'Discrepancies or bank account updates: I can raise a high-priority Payroll ticket directly to Finance/HR.',
    ],
    keywords: ['salary', 'payroll', 'payslip', 'paycheck', 'stipend', 'bonus', 'tax', 'hra', 'reimbursement', 'bank', 'ctc', 'deduction', 'pay date', 'compensation'],
    slaNote: 'Payroll team resolves payout discrepancies within 1 business day.',
  },
  {
    id: 'kb-wifi',
    category: 'IT',
    topic: 'WiFi',
    title: 'Office WiFi (QELVARA-CORP), Guest Network & Troubleshooting',
    summary: 'Corporate laptops connect automatically to QELVARA-CORP (WPA3-Enterprise, 802.1X). Visitors use QELVARA-GUEST with a 24-hour rotating pass.',
    steps: [
      'Corporate WiFi: Select `QELVARA-CORP` → authenticate with your work SSO email & password (no shared passphrase).',
      'Guest WiFi: Connect to `QELVARA-GUEST` → request a 24-hour guest PIN from Reception or IT Helpdesk.',
      'Quick Fix if dropping: Forget network → toggle WiFi off for 10s → reconnect → flush DNS (`ipconfig /flushdns` on Windows or `sudo dscacheutil -flushcache` on macOS).',
      'Certificate prompt: Trust `corp-radius.qelvara.io` only (never accept unknown CA prompts).',
      'Still offline or poor signal in a meeting room? Ask me to log an IT WiFi ticket with your floor/room number.',
    ],
    keywords: ['wifi', 'wi-fi', 'internet', 'network', 'wireless', 'ssid', 'guest', 'connection', 'disconnect', 'slow internet', 'ethernet', 'lan'],
    slaNote: 'IT Network Ops responds within 2 hours for connectivity outages.',
  },
  {
    id: 'kb-password',
    category: 'IT',
    topic: 'Password',
    title: 'Password Reset, Account Lockout, SSO & MFA Recovery',
    summary: 'Use the Self-Service Identity Portal to reset expired passwords or clear lockouts in under 2 minutes. Accounts lock for 15 minutes after 5 failed attempts.',
    steps: [
      'Self-Service Reset: Open `https://id.qelvara.io/reset` → verify via Authenticator push or backup SMS → choose a 14+ character passphrase.',
      'Locked Out? Wait 15 minutes or request an instant unlock via IT Helpdesk ticket (urgent priority).',
      'Lost MFA Device? Do not share credentials — request a temporary 8-hour MFA bypass token verified by your manager.',
      'Password Policy: Minimum 14 characters, no reuse of last 12 passwords, rotated annually or immediately on breach alert.',
      'After reset: Re-authenticate Outlook, Slack, and VPN to prevent repeated lockout loops.',
    ],
    keywords: ['password', 'reset', 'forgot', 'locked', 'lockout', 'mfa', '2fa', 'authenticator', 'sso', 'login', 'sign in', 'credentials', 'otp', 'passphrase'],
    slaNote: 'Urgent lockout tickets are handled within 30 minutes.',
  },
  {
    id: 'kb-vpn',
    category: 'IT',
    topic: 'VPN',
    title: 'Remote VPN Access (WireGuard Enterprise)',
    summary: 'Remote engineers and staff connect via the QELVARA WireGuard client using SSO + hardware/app MFA.',
    steps: [
      'Open the WireGuard Enterprise client → select nearest gateway (`in-blr-01`, `eu-fra-01`, or `us-sfo-01`).',
      'Sign in via SSO whenever the 12-hour tunnel token expires.',
      'If internal docs load but git fails, verify split-tunnel routes are enabled under Settings → Advanced.',
    ],
    keywords: ['vpn', 'remote access', 'wireguard', 'tunnel', 'internal network', 'gateway'],
    slaNote: 'IT responds within 2 hours.',
  },
  {
    id: 'kb-hardware',
    category: 'IT',
    topic: 'Hardware',
    title: 'Laptops, Monitors, Peripherals & Repairs',
    summary: 'Request accessories (USB-C dock, 4K monitor, headset) or warranty swaps for damaged hardware.',
    steps: [
      'Standard accessories under $250 are pre-approved by IT within 2 business days.',
      'Defective laptop batteries or keyboards qualify for a loaner unit the same day while repairs run.',
      'Create an IT Hardware ticket with your asset tag (`QLV-XXXX`) and shipping address if remote.',
    ],
    keywords: ['laptop', 'macbook', 'monitor', 'keyboard', 'mouse', 'charger', 'headset', 'hardware', 'repair', 'broken', 'dock'],
    slaNote: 'Hardware requests fulfilled in 2 business days.',
  },
  {
    id: 'kb-benefits',
    category: 'HR',
    topic: 'Benefits',
    title: 'Health Insurance, Wellness Stipend & Learning Budget',
    summary: 'Group medical cover includes spouse + children + 2 parents. Annual learning budget is $1,500; wellness stipend is $75/month.',
    steps: [
      'Download e-health cards via Portal → Benefits → Insurance.',
      'Submit Udemy/conference/book receipts under Learning Budget for 100% reimbursement (with manager sign-off above $500).',
      'Wellness stipend covers gym, ergonomic chair, or mental health sessions.',
    ],
    keywords: ['insurance', 'health', 'medical', 'benefits', 'wellness', 'gym', 'learning', 'course', 'stipend', 'dependent'],
    slaNote: 'HR Benefits team responds within 1 business day.',
  },
];

export const DEFAULT_TICKETS: HelpdeskTicket[] = [
  {
    id: 'QLV-1042',
    title: 'Conference room 3B WiFi drops every 10 minutes',
    description: 'Multiple engineers experiencing intermittent disconnects on QELVARA-CORP near the west glass wall during standup.',
    category: 'IT',
    topic: 'WiFi',
    priority: 'high',
    status: 'in_progress',
    requester: 'Meera Iyer',
    assignee: 'Kabir Rao',
    slaTarget: 'Today, 4:30 PM',
    createdAt: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 22).toISOString(),
  },
  {
    id: 'QLV-1041',
    title: 'Annual leave carry-forward balance mismatch',
    description: 'Dashboard displays 7 carried-forward days instead of 10 from last year after the January reset.',
    category: 'HR',
    topic: 'Leave',
    priority: 'medium',
    status: 'open',
    requester: 'Arjun Nair',
    assignee: 'Ananya Verma',
    slaTarget: 'Tomorrow, 11:00 AM',
    createdAt: new Date(Date.now() - 1000 * 60 * 210).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 210).toISOString(),
  },
  {
    id: 'QLV-1040',
    title: 'SSO account locked after password rotation',
    description: 'Unable to log into email or Slack after rotating password on mobile; authenticator push loops.',
    category: 'IT',
    topic: 'Password',
    priority: 'urgent',
    status: 'resolved',
    requester: 'Rohan Mehta',
    assignee: 'Kabir Rao',
    slaTarget: 'Resolved in 18m',
    createdAt: new Date(Date.now() - 1000 * 60 * 390).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 310).toISOString(),
  },
  {
    id: 'QLV-1039',
    title: 'Confirm December payslip tax deduction breakdown',
    description: 'Requesting itemized HRA exemption calculation reflected on the latest monthly statement.',
    category: 'HR',
    topic: 'Salary',
    priority: 'low',
    status: 'open',
    requester: 'Priya Sharma',
    assignee: 'Ananya Verma',
    slaTarget: 'In 1 business day',
    createdAt: new Date(Date.now() - 1000 * 60 * 620).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 620).toISOString(),
  },
];

export function searchKb(query: string): KbArticle[] {
  const q = query.toLowerCase();
  const scored = HELPDESK_KB.map((article) => {
    let score = 0;
    for (const kw of article.keywords) {
      if (q.includes(kw)) score += kw.length > 4 ? 3 : 2;
    }
    if (q.includes(article.topic.toLowerCase())) score += 4;
    if (q.includes(article.category.toLowerCase())) score += 1;
    return { article, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 2).map((entry) => entry.article);
}

export function inferTicketMetadata(text: string): {
  category: TicketCategory;
  topic: HelpdeskTicket['topic'];
  priority: TicketPriority;
  assignee: string;
  slaTarget: string;
} {
  const q = text.toLowerCase();
  let topic: HelpdeskTicket['topic'] = 'Other';
  let category: TicketCategory = 'IT';

  if (/leave|vacation|pto|sick|casual|holiday|time off/.test(q)) {
    topic = 'Leave';
    category = 'HR';
  } else if (/salary|payroll|payslip|paycheck|tax|reimbursement|bonus|ctc|deduction/.test(q)) {
    topic = 'Salary';
    category = 'HR';
  } else if (/benefit|insurance|medical|wellness|gym|learning|stipend/.test(q)) {
    topic = 'Benefits';
    category = 'HR';
  } else if (/wifi|wi-fi|internet|network|ssid|guest wifi|wireless/.test(q)) {
    topic = 'WiFi';
    category = 'IT';
  } else if (/password|locked|lockout|mfa|2fa|sso|reset|otp|login/.test(q)) {
    topic = 'Password';
    category = 'IT';
  } else if (/vpn|wireguard|tunnel|remote/.test(q)) {
    topic = 'VPN';
    category = 'IT';
  } else if (/laptop|macbook|monitor|keyboard|mouse|charger|headset|hardware/.test(q)) {
    topic = 'Hardware';
    category = 'IT';
  }

  let priority: TicketPriority = 'medium';
  if (/urgent|asap|emergency|locked out|cannot login|down|outage|critical/.test(q)) {
    priority = 'urgent';
  } else if (/high|important|blocking|broken|missing pay|wrong salary/.test(q)) {
    priority = 'high';
  } else if (/low|question|clarify|whenever|info/.test(q)) {
    priority = 'low';
  }

  const assignee = category === 'HR' ? 'Ananya Verma' : 'Kabir Rao';
  const slaTarget =
    priority === 'urgent'
      ? 'Within 30 mins'
      : priority === 'high'
        ? 'Within 2 hours'
        : priority === 'medium'
          ? 'Within 4 hours'
          : 'Next business day';

  return { category, topic, priority, assignee, slaTarget };
}
