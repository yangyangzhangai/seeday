// DOC-DEPS: LLM.md -> docs/ACTIVITY_MOOD_AUTO_RECOGNITION.md -> src/features/chat/README.md
import type { MoodKey } from '../../lib/moodOptions.js';

export type LiveInputKind = 'activity' | 'mood';

export type InternalLiveInputKind =
  | 'new_activity'
  | 'mood_candidate'
  | 'mood_about_last_activity';

export type LiveInputConfidence = 'high' | 'medium' | 'low';

export type LiveEvidenceSource =
  | 'future'
  | 'negation'
  | 'ongoing'
  | 'completion'
  | 'goto_place'
  | 'lexicon'
  | 'mood'
  | 'linguistic'
  | 'history';

export type LiveEvidenceStrength = 'weak' | 'medium' | 'strong';

export type LiveEvidencePolarity = 'positive' | 'negative' | 'planned';

export interface LiveEvidence {
  source: LiveEvidenceSource;
  strength: LiveEvidenceStrength;
  polarity?: LiveEvidencePolarity;
  tokens: string[];
  reasonCode: string;
}

export interface NormalizedLiveInput {
  rawContent: string;
  normalizedContent: string;
  isMeaningful: boolean;
}

export interface LiveInputScore {
  activity: number;
  mood: number;
}

export interface LiveInputContextMessage {
  id: string;
  content: string;
  timestamp: number;
  duration?: number;
  mode?: 'record';
  isMood?: boolean;
}

export interface RecentActivityContext {
  id: string;
  content: string;
  timestamp: number;
  isOngoing: boolean;
}

export interface LiveInputContext {
  now: number;
  recentActivity?: RecentActivityContext;
  knownActivityPhrases?: string[];
}

export interface LiveInputClassification {
  kind: LiveInputKind;
  internalKind: InternalLiveInputKind;
  confidence: LiveInputConfidence;
  scores: LiveInputScore;
  reasons: string[];
  relatedActivityId?: string;
  containsMoodSignal?: boolean;
  extractedMood?: MoodKey;
  moodNote?: string;
  evidence?: LiveEvidence[];
}

/** Final ordinary record destinations, after resolving the same-day parent. */
export type RecordInputKind = Exclude<InternalLiveInputKind, 'mood_candidate'>;
export type RecordInputClassification = Omit<LiveInputClassification, 'internalKind'> & { internalKind: RecordInputKind };
