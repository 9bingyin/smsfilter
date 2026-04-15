export type SmsPayload = {
  sender: string;
  message: string;
  timestamp: string;
};

export type SmsDecision = {
  is_spam: boolean;
  reason: string;
};

export type ProcessResult = {
  success: boolean;
  decision: SmsDecision;
  forwarded: boolean;
  barkUrl: string | null;
};
