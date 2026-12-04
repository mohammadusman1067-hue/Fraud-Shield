import type { UrlBreakdown, VerifiedObservation } from './types.ts';

const URL_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'buff.ly',
  'cutt.ly',
  'rb.gy',
  'shorturl.at',
  'rebrand.ly',
  'tiny.cc',
  'lnkd.in',
  's.id',
]);

const HIGH_RISK_TLDS = new Set([
  'zip',
  'mov',
  'top',
  'xyz',
  'click',
  'loan',
  'gq',
  'tk',
  'cf',
  'ml',
  'ga',
  'work',
  'support',
  'cam',
  'rest',
  'cfd',
]);

const SUSPICIOUS_PATH_TOKENS = [
  'login',
  'signin',
  'sign-in',
  'verify',
  'verification',
  'secure',
  'security',
  'account',
  'update',
  'wallet',
  'kyc',
  'refund',
  'unlock',
  'suspend',
  'suspended',
  'billing',
  'confirm',
  'otp',
  'password',
  'token',
  'redirect',
  'claim',
  'prize',
];

const BRAND_DOMAIN_MAP: Array<{ keyword: string; officialDomains: string[] }> = [
  { keyword: 'paypal', officialDomains: ['paypal.com', 'paypal.me'] },
  { keyword: 'apple', officialDomains: ['apple.com', 'icloud.com'] },
  { keyword: 'microsoft', officialDomains: ['microsoft.com', 'live.com', 'outlook.com', 'office.com'] },
  { keyword: 'amazon', officialDomains: ['amazon.com', 'amazon.co.uk', 'amazon.in', 'amazon.de', 'amzn.to'] },
  { keyword: 'google', officialDomains: ['google.com', 'accounts.google.com', 'gmail.com'] },
  { keyword: 'netflix', officialDomains: ['netflix.com'] },
  { keyword: 'chase', officialDomains: ['chase.com'] },
  { keyword: 'wellsfargo', officialDomains: ['wellsfargo.com'] },
  { keyword: 'bankofamerica', officialDomains: ['bankofamerica.com'] },
  { keyword: 'citibank', officialDomains: ['citi.com', 'citibank.com'] },
  { keyword: 'hdfc', officialDomains: ['hdfcbank.com', 'hdfc.com'] },
  { keyword: 'icici', officialDomains: ['icicibank.com'] },
  { keyword: 'sbi', officialDomains: ['sbi.co.in', 'onlinesbi.sbi'] },
  { keyword: 'paytm', officialDomains: ['paytm.com'] },
  { keyword: 'phonepe', officialDomains: ['phonepe.com'] },
  { keyword: 'venmo', officialDomains: ['venmo.com'] },
  { keyword: 'zelle', officialDomains: ['zellepay.com'] },
  { keyword: 'cashapp', officialDomains: ['cash.app'] },
  { keyword: 'stripe', officialDomains: ['stripe.com'] },
  { keyword: 'fedex', officialDomains: ['fedex.com'] },
  { keyword: 'ups', officialDomains: ['ups.com'] },
  { keyword: 'usps', officialDomains: ['usps.com'] },
  { keyword: 'dhl', officialDomains: ['dhl.com'] },
  { keyword: 'coinbase', officialDomains: ['coinbase.com'] },
  { keyword: 'binance', officialDomains: ['binance.com'] },
];

function isIpv4(hostname: string): boolean {
  const parts = hostname.split('.');
  if (parts.length !== 4) return false;
  return parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) >= 0 && Number(part) <= 255);
}

