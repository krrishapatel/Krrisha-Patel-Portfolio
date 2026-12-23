export type LocalSource = 'matcher' | 'canned' | 'miss';

export type PublicResult = {
  kind: string;
  unknown?: boolean;
  negative?: boolean;
  drop?: boolean;
  hedged?: boolean;
  mode?: string;
  suggestions: { id: string; q: string }[];
};

export type MatchResponse = {
  result: PublicResult;
  text: string;
  source: LocalSource;
  final: boolean;
  many?: { q: string; a: string; source: LocalSource }[];
};
