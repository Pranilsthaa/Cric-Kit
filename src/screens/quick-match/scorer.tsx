import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ActionButton } from "@/components/action-button";
import { BottomSheet } from "@/components/bottom-sheet";
import { theme } from "@/constants/theme";
import { oversLabel, type Innings } from "@/features/leagues/scoring";
import {
  applyCommand,
  MatchChangedError,
  remainingWickets,
  resultLabel,
  scorecard,
  teamFor,
  type Command,
  type QuickMatch,
} from "@/features/quick-match/match";
import { readMatch, writeMatch } from "@/features/quick-match/storage";
import {
  ScoringForm,
  type ScoringEditor,
} from "@/screens/management/scoring/scoring-form";
import { ScorecardDetails } from "@/screens/shared/scorecard-details";
import { LocalPage, local, Message } from "./ui";

type Panel = ScoringEditor | "end-innings" | "finish" | "abandon";
const titles: Record<Panel, string> = {
  innings: "Start innings",
  bowler: "Choose bowler",
  batter: "Incoming batter",
  delivery: "Extras or wicket",
  undo: "Undo last action",
  "end-innings": "End innings early?",
  finish: "Confirm result",
  abandon: "Abandon match?",
};

export function QuickScoring() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [loaded, setLoaded] = useState<QuickMatch>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const match = id ? await readMatch(id) : undefined;
        if (!active) return;
        if (!match) {
          setError("This match is no longer on this device.");
          return;
        }
        scorecard(match);
        setError("");
        setLoaded(match);
      } catch {
        if (active)
          setError("Couldn’t open this match. Check your device storage.");
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);
  if (!loaded || loaded.id !== id)
    return (
      <LocalPage title="Quick Match">
        {error ? (
          <Message>{error}</Message>
        ) : (
          <Text style={local.copy}>Opening scorecard…</Text>
        )}
      </LocalPage>
    );
  return <Game key={id} initial={loaded} />;
}