function isPrivateOrLocalIp(hostname: string): boolean {
  const clean = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (clean === 'localhost' || clean.endsWith('.local') || clean === '::1') {
    return true;
  }
  if (!isIpv4(clean)) return false;
  const [a, b] = clean.split('.').map(Number);
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

function matchesOfficialDomain(hostname: string, officialDomains: string[]): boolean {
  return officialDomains.some(
    (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
  );
}

export function analyzeUrlStructure(rawUrl: string): {
  breakdown: UrlBreakdown;
  observations: VerifiedObservation[];
} {
  const trimmed = rawUrl.trim();
  const missingScheme = !/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed);
  const candidate = missingScheme ? `https://${trimmed}` : trimmed;
  const parsed = new URL(candidate);

  const hostname = parsed.hostname.toLowerCase();
  const protocol = missingScheme ? 'unspecified (assumed https)' : parsed.protocol.replace(':', '');
  const isIpv6 = hostname.startsWith('[') && hostname.endsWith(']');
  const isIpHost = isIpv4(hostname) || isIpv6;
  const isLocalOrPrivateHost = isPrivateOrLocalIp(hostname);
  const hostLabels = isIpHost ? [] : hostname.split('.').filter(Boolean);
  const subdomainCount = hostLabels.length > 2 ? hostLabels.length - 2 : 0;
  const tld = hostLabels.length >= 2 ? hostLabels[hostLabels.length - 1] : '';
  const hasPunycode = hostLabels.some((label) => label.startsWith('xn--'));
  const hasNonAsciiHost = /[^\x00-\x7F]/.test(hostname) || /[^\x00-\x7F]/.test(trimmed.split('/')[2] ?? '');
  const hasUserInfoTrap = Boolean(parsed.username || parsed.password || trimmed.includes('@'));
  const isShortener = URL_SHORTENERS.has(hostname) || URL_SHORTENERS.has(hostname.replace(/^www\./, ''));

  const pathAndQuery = `${parsed.pathname}${parsed.search}`.toLowerCase();
  const suspiciousTokens = SUSPICIOUS_PATH_TOKENS.filter((token) =>
    pathAndQuery.includes(token) || hostname.includes(token)
  );

  const pathAndQuerySummary =
    `${parsed.pathname}${parsed.search}`.length > 80
      ? `${`${parsed.pathname}${parsed.search}`.slice(0, 79)}…`
      : `${parsed.pathname}${parsed.search}` || '/';

  const breakdown: UrlBreakdown = {
    normalizedInput: trimmed,
    protocol,
    missingScheme,
    hostname,
    port: parsed.port,
    subdomainCount,
    pathAndQuerySummary,
    isIpHost,
    isLocalOrPrivateHost,
    hasPunycode,
    hasNonAsciiHost,
    hasUserInfoTrap,
    isShortener,
    suspiciousTokens,
    length: trimmed.length,
  };

  const observations: VerifiedObservation[] = [];

  if (!missingScheme && parsed.protocol === 'http:') {
    observations.push({
      id: 'url-unencrypted-http',
      label: 'Unencrypted HTTP scheme',
      detail: 'The URL specifies plain http:// rather than encrypted https://, meaning traffic is not protected by TLS.',
      severity: 'medium',
      evidence: 'http://',
    });
  } else if (missingScheme) {
    observations.push({
      id: 'url-missing-scheme',
      label: 'No protocol specified',
      detail: 'The submitted text omitted http:// or https://, so encryption status cannot be confirmed from the text alone.',
      severity: 'low',
      evidence: trimmed.slice(0, 48),
    });
  } else {
    observations.push({
      id: 'url-uses-https',
      label: 'Uses HTTPS scheme',
      detail: 'HTTPS encrypts data in transit, though phishing websites routinely obtain valid HTTPS certificates too.',
      severity: 'low',
      evidence: 'https://',
    });
  }

  if (hasUserInfoTrap) {
    observations.push({
      id: 'url-userinfo-at',
      label: 'Contains "@" authority delimiter',
      detail: 'Text before "@" in a URL authority is treated as username info while the browser actually connects to the host after "@".',
      severity: 'high',
      evidence: parsed.username ? `${parsed.username}@${hostname}` : '@',
    });
  }

  if (isIpHost) {
    observations.push({
      id: 'url-ip-host',
      label: 'Raw IP address instead of domain name',
      detail: 'Legitimate consumer banking and payment portals rarely ask users to sign in via an unbranded IP address.',
      severity: 'high',
      evidence: hostname,
    });
  }

  if (isLocalOrPrivateHost) {
    observations.push({
      id: 'url-private-host',
      label: 'Internal or loopback host target',
      detail: 'This host resolves to a local or private network address rather than a public commercial domain.',
      severity: 'medium',
      evidence: hostname,
    });
  }

  if (hasPunycode || hasNonAsciiHost) {
    observations.push({
      id: 'url-idn-punycode',
      label: 'Internationalized or Punycode domain characters',
      detail: 'Domains starting with "xn--" or containing non-ASCII characters can visually imitate familiar Latin letters (homoglyph spoofing).',
      severity: 'high',
      evidence: hostname,
    });
  }

  if (subdomainCount >= 3) {
    observations.push({
      id: 'url-deep-subdomains',
      label: `Deep subdomain nesting (${subdomainCount} subdomains)`,
      detail: 'Attack links often place recognizable brand words in early subdomains while the actual owner is the final domain before the first "/".',
      severity: 'medium',
      evidence: hostname,
    });
  }

  if (isShortener) {
    observations.push({
      id: 'url-shortener',
      label: 'URL shortener hides final destination',
      detail: 'Shortened links obscure the real landing domain until opened; Fraud Shield will never follow or expand links automatically.',
      severity: 'medium',
      evidence: hostname,
    });
  }

  if (tld && HIGH_RISK_TLDS.has(tld)) {
    observations.push({
      id: 'url-uncommon-tld',
      label: `High-abuse top-level domain (.${tld})`,
      detail: `The .${tld} extension is inexpensive and frequently used in short-lived phishing campaigns compared with official brand domains.`,
      severity: 'medium',
      evidence: `.${tld}`,
    });
  }

  if (parsed.port) {
    observations.push({
      id: 'url-custom-port',
      label: `Non-standard network port (:${parsed.port})`,
      detail: 'Mainstream payment and banking websites serve traffic on standard web ports without explicit port numbers.',
      severity: 'medium',
      evidence: `:${parsed.port}`,
    });
  }

  if (!isIpHost) {
    for (const brand of BRAND_DOMAIN_MAP) {
      if (
        hostname.includes(brand.keyword) &&
        !matchesOfficialDomain(hostname, brand.officialDomains)
      ) {
        observations.push({
          id: `url-brand-mismatch-${brand.keyword}`,
          label: `Brand term "${brand.keyword}" outside official domain`,
          detail: `The hostname contains "${brand.keyword}" but does not end in a recognized official domain (${brand.officialDomains.join(', ')}).`,
          severity: 'high',
          evidence: hostname,
        });
        break;
      }
    }
  }

  if (suspiciousTokens.length > 0) {
    observations.push({
      id: 'url-sensitive-tokens',
      label: 'Sensitive account or payment keywords in URL',
      detail: 'Contains action terms commonly used in credential-harvesting or urgent payment verification pages.',
      severity: suspiciousTokens.length >= 2 ? 'medium' : 'low',
      evidence: suspiciousTokens.slice(0, 5).join(', '),
    });
  }

  if (trimmed.length > 120) {
    observations.push({
      id: 'url-long-length',
      label: `Unusually long URL (${trimmed.length} characters)`,
      detail: 'Long URLs can push the actual domain name out of view on mobile screens or hide embedded redirect parameters.',
      severity: 'low',
      evidence: `${trimmed.length} chars`,
    });
  }

  return { breakdown, observations };
}

export function extractUrlsFromMessage(text: string): string[] {
  const matches = text.match(/\bhttps?:\/\/[^\s<>"')]+/gi) ?? [];
  const bareMatches =
    text.match(/\b(?:[a-z0-9-]+\.)+(?:com|net|org|co|io|in|uk|xyz|top|click|info|biz|ly|me)(?:\/[^\s<>"')]*)?/gi) ??
    [];
  const combined = [...matches, ...bareMatches];
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of combined) {
    const cleaned = item.replace(/[.,;!?]+$/, '');
    const key = cleaned.toLowerCase();
    if (!seen.has(key) && cleaned.length <= 2048) {
      seen.add(key);
      unique.push(cleaned);
    }
    if (unique.length >= 5) break;
  }
  return unique;
}

export function analyzeMessageDeterministically(text: string): VerifiedObservation[] {
  const observations: VerifiedObservation[] = [];
  const extractedUrls = extractUrlsFromMessage(text);

  if (extractedUrls.length > 0) {
    observations.push({
      id: 'msg-contains-links',
      label: `Contains ${extractedUrls.length} embedded ${extractedUrls.length === 1 ? 'link' : 'links'}`,
      detail: 'Unexpected links inside SMS or payment notices are a primary phishing vector; verify via official apps instead of tapping.',
      severity: 'medium',
      evidence: extractedUrls[0],
    });

    for (const link of extractedUrls.slice(0, 2)) {
      try {
        const { observations: urlObs } = analyzeUrlStructure(link);
        for (const item of urlObs) {
          if (item.severity === 'high' || item.id === 'url-shortener' || item.id === 'url-unencrypted-http') {
            observations.push({
              ...item,
              id: `msg-${item.id}`,
            });
          }
        }
      } catch {
        // Ignore unparseable URL fragments
      }
    }
  }

  const credentialMatches = text.match(/\b(otp|one-time\s*password|pin|cvv|passcode|seed\s*phrase|recovery\s*phrase|kyc)\b/gi);
  if (credentialMatches && credentialMatches.length > 0) {
    const uniqueTerms = Array.from(new Set(credentialMatches.map((m) => m.toLowerCase())));
    observations.push({
      id: 'msg-credential-terms',
      label: 'References sensitive verification secrets',
      detail: 'Legitimate banks and support teams never ask you to share OTPs, PINs, CVVs, or wallet recovery phrases.',
      severity: 'high',
      evidence: uniqueTerms.slice(0, 4).join(', '),
    });
  }

  const urgencyMatches = text.match(
    /\b(immediately|urgent|within\s+\d+\s*(?:hours?|hrs?|minutes?|mins?)|suspended|locked|blocked|final\s+notice|act\s+now|expires?\s+today)\b/gi
  );
  if (urgencyMatches && urgencyMatches.length > 0) {
    const uniqueUrgency = Array.from(new Set(urgencyMatches.map((m) => m.toLowerCase())));
    observations.push({
      id: 'msg-urgency-markers',
      label: 'Explicit time-pressure or threat phrasing',
      detail: 'Scammers create artificial deadlines or account-freeze threats to push victims into acting before verifying.',
      severity: 'medium',
      evidence: uniqueUrgency.slice(0, 4).join(', '),
    });
  }

  const moneyRequestMatches = text.match(
    /\b(collect\s+request|approve\s+pin|enter\s+pin\s+to\s+receive|refund\s+link|gift\s+card|wire\s+transfer|crypto|bitcoin|usdt)\b/gi
  );
  if (moneyRequestMatches && moneyRequestMatches.length > 0) {
    const uniquePayment = Array.from(new Set(moneyRequestMatches.map((m) => m.toLowerCase())));
    observations.push({
      id: 'msg-payment-mechanics',
      label: 'High-risk payment mechanism referenced',
      detail: 'Receiving money never requires entering a UPI PIN, paying a fee first, or sending irreversible gift cards/crypto.',
      severity: 'high',
      evidence: uniquePayment.slice(0, 4).join(', '),
    });
  }

  if (observations.length === 0) {
    observations.push({
      id: 'msg-no-static-triggers',
      label: 'No high-risk static signatures matched',
      detail: 'Basic pattern checks did not find embedded links, credential keywords, or explicit deadline phrases; review the AI contextual analysis below.',
      severity: 'low',
      evidence: `${text.length} chars inspected`,
    });
  }

  // Deduplicate by id
  const deduped: VerifiedObservation[] = [];
  const seenIds = new Set<string>();
  for (const obs of observations) {
    if (!seenIds.has(obs.id)) {
      seenIds.add(obs.id);
      deduped.push(obs);
    }
  }
  return deduped;
}
