import { createRequestId } from "@/features/fantasy/format";
import {
  replayScoring,
  type LocalAction,
  type MatchRules,
} from "@/features/leagues/offline-scorecard";
import type {
  StaffScorecard,
  ScoringAction,
  Innings,
} from "@/features/leagues/scoring";

export type Side = { name: string; players: string[] };
export type QuickMatch = {
  id: string;
  revision: number;
  updatedAt: number;
  teams: [Side, Side];
  overs: number;
  rules: MatchRules;
  actions: LocalAction[];
  status: "playing" | "finished" | "abandoned";
  summary: string;
};
export type Command =
  | ScoringAction
  | { kind: "end-innings" }
  | { kind: "finish" }
  | { kind: "abandon" };

export function newMatch(
  teams: [Side, Side],
  overs: number,
  rules: MatchRules,
): QuickMatch {
  return {
    id: createRequestId(),
    revision: 1,
    updatedAt: Date.now(),
    teams,
    overs,
    rules,
    actions: [],
    status: "playing",
    summary: "Choose who bats first",
  };
}

export function scorecard(match: QuickMatch) {
  const teams = match.teams.map(({ name }, index) => ({
    name,
    id: String(index),
    code: name.slice(0, 3).toUpperCase(),
    logo: null,
  }));
  const base: StaffScorecard = {
    team1: teams[0],
    team2: teams[1],
    fixtureId: match.id,
    overs: match.overs,
    innings: [],
    version: 0,
    correcting: false,
    official: null,
    status: "live",
    players: match.teams.flatMap((side, i) =>
      side.players.map((name, j) => ({
        id: `${i}-${j}`,
        teamId: teams[i].id,
        name,
        runs: 0,
        balls_faced: 0,
        fours: 0,
        sixes: 0,
        balls_bowled: 0,
        runs_conceded: 0,
        wickets: 0,
        catches: 0,
        stumpings: 0,
        run_outs: 0,
      })),
    ),
  };
  return replayScoring(base, match.actions, match.rules);
}

export function teamFor(card: StaffScorecard, id: string) {
  return card.team1.id === id ? card.team1 : card.team2;
}

export function remainingWickets(
  card: StaffScorecard,
  innings: Innings,
  rules: MatchRules,
) {
  const size = card.players.filter(
    (p) => p.teamId === innings.battingTeamId,
  ).length;
  return size - innings.wickets - (rules.lastBatter ? 0 : 1);
}

export function resultLabel(card: StaffScorecard, rules: MatchRules) {
  const [first, second] = card.innings;
  if (!second) return "";
  if (first.runs === second.runs) return "Match tied";
  const defending = first.runs > second.runs;
  const winner = teamFor(card, (defending ? first : second).battingTeamId);
  const margin = defending
    ? first.runs - second.runs
    : remainingWickets(card, second, rules);
  const unit = defending ? "run" : "wicket";
  return `${winner.name} won by ${margin} ${unit}${margin === 1 ? "" : "s"}`;
}

export function applyCommand(match: QuickMatch, command: Command): QuickMatch {
  if (match.status !== "playing") throw new Error("This match is locked.");
  const next = {
    ...match,
    updatedAt: Date.now(),
    revision: match.revision + 1,
  };
  switch (command.kind) {
    case "abandon":
      return { ...next, status: "abandoned", summary: "Abandoned · No result" };
    case "finish": {
      const card = scorecard(match);
      if (!card.innings[1]?.closed) throw new Error("Finish the chase first.");
      return {
        ...next,
        status: "finished",
        summary: resultLabel(card, match.rules),
      };
    }
    case "undo":
      next.actions = match.actions.slice(0, -1);
      break;
    default:
      next.actions = [...match.actions, command];
  }
  const card = scorecard(next);
  const last = card.innings.at(-1);
  next.summary = !last
    ? "Choose who bats first"
    : last.closed
      ? last.number === 1
        ? `Target ${last.runs + 1} · Start chase`
        : "Confirm result"
      : `${teamFor(card, last.battingTeamId).name} · ${last.runs}/${last.wickets}`;
  return next;
}

export class MatchChangedError extends Error {
  constructor() {
    super(
      "This match changed elsewhere. Open it again to see the latest score.",
    );
  }
}

export function checkRevision(
  saved: QuickMatch | undefined,
  previous: QuickMatch | null,
) {
  if (saved?.revision !== previous?.revision) {
    throw new MatchChangedError();
  }
}
