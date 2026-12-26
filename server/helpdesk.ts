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

export const DEFAULT_HELPDESK_KB: KbArticle[] = [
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
      'Need a formal leave request or balance correction? Ask "Create a leave ticket for [dates]".',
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
      'Payslips & Tax Statements: Portal -> Payroll -> Statements -> Download PDF.',
      'Tax Declarations: Update investments & proofs before the 15th of each month to reflect in that cycle.',
      'Expense Reimbursements: Upload receipts by the 20th; approved claims settle with the next payroll run.',
      'Discrepancies or bank account updates: Raise a high-priority Payroll ticket directly to HR/Finance.',
    ],
    keywords: ['salary', 'payroll', 'payslip', 'paycheck', 'stipend', 'bonus', 'tax', 'hra', 'reimbursement', 'bank', 'ctc', 'deduction', 'pay date', 'compensation'],
    slaNote: 'Payroll team resolves payout discrepancies within 1 business day.',
  },
  {
    id: 'kb-wifi',
    category: 'IT',
    topic: 'WiFi',
    title: 'Office WiFi, Guest Network & Troubleshooting',
    summary: 'Corporate laptops connect to the enterprise WPA3 802.1X network using SSO credentials. Visitors use the rotating guest network.',
    steps: [
      'Corporate WiFi: Select your corporate SSID and sign in with your work SSO email & password.',
      'Guest WiFi: Connect to the guest SSID and request a 24-hour rotating pass from IT or Reception.',
      'Quick Fix if dropping: Forget network -> toggle WiFi off for 10s -> reconnect -> flush DNS (`ipconfig /flushdns` on Windows or `sudo dscacheutil -flushcache` on macOS).',
      'Offline or weak signal in a specific room? Log an IT WiFi ticket with your floor/room number.',
    ],
    keywords: ['wifi', 'wi-fi', 'internet', 'network', 'wireless', 'ssid', 'guest', 'connection', 'disconnect', 'slow internet', 'ethernet', 'lan'],
    slaNote: 'IT Network Ops responds within 2 hours for connectivity outages.',
  },
  {
    id: 'kb-password',
    category: 'IT',
    topic: 'Password',
    title: 'Password Reset, Account Lockout, SSO & MFA Recovery',
    summary: 'Use your Self-Service Identity Portal to reset expired passwords or clear lockouts. Accounts lock for 15 minutes after 5 failed attempts.',
    steps: [
      'Self-Service Reset: Open your company identity portal -> verify via Authenticator push or backup SMS -> choose a 14+ character passphrase.',
      'Locked Out? Wait 15 minutes or request an instant unlock via an urgent IT Helpdesk ticket.',
      'Lost MFA Device? Request a temporary MFA bypass token verified by your manager.',
      'After reset: Re-authenticate email, chat, and VPN to avoid repeated lockout loops.',
    ],
    keywords: ['password', 'reset', 'forgot', 'locked', 'lockout', 'mfa', '2fa', 'authenticator', 'sso', 'login', 'sign in', 'credentials', 'otp', 'passphrase'],
    slaNote: 'Urgent lockout tickets are handled within 30 minutes.',
  },
  {
    id: 'kb-vpn',
    category: 'IT',
    topic: 'VPN',
    title: 'Remote VPN Access',
    summary: 'Remote staff connect via the enterprise WireGuard VPN client using SSO + MFA.',
    steps: [
      'Open the WireGuard client and select the nearest regional gateway.',
      'Re-authenticate via SSO whenever the 12-hour tunnel token expires.',
      'Verify split-tunnel routes are enabled if internal services stall.',
    ],
    keywords: ['vpn', 'remote access', 'wireguard', 'tunnel', 'internal network', 'gateway'],
    slaNote: 'IT responds within 2 hours.',
  },
  {
    id: 'kb-hardware',
    category: 'IT',
    topic: 'Hardware',
    title: 'Laptops, Monitors, Peripherals & Repairs',
    summary: 'Request accessories or warranty swaps for damaged hardware via IT tickets.',
    steps: [
      'Include your device asset tag and shipping address if remote.',
      'Defective batteries or keyboards qualify for loaner hardware during repairs.',
    ],
    keywords: ['laptop', 'macbook', 'monitor', 'keyboard', 'mouse', 'charger', 'headset', 'hardware', 'repair', 'broken', 'dock'],
    slaNote: 'Hardware requests fulfilled in 2 business days.',
  },
  {
    id: 'kb-benefits',
    category: 'HR',
    topic: 'Benefits',
    title: 'Health Insurance, Wellness Stipend & Learning Budget',
    summary: 'Manage group medical cards, wellness claims, and annual learning reimbursements through HR.',
    steps: [
      'Download e-health cards via Portal -> Benefits -> Insurance.',
      'Submit course, book, or conference receipts under Learning Budget.',
      'Raise an HR Benefits ticket for dependent additions or claim escalations.',
    ],
    keywords: ['insurance', 'health', 'medical', 'benefits', 'wellness', 'gym', 'learning', 'course', 'stipend', 'dependent'],
    slaNote: 'HR Benefits team responds within 1 business day.',
  },
];

export function searchKbArticles(articles: KbArticle[], query: string): KbArticle[] {
  const q = query.toLowerCase();
  const scored = articles
    .map((article) => {
      let score = 0;
      for (const kw of article.keywords) {
        if (q.includes(kw.toLowerCase())) score += kw.length > 4 ? 3 : 2;
      }
      if (q.includes(article.topic.toLowerCase())) score += 4;
      if (q.includes(article.title.toLowerCase())) score += 5;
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

  const assignee = category === 'HR' ? 'HR Desk' : 'IT Helpdesk';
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
