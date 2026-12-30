import { router } from "expo-router";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";

import { ActionButton } from "@/components/action-button";
import { theme } from "@/constants/theme";
import { newMatch } from "@/features/quick-match/match";
import { writeMatch } from "@/features/quick-match/storage";
import { integerBetween } from "@/lib/form-validation";
import { AuthField } from "@/screens/auth/auth-field";
import { LocalPage, local, Message } from "./ui";

function roster(input: string) {
  return input
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function validNames(input: string) {
  const names = roster(input);
  if (names.length < 2 || names.length > 11) return "Enter 2 to 11 players.";
  if (names.some((name) => name.length > 40))
    return "Use up to 40 characters per player name.";
  return (
    new Set(names.map((name) => name.toLowerCase())).size === names.length ||
    "Use distinct names or initials within a team."
  );
}

export function QuickMatchSetup() {
  const [expanded, setExpanded] = useState(false);
  const saving = useRef(false);
  const {
    control,
    handleSubmit,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      team1: "",
      team2: "",
      players1: "",
      players2: "",
      overs: "5",
      balls: "6",
      lastBatter: false,
      consecutiveOvers: true,
    },
  });
  const values = useWatch({ control });
  const save = () =>
    handleSubmit(
      async (v) => {
        if (saving.current) return;
        const validBalls = integerBetween(1, 12)(v.balls);
        if (validBalls !== true) {
          setExpanded(true);
          setError("balls", { message: validBalls });
          return;
        }
        saving.current = true;
        try {
          const match = newMatch(
            [
              { name: v.team1.trim(), players: roster(v.players1) },
              { name: v.team2.trim(), players: roster(v.players2) },
            ],
            Number(v.overs),
            {
              ballsPerOver: Number(v.balls),
              lastBatter: v.lastBatter,
              consecutiveOvers: v.consecutiveOvers,
            },
          );
          await writeMatch(null, match);
          router.replace({
            pathname: "/quick-score",
            params: { id: match.id },
          });
        } catch {
          saving.current = false;
          setError("root", {
            message:
              "Couldn’t save this match. Check available storage and try again.",
          });
        }
      },
      (invalid) => {
        if (invalid.balls) setExpanded(true);
      },
    )();
  const Arrow = expanded ? ChevronUp : ChevronDown;
  return (
    <LocalPage title="New match">
      <Text style={local.copy}>
        Enter 2–11 names for each team, separated by commas or new lines. Uneven
        teams are fine.
      </Text>
      {([1, 2] as const).map((i) => (
        <View key={i} style={local.card}>
          <Text style={local.eyebrow}>TEAM {i}</Text>
          <AuthField
            control={control}
            name={`team${i}` as const}
            label={`Team ${i} name`}
            placeholder={i === 1 ? "e.g. Falcons" : "e.g. Tigers"}
            maxLength={36}
            rules={{
              validate: (value) =>
                !String(value).trim()
                  ? "Enter a team name."
                  : i === 1 ||
                    String(value).trim().toLowerCase() !==
                      getValues("team1").trim().toLowerCase() ||
                    "Use different team names.",
            }}
          />
          <AuthField
            control={control}
            name={`players${i}` as const}
            label={`Team ${i} players`}
            multiline
            autoCorrect={false}
            autoCapitalize="words"
            style={styles.names}
            placeholder="Player names"
            rules={{ validate: (v) => validNames(String(v)) }}
          />
          <Text style={local.copy}>
            {roster(values[`players${i}`] ?? "").length} / 11 players
          </Text>
        </View>
      ))}
      <AuthField
        control={control}
        name="overs"
        label="Overs per side (1–50)"
        keyboardType="number-pad"
        maxLength={2}
        rules={{ validate: (v) => integerBetween(1, 50)(String(v)) }}
      />
      <View style={local.card}>
        <Pressable
          style={local.row}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => setExpanded(!expanded)}
        >
          <View style={local.grow}>
            <Text style={local.heading}>Match rules</Text>
            <Text style={local.copy}>
              {values.balls} {Number(values.balls) === 1 ? "ball" : "balls"} per
              over ·{" "}
              {values.lastBatter ? "Last batter plays" : "Two batters required"}
            </Text>
          </View>
          <Arrow size={22} color={theme.colors.accent} />
        </Pressable>
        {expanded && (
          <>
            <AuthField
              control={control}
              name="balls"
              label="Balls per over (1–12)"
              keyboardType="number-pad"
              maxLength={2}
              rules={{ validate: (v) => integerBetween(1, 12)(String(v)) }}
            />
            {(
              [
                ["lastBatter", "Last batter plays alone"],
                [
                  "consecutiveOvers",
                  "Allow consecutive overs by the same bowler",
                ],
              ] as const
            ).map(([name, label]) => (
              <Controller
                key={name}
                control={control}
                name={name}
                render={({ field }) => (
                  <View style={local.row}>
                    <Text style={[local.label, { flex: 1 }]}>{label}</Text>
                    <Switch
                      accessibilityLabel={label}
                      value={field.value}
                      onValueChange={field.onChange}
                      trackColor={{ true: theme.colors.accentShadow }}
                    />
                  </View>
                )}
              />
            ))}
          </>
        )}
      </View>
      <Text style={local.copy}>
        Teams and rules lock when you create the match.
      </Text>
      {errors.root?.message && <Message>{errors.root.message}</Message>}
      <ActionButton loading={isSubmitting} onPress={() => void save()}>
        Create match
      </ActionButton>
    </LocalPage>
  );
}

const styles = StyleSheet.create({
  names: { minHeight: 80, paddingVertical: 12, textAlignVertical: "top" },
});
