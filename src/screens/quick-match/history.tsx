import { router, useFocusEffect } from "expo-router";
import { ChevronRight, Plus, Trash2 } from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ActionButton } from "@/components/action-button";
import { BottomSheet } from "@/components/bottom-sheet";
import { theme } from "@/constants/theme";
import type { QuickMatch } from "@/features/quick-match/match";
import { listMatches, writeMatch } from "@/features/quick-match/storage";
import { LocalPage, local, Message } from "./ui";

function teams(match: QuickMatch) {
  return match.teams.map((team) => team.name).join(" v ");
}

export function QuickMatchHistory() {
  const [matches, setMatches] = useState<QuickMatch[]>();
  const [removing, setRemoving] = useState<QuickMatch>();
  const [busy, setBusy] = useState(false);
  const deleting = useRef(false);
  const [error, setError] = useState("");

  const reload = useCallback(() => {
    let active = true;
    setError("");
    void listMatches()
      .then((rows) => {
        if (active) setMatches(rows.sort((a, b) => b.updatedAt - a.updatedAt));
      })
      .catch(() => {
        if (active)
          setError(
            "Can’t open saved matches. Check that storage is allowed on this device.",
          );
      });
    return () => {
      active = false;
    };
  }, []);
  useFocusEffect(reload);

  async function remove() {
    if (!removing || deleting.current) return;
    deleting.current = true;
    setBusy(true);
    try {
      await writeMatch(removing, null);
      setMatches((items) => items?.filter((item) => item.id !== removing.id));
    } catch {
      setError(
        "Couldn’t delete this match. Reload your matches and try again.",
      );
    } finally {
      setBusy(false);
      deleting.current = false;
      setRemoving(undefined);
    }
  }

  function group(title: string, playing: boolean) {
    const rows = matches?.filter(
      (item) => (item.status === "playing") === playing,
    );
    if (!rows?.length) return null;
    return (
      <View style={local.stack}>
        <Text accessibilityRole="header" style={local.heading}>
          {title}
        </Text>
        {rows.map((item) => (
          <View key={item.id} style={styles.item}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${playing ? "Resume" : "View"} ${teams(item)}`}
              style={[local.row, styles.open]}
              onPress={() =>
                router.push({
                  pathname: "/quick-score",
                  params: { id: item.id },
                })
              }
            >
              <View style={local.grow}>
                <Text style={local.heading}>{teams(item)}</Text>
                <Text style={local.link}>{item.summary}</Text>
                <Text style={local.copy}>
                  {new Date(item.updatedAt).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </Text>
              </View>
              <ChevronRight size={20} color={theme.colors.accent} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Delete ${teams(item)}`}
              style={styles.trash}
              onPress={() => setRemoving(item)}
            >
              <Trash2 size={18} color={theme.colors.textMuted} />
            </Pressable>
          </View>
        ))}
      </View>
    );
  }
  return (
    <LocalPage title="Quick Match" home>
      <Text style={local.copy}>
        Play without an account. Matches stay on this device and anyone using it
        can open them. Clearing app or site data removes them.
      </Text>
      <ActionButton
        disabled={!matches || !!error}
        icon={<Plus size={21} color={theme.colors.ink} />}
        onPress={() => router.push("/quick-match-new")}
      >
        New match
      </ActionButton>
      {error ? (
        <>
          <Message>{error}</Message>
          <ActionButton variant="secondary" onPress={reload}>
            Reload matches
          </ActionButton>
        </>
      ) : !matches ? (
        <Text style={local.copy}>Opening matches…</Text>
      ) : !matches.length ? (
        <View style={local.card}>
          <Text style={local.heading}>Ready for the first ball?</Text>
          <Text style={local.copy}>
            Name your teams and players, then choose who bats first. Every
            action saves automatically.
          </Text>
        </View>
      ) : (
        <>
          {group("Resume match", true)}
          {group("Match history", false)}
        </>
      )}
      <BottomSheet
        open={!!removing}
        title="Delete match?"
        onClose={() => {
          if (!busy) setRemoving(undefined);
        }}
      >
        <Text style={local.copy}>
          {removing && teams(removing)} and all its scores will be permanently
          removed from this device.
        </Text>
        <ActionButton variant="danger" loading={busy} onPress={remove}>
          Delete match
        </ActionButton>
      </BottomSheet>
    </LocalPage>
  );
}

const styles = StyleSheet.create({
  item: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
  },
  open: { flex: 1, padding: 16, paddingRight: 0 },
  trash: {
    width: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
});