function Game({ initial }: { initial: QuickMatch }) {
  const [match, setMatch] = useState(initial);
  const [panel, setPanel] = useState<Panel>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [stale, setStale] = useState(false);
  const writing = useRef(false);
  const card = useMemo(() => scorecard(match), [match]);
  const { rules, overs } = match;
  const innings = card.innings.at(-1);
  const playing = match.status === "playing";
  const ended = !!card.innings[1]?.closed;
  const solo =
    innings && rules.lastBatter && remainingWickets(card, innings, rules) === 1;
  const player = (id: string | null) =>
    card.players.find((p) => p.id === id)?.name ?? "—";
  const step =
    !innings || innings.closed
      ? "innings"
      : !innings.strikerId || (!innings.nonStrikerId && !solo)
        ? "batter"
        : !innings.bowlerId
          ? "bowler"
          : "delivery";
  const result = resultLabel(card, rules);
  const ballsLeft = overs * rules.ballsPerOver - (innings?.legalBalls ?? 0);

  function open(value?: Panel) {
    if (writing.current) return;
    setError("");
    setPanel(value);
  }

  async function submit(command: Command) {
    if (writing.current || !playing || stale) return;
    writing.current = true;
    setBusy(true);
    setError("");
    try {
      const next = applyCommand(match, command);
      await writeMatch(match, next);
      setMatch(next);
      setPanel(undefined);
    } catch (reason) {
      if (reason instanceof MatchChangedError) {
        setStale(true);
        setPanel(undefined);
      }
      setError(
        reason instanceof Error && reason.name === "Error"
          ? reason.message
          : "Action not saved. Check available storage and try again.",
      );
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }

  return (
    <LocalPage title={`${card.team1.name} v ${card.team2.name}`}>
      <View style={local.card}>
        <Text style={error ? local.error : local.eyebrow}>
          {error
            ? "Action not saved"
            : busy
              ? "SAVING…"
              : playing
                ? "SAVED ON DEVICE"
                : match.status.toUpperCase()}
        </Text>
        {card.innings.map((entry) => (
          <View key={entry.number} style={local.row}>
            <Text style={[local.heading, styles.team]}>
              {teamFor(card, entry.battingTeamId).name}
            </Text>
            <Text style={styles.score}>
              {entry.runs}/{entry.wickets}
            </Text>
            <Text style={local.copy}>
              {oversLabel(entry.legalBalls, rules.ballsPerOver)} ov
            </Text>
          </View>
        ))}
        {!playing || ended ? (
          <Text accessibilityLiveRegion="polite" style={styles.result}>
            {playing ? result : match.summary}
          </Text>
        ) : innings?.target ? (
          <Text style={local.link}>
            Need {innings.target - innings.runs} from {ballsLeft}{" "}
            {ballsLeft === 1 ? "ball" : "balls"} · Target {innings.target}
          </Text>
        ) : innings?.closed ? (
          <Text style={local.link}>Target {innings.runs + 1}</Text>
        ) : null}
        <Text style={local.copy}>
          {overs} {overs === 1 ? "over" : "overs"} per side ·{" "}
          {rules.ballsPerOver} {rules.ballsPerOver === 1 ? "ball" : "balls"} per
          over
        </Text>
      </View>
      {playing && !innings && (
        <>
          {match.teams.map((side, i) => (
            <View style={local.stack} key={i}>
              <Text style={local.label}>
                {side.name} · {side.players.length} players
              </Text>
              <Text style={local.copy}>{side.players.join(", ")}</Text>
            </View>
          ))}
          <Text style={local.copy}>
            {rules.lastBatter
              ? "Last batter plays alone"
              : "Two batters required"}{" "}
            ·{" "}
            {rules.consecutiveOvers
              ? "Consecutive overs allowed"
              : "Change bowler each over"}
          </Text>
        </>
      )}
      {playing && innings && !innings.closed && (
        <View style={local.stack}>
          <Text style={local.label}>
            On strike · {player(innings.strikerId)}
          </Text>
          {solo ? (
            <Text style={local.link}>Last batter plays alone</Text>
          ) : (
            <Text style={local.copy}>
              Non-striker · {player(innings.nonStrikerId)}
            </Text>
          )}
          <Text style={local.copy}>Bowler · {player(innings.bowlerId)}</Text>
          <Over innings={innings} ballsPerOver={rules.ballsPerOver} />
          {innings.freeHit && <Text style={local.eyebrow}>FREE HIT</Text>}
        </View>
      )}
      {!!error && !panel && <Message>{error}</Message>}
      {stale ? (
        <ActionButton onPress={() => router.dismissTo("/quick-match")}>
          Back to saved matches
        </ActionButton>
      ) : (
        playing && (
          <>
            {ended ? (
              <ActionButton disabled={busy} onPress={() => open("finish")}>
                Confirm result
              </ActionButton>
            ) : step === "delivery" ? (
              <>
                <View style={styles.pad}>
                  {[0, 1, 2, 3, 4, 6].map((runs) => (
                    <View key={runs} style={styles.run}>
                      <ActionButton
                        disabled={busy}
                        onPress={() =>
                          void submit({
                            kind: "deliveries",
                            delivery: {
                              batRuns: runs,
                              ...(runs === 4 || runs === 6
                                ? { boundary: runs }
                                : {}),
                            },
                          })
                        }
                      >
                        {String(runs)}
                      </ActionButton>
                    </View>
                  ))}
                </View>
                <ActionButton
                  disabled={busy}
                  variant="secondary"
                  onPress={() => open("delivery")}
                >
                  Extras or wicket
                </ActionButton>
              </>
            ) : (
              <ActionButton disabled={busy} onPress={() => open(step)}>
                {step === "innings"
                  ? innings
                    ? "Start chase"
                    : "Choose batting team"
                  : titles[step]}
              </ActionButton>
            )}
            {!!match.actions.length && (
              <ActionButton
                size="compact"
                variant="secondary"
                disabled={busy}
                onPress={() => open("undo")}
              >
                Undo last action
              </ActionButton>
            )}
            <View style={styles.options}>
              {innings && !innings.closed && (
                <Pressable
                  accessibilityRole="button"
                  style={styles.option}
                  onPress={() => open("end-innings")}
                >
                  <Text style={local.link}>End innings early</Text>
                </Pressable>
              )}
              {!ended && (
                <Pressable
                  accessibilityRole="button"
                  style={styles.option}
                  onPress={() => open("abandon")}
                >
                  <Text style={local.error}>Abandon match</Text>
                </Pressable>
              )}
            </View>
          </>
        )
      )}
      {innings && (
        <ScorecardDetails
          key={innings.number}
          card={card}
          finished={!playing}
          showFielding
          ballsPerOver={rules.ballsPerOver}
          deliveryLimit={12}
        />
      )}
      <BottomSheet
        open={!!panel}
        title={panel ? titles[panel] : ""}
        onClose={() => open()}
      >
        {!!error && <Message>{error}</Message>}
        {panel === "finish" ? (
          <>
            <Text style={local.copy}>
              {result}. Confirming locks the scorecard permanently.
            </Text>
            <ActionButton
              loading={busy}
              onPress={() => void submit({ kind: "finish" })}
            >
              Lock result
            </ActionButton>
          </>
        ) : panel === "abandon" ? (
          <>
            <Text style={local.copy}>
              Keep this scorecard in history with no winner. You won’t be able
              to resume scoring.
            </Text>
            <ActionButton
              loading={busy}
              variant="danger"
              onPress={() => void submit({ kind: "abandon" })}
            >
              Confirm abandonment
            </ActionButton>
          </>
        ) : panel === "end-innings" && innings ? (
          <>
            <Text style={local.copy}>
              {innings.number === 1
                ? `The other team will chase ${innings.runs + 1} runs.`
                : `If you end the chase now, the scorecard will show “${result}”.`}
            </Text>
            <ActionButton
              loading={busy}
              onPress={() => void submit({ kind: "end-innings" })}
            >
              End innings
            </ActionButton>
          </>
        ) : panel && panel !== "end-innings" ? (
          <ScoringForm
            key={panel}
            editor={panel}
            card={card}
            teams={[card.team1, card.team2]}
            innings={innings}
            quickRules={rules}
            busy={busy}
            submit={submit}
          />
        ) : null}
      </BottomSheet>
    </LocalPage>
  );
}

function Over({
  innings,
  ballsPerOver,
}: {
  innings: Innings;
  ballsPerOver: number;
}) {
  const current = innings.balls.at(-1)?.over;
  const balls = innings.balls.filter((b) => b.over === current);
  if (!balls.length) return null;
  return (
    <View style={styles.strip}>
      <Text style={local.copy}>
        {innings.legalBalls % ballsPerOver === 0 &&
        innings.balls.at(-1)?.legalBall
          ? "Last over"
          : "This over"}
      </Text>
      {balls.map((ball) => (
        <Text key={ball.sequence} style={styles.ball}>
          {ball.dismissal ? "W" : ball.extra ? `${ball.runs}*` : ball.runs}
        </Text>
      ))}
    </View>
  );
}

const { colors, fonts } = theme;
const styles = StyleSheet.create({
  score: { fontFamily: fonts.display, fontSize: 32, color: colors.accent },
  result: { fontFamily: fonts.display, fontSize: 27, color: colors.accent },
  team: { flex: 1 },
  pad: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  run: { flexBasis: "26%", flexGrow: 1 },
  strip: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  ball: {
    fontFamily: fonts.label,
    fontSize: 15,
    color: colors.accent,
    backgroundColor: colors.surface,
    minWidth: 26,
    textAlign: "center",
    padding: 5,
    borderRadius: 10,
  },
  options: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
  },
  option: { minHeight: 44, justifyContent: "center" },
});
