import type { MessageChannel, ScanMode } from '../shared/types.ts';

export interface ScanPreset {
  id: string;
  label: string;
  mode: ScanMode;
  channel?: MessageChannel;
  content: string;
}

export interface ScamGuideTopic {
  id: string;
  title: string;
  channel: string;
  summary: string;
  warningSigns: string[];
  safeHabit: string;
  exampleMode: ScanMode;
  exampleChannel?: MessageChannel;
  exampleContent: string;
}

export const SCAN_PRESETS: ScanPreset[] = [
  {
    id: 'preset-bank-sms',
    label: 'Bank freeze SMS',
    mode: 'message',
    channel: 'sms',
    content:
      'ALERT: Unusual activity detected on your checking account. Your card has been temporarily blocked. Confirm your identity and OTP within 2 hours to restore access: http://secure-verify-bankalert.top/login',
  },
  {
    id: 'preset-p2p-refund',
    label: 'P2P reversal trap',
    mode: 'message',
    channel: 'payment_request',
    content:
      'Hi, I accidentally sent $250 to your account via payment app. Please approve the collect request and enter your PIN to send the refund back immediately—my rent is due today.',
  },
  {
    id: 'preset-benign-receipt',
    label: 'Routine order update',
    mode: 'message',
    channel: 'email',
    content:
      'Thank you for shopping with Northwind Books. Your order #48219 has shipped and is expected Thursday. You can track your shipment anytime by signing into your account on our website.',
  },
  {
    id: 'preset-spoof-url',
    label: 'Lookalike login URL',
    mode: 'url',
    content: 'https://paypal.com.account-verify-session.xyz/signin?redirect=wallet',
  },
  {
    id: 'preset-ip-url',
    label: 'IP-based payment URL',
    mode: 'url',
    content: 'http://198.51.100.42:8080/bank/kyc-update/otp',
  },
  {
    id: 'preset-safe-url',
    label: 'Standard HTTPS URL',
    mode: 'url',
    content: 'https://support.google.com/accounts/answer/46526',
  },
];

export const SCAM_GUIDE_TOPICS: ScamGuideTopic[] = [
  {
    id: 'guide-p2p-collect',
    title: 'Payment Reversal & "Enter PIN to Receive" Traps',
    channel: 'UPI · Zelle · Venmo · Cash App',
    summary:
      'Scammers claim they sent money by mistake or offer to pay for an item upfront, then send a "collect" or payment request claiming you must approve it or enter your PIN to receive the funds.',
    warningSigns: [
      'A stranger asks you to approve an incoming request or scan a QR code to receive money.',
      'The screen prompts for your UPI PIN or transfer authorization while claiming a credit is incoming.',
      'Emotional urgency ("medical emergency", "rent due") pushing you not to verify your actual balance.',
    ],
    safeHabit:
      'You never need to enter a PIN, approve a collect request, or pay a release fee to receive money. Always check your actual bank or wallet balance inside the official app.',
    exampleMode: 'message',
    exampleChannel: 'payment_request',
    exampleContent:
      'Buyer confirmed payment of $400 for your listing. Open your payment app and approve the pending request with your PIN to credit the funds immediately.',
  },
  {
    id: 'guide-bank-smishing',
    title: 'Urgent Bank & Card Suspension Messages',
    channel: 'SMS · WhatsApp · Email',
    summary:
      'Spoofed security alerts warn that your debit card, bank account, or digital wallet is locked due to suspicious activity and urge you to tap a link to restore access.',
    warningSigns: [
      'Artificial deadlines such as "within 2 hours" or "account closes today".',
      'Links pointing to third-party or lookalike domains instead of your bank’s primary domain.',
      'Requests for one-time passcodes (OTPs), card CVVs, or full online banking credentials.',
    ],
    safeHabit:
      'Never tap the link inside an unexpected alert. Open your bank’s official app directly or call the phone number printed on the back of your physical card.',
    exampleMode: 'message',
    exampleChannel: 'sms',
    exampleContent:
      'Security Notice: Your bank profile is suspended due to unverified KYC. Complete verification immediately at https://hdfc-kyc-update.click/verify to avoid permanent block.',
  },
  {
    id: 'guide-delivery-fee',
    title: 'Parcel Delivery & Customs Fee Phishing',
    channel: 'SMS · Email',
    summary:
      'Messages claiming a package cannot be delivered due to an incomplete address or tiny unpaid customs fee (often $1–$3) designed to harvest payment card details and OTPs.',
    warningSigns: [
      'Vague courier references ("USPS/FedEx parcel") with no matching order you remember placing.',
      'Shortened URLs (bit.ly, tinyurl) or mismatched domains ending in .top, .xyz, or .click.',
      'Asking for a credit card number just to reschedule a delivery.',
    ],
    safeHabit:
      'Copy the tracking number from the original retailer receipt and look it up directly on the carrier’s official website.',
    exampleMode: 'message',
    exampleChannel: 'sms',
    exampleContent:
      'Courier Update: Your parcel is held at the local depot due to missing street details. Pay a $1.95 redelivery fee within 12 hours: https://bit.ly/parcel-hold-rebook',
  },
  {
    id: 'guide-lookalike-urls',
    title: 'Lookalike Domains & Subdomain Spoofing',
    channel: 'Web Links · QR Codes',
    summary:
      'Attackers register domains that tuck familiar brand names into subdomains or use visually similar characters (Punycode or swapped letters like rn for m) to fool mobile users.',
    warningSigns: [
      'A trusted brand appears early in the address followed by extra words before the real domain (e.g., bank.com.verify-login.xyz).',
      'Raw IP addresses, non-standard ports (:8080), or "@" symbols inside the URL.',
      'Punycode prefixes ("xn--") or hyphen-stuffed security words like "-secure-update".',
    ],
    safeHabit:
      'Read the domain right before the first single "/" from right to left. When in doubt, inspect the URL statically before visiting.',
    exampleMode: 'url',
    exampleContent: 'https://microsoft.com.security-session-check.top/auth/login',
  },
  {
    id: 'guide-fake-invoice',
    title: 'Fake Renewal Invoices & Support Callback Scams',
    channel: 'Email · PDF Invoices',
    summary:
      'Unsolicited emails thank you for a high-dollar software renewal or crypto purchase and invite you to call a "refund hotline" if you did not authorize the charge.',
    warningSigns: [
      'No personal account identifier, generic greeting, and an unexpectedly large charge ($399–$899).',
      'Prominent phone number urging you to call immediately to cancel.',
      'Callers later ask you to install remote-desktop software or buy gift cards to process a "refund".',
    ],
    safeHabit:
      'Check your actual card statement first. Never call a support phone number listed inside a suspicious invoice—use the official billing portal instead.',
    exampleMode: 'message',
    exampleChannel: 'email',
    exampleContent:
      'Invoice #INV-9921: $499.99 has been auto-debited for Geek Protection Annual Plan. If you did not authorize this charge, call our billing desk urgently at +1-800-555-0194 within 24 hours.',
  },
];
