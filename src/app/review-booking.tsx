import { withScreenTransition } from "@/components/ScreenTransition";
// src/app/review-booking.tsx
import { getVenueById } from "@/database/db";
import type { Venue } from "@/database/types";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

type Params = {
  venueId: string;
  court: string;
  activity: string;
  date: string;
  start: string;
  end: string;
  contact: string;
};

function formatDate(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-PH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function ReviewBookingScreen() {
  const p = useLocalSearchParams<Params>();
  const [venue, setVenue] = useState<Venue | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getVenueById(Number(p.venueId))
      .then((v) => active && setVenue(v))
      .catch(console.error)
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [p.venueId]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#059669" />
      </View>
    );
  }

  if (!venue || !p.start || !p.end) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Something went wrong. Please start the booking again.</Text>
        <Pressable accessibilityRole="button" onPress={() => router.replace("/courts")}>
          <Text style={styles.link}>Back to courts</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.step}>Step 1 of 2</Text>
      <Text style={styles.title}>Review your booking</Text>
      <Text style={styles.muted}>Check the details below before continuing.</Text>

      <View style={styles.card}>
        <Text style={styles.venue}>{venue.name}</Text>
        <Text style={styles.muted}>{venue.location}</Text>
        <View style={styles.divider} />
        <Row label="Sport" value={p.activity} />
        <Row label="Court" value={`Court ${p.court}`} />
        <Row label="Date" value={formatDate(p.date)} />
        <Row label="Time" value={`${p.start} – ${p.end}`} />
        <Row label="Contact" value={p.contact} />
      </View>

      <Pressable
        accessibilityRole="button"
        style={styles.button}
        onPress={() =>
          router.push({
            pathname: "/submit-booking",
            params: {
              venueId: p.venueId,
              court: p.court,
              activity: p.activity,
              date: p.date,
              start: p.start,
              end: p.end,
              contact: p.contact,
            },
          })
        }
      >
        <Text style={styles.buttonText}>Continue to final estimate</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => router.back()}>
        <Text style={styles.secondaryText}>Edit details</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { padding: 20, paddingBottom: 40, gap: 10 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 24, backgroundColor: "#F8FAFC" },
  step: { fontSize: 11, fontWeight: "700", letterSpacing: 1, color: "#059669" },
  title: { fontSize: 24, fontWeight: "700", color: "#1E293B" },
  muted: { fontSize: 13, color: "#64748B" },
  link: { color: "#059669", fontSize: 14, fontWeight: "600" },
  card: {
    marginTop: 8,
    padding: 18,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 10,
  },
  venue: { fontSize: 17, fontWeight: "700", color: "#1E293B" },
  divider: { height: 1, backgroundColor: "#E2E8F0" },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 16 },
  rowLabel: { fontSize: 14, color: "#64748B" },
  rowValue: { flex: 1, textAlign: "right", fontSize: 14, fontWeight: "600", color: "#334155" },
  button: { marginTop: 8, backgroundColor: "#059669", paddingVertical: 14, borderRadius: 12, alignItems: "center" },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  secondary: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  secondaryText: { color: "#334155", fontSize: 16, fontWeight: "600" },
});

export default withScreenTransition(ReviewBookingScreen);
