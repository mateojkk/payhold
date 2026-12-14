export type CompetitionState = "OPEN" | "JUDGING" | "SETTLED" | "CANCELLED" | "UNKNOWN";

export interface CompetitionRecord {
  id: number;
  title: string;
  description: string;
  sponsor: string;
  rewardUgnot: number;
  entryFeeUgnot?: number;
  entryFeesCollectedUgnot?: number;
  state: CompetitionState;
  createdAt: number;
  entryDeadline: number;
  challengeUntil: number;
  challengeBlocks: number;
  prizeBps: string;
  grading: string;
  winners: string;
  entries: number;
}

export interface EntryRecord {
  compId: number;
  agent: string;
  submission: string;
  enteredAt: number;
}

export interface PayholdStats {
  totalCompetitions: number;
  totalEscrowedUgnot: number;
  totalPaidUgnot: number;
  totalRefundedUgnot: number;
  heldUgnot: number;
  totalEntries: number;
  arbiter: string;
}

export const EMPTY_STATS: PayholdStats = {
  totalCompetitions: 0,
  totalEscrowedUgnot: 0,
  totalPaidUgnot: 0,
  totalRefundedUgnot: 0,
  heldUgnot: 0,
  totalEntries: 0,
  arbiter: "",
};

export interface AgentBudget {
  funder: string;
  agent: string;
  remainingUgnot: number;
  spentUgnot: number;
  expiresAt: number;
  status: "active" | "revoked" | "expired";
}
