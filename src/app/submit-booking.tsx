import { withScreenTransition } from "@/components/ScreenTransition";
// src/app/submit-booking.tsx
import { useAuth } from "@/context/auth";
import { getVenueById } from "@/database/db";
import type { BookingResult } from "@/database/db";
import { bookingService } from "@/services/BookingService";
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

const ERROR_MESSAGES: Record<Extract<BookingResult, { ok: false }>["reason"], string> = {
  INVALID_COURT: "That court doesn't exist at this venue.",
  OUT_OF_HOURS: "That time is outside the venue's opening hours.",
  MAINTENANCE: "The court is closed for maintenance at that time.",
  COURT_TAKEN: "Someone just booked that slot.",
  CONTACT_BUSY: "This contact number already has a booking that overlaps this time.",
  UNKNOWN: "Could not complete the booking. Try again.",
};

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

function SubmitBookingScreen() {
  const { user } = useAuth();
  const p = useLocalSearchParams<Params>();
  const [venue, setVenue] = useState<Venue | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const hours = (toMin(p.end) - toMin(p.start)) / 60;
  const rate = venue.pricePerHour;
  const total = rate * hours; // always calculated here, never taken from the previous screen

  async function handleSubmit() {
    if (!user || !venue) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await bookingService.createBooking({
        userId: user.id,
        venueId: venue.id,
        courtNumber: Number(p.court),
        activity: p.activity,
        date: p.date,
        startTime: p.start,
        endTime: p.end,
        contactNumber: p.contact,
        totalPrice: total,
      });
      if (!res.ok) {
        setError(ERROR_MESSAGES[res.reason]);
        return;
      }
      router.replace({ pathname: "/booking-confirmed", params: { id: String(res.id) } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Booking failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.step}>Step 2 of 2</Text>
      <Text style={styles.title}>Final estimate</Text>
      <Text style={styles.muted}>
        {venue.name} • Court {p.court} • {p.date}, {p.start}–{p.end}
      </Text>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace({ pathname: "/book", params: { id: String(venue.id) } })}
          >
            <Text style={styles.errorLink}>Choose another time</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Rate</Text>
          <Text style={styles.rowValue}>₱{rate} per hour</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Duration</Text>
          <Text style={styles.rowValue}>
            {hours} {hours === 1 ? "hour" : "hours"}
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Subtotal</Text>
          <Text style={styles.rowValue}>
            ₱{rate} × {hours} = ₱{total}
          </Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.row}>
          <Text style={styles.totalLabel}>Estimated total</Text>
          <Text style={styles.totalValue}>₱{total}</Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        style={[styles.button, submitting && styles.buttonDisabled]}
        disabled={submitting}
        onPress={handleSubmit}
      >
        <Text style={styles.buttonText}>{submitting ? "Submitting..." : "Submit booking"}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={styles.secondary} disabled={submitting} onPress={() => router.back()}>
        <Text style={styles.secondaryText}>Back to review</Text>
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
  row: { flexDirection: "row", justifyContent: "space-between", gap: 16 },
  rowLabel: { fontSize: 14, color: "#64748B" },
  rowValue: { flex: 1, textAlign: "right", fontSize: 14, fontWeight: "600", color: "#334155" },
  divider: { height: 1, backgroundColor: "#E2E8F0" },
  totalLabel: { fontSize: 15, fontWeight: "700", color: "#1E293B" },
  totalValue: { fontSize: 22, fontWeight: "700", color: "#059669" },
  errorBox: { padding: 12, borderRadius: 10, backgroundColor: "#FEF2F2", gap: 6 },
  errorText: { color: "#B91C1C", fontSize: 14 },
  errorLink: { color: "#B91C1C", fontSize: 14, fontWeight: "700" },
  button: { marginTop: 8, backgroundColor: "#059669", paddingVertical: 14, borderRadius: 12, alignItems: "center" },
  buttonDisabled: { opacity: 0.6 },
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

export default withScreenTransition(SubmitBookingScreen);
