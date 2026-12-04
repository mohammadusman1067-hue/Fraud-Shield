export type ScanMode = 'message' | 'url';

export type MessageChannel = 'sms' | 'email' | 'payment_request' | 'other';

export type RiskLevel = 'low' | 'medium' | 'high';

export type SignalSeverity = 'low' | 'medium' | 'high';

export interface VerifiedObservation {
  id: string;
  label: string;
  detail: string;
  severity: SignalSeverity;
  evidence: string;
}

export interface AiIndicator {
  id: string;
  indicator: string;
  category: string;
  severity: SignalSeverity;
  evidenceQuote: string;
  whyItMatters: string;
}

export interface RecommendedStep {
  id: string;
  action: string;
  rationale: string;
}

export interface UrlBreakdown {
  normalizedInput: string;
  protocol: string;
  missingScheme: boolean;
  hostname: string;
  port: string;
  subdomainCount: number;
  pathAndQuerySummary: string;
  isIpHost: boolean;
  isLocalOrPrivateHost: boolean;
  hasPunycode: boolean;
  hasNonAsciiHost: boolean;
  hasUserInfoTrap: boolean;
  isShortener: boolean;
  suspiciousTokens: string[];
  length: number;
}

export interface ScanAnalysisResult {
  mode: ScanMode;
  riskLevel: RiskLevel;
  summary: string;
  uncertaintyNote: string;
  verifiedObservations: VerifiedObservation[];
  aiInterpretations: AiIndicator[];
  recommendedSteps: RecommendedStep[];
  urlBreakdown?: UrlBreakdown;
  analyzedAt: string;
}

export interface ScanHistoryEntry {
  id: string;
  timestamp: string;
  mode: ScanMode;
  channel?: MessageChannel;
  riskLevel: RiskLevel;
  redactedPreview: string;
  redactedInput: string;
  observationCount: number;
  indicatorCount: number;
  result: ScanAnalysisResult;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    retryable: boolean;
  };
}
