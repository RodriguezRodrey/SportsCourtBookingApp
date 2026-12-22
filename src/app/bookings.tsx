import { withScreenTransition } from "@/components/ScreenTransition";
// src/app/bookings.tsx
import { useAuth } from "@/context/auth";
import { bookingService } from "@/services/BookingService";
import type { Booking } from "@/database/types";
import { confirmDestructiveAction } from "@/utils/confirmation";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

function isUpcoming(b: Booking) {
  if (b.status !== "confirmed") return false;
  // 'YYYY-MM-DD' + 'HH:MM' -> local time
  const [y, m, d] = b.date.split("-").map(Number);
  const [h, min] = b.endTime.split(":").map(Number);
  return new Date(y, m - 1, d, h, min).getTime() > Date.now();
}

function MyBookingsScreen() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setError(null);
      setBookings(await bookingService.getBookingsByUser(user.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load bookings.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Reload every time the screen is focused (e.g. after booking).
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  function confirmCancel(b: Booking) {
    confirmDestructiveAction({
      title: "Cancel booking?",
      message: `${b.venueName}, ${b.date} at ${b.startTime}`,
      cancelLabel: "Keep booking",
      confirmLabel: "Cancel booking",
      onConfirm: () => {
        void bookingService
          .cancelBooking(b.id)
          .then(load)
          .catch((err: unknown) => {
            setError(
              err instanceof Error
                ? err.message
                : "Could not cancel the booking.",
            );
          });
      },
    });
  }

  const upcoming = bookings.filter(isUpcoming).reverse(); // soonest first
  const history = bookings.filter((b) => !isUpcoming(b));

  const renderItem = (b: Booking, canManage: boolean) => (
    <View key={b.id} style={styles.card}>
      <View style={styles.cardBody}>
        <Text style={styles.venue}>{b.venueName}</Text>
        <Text style={styles.meta}>
          {b.activity} • Court {b.courtNumber}
        </Text>
        <Text style={styles.meta}>
          {b.date}, {b.startTime}–{b.endTime} • ₱{b.totalPrice}
        </Text>
        {canManage ? (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: "/reschedule-booking",
                  params: { id: String(b.id) },
                })
              }
            >
              <Text style={styles.reschedule}>Reschedule</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => confirmCancel(b)}>
              <Text style={styles.cancel}>Cancel booking</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
      <Text style={[styles.status, b.status === "confirmed" ? styles.ok : styles.bad]}>{b.status}</Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#059669" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.content, styles.sections]}>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Text style={styles.section}>Upcoming</Text>
      {upcoming.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No upcoming bookings</Text>
          <Pressable accessibilityRole="button" onPress={() => router.replace("/courts")}>
            <Text style={styles.link}>Find a court to book</Text>
          </Pressable>
        </View>
      ) : (
        upcoming.map((b) => renderItem(b, true))
      )}

      {history.length > 0 ? (
        <>
          <Text style={styles.section}>Past and cancelled</Text>
          {history.map((b) => renderItem(b, false))}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F8FAFC" },
  sections: { gap: 12 },
  section: { fontSize: 18, fontWeight: "700", color: "#1E293B", marginTop: 4 },
  card: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
    padding: 15,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  cardBody: { flex: 1, gap: 4 },
  venue: { fontSize: 15, fontWeight: "700", color: "#1E293B" },
  meta: { fontSize: 12, color: "#64748B" },
  cancel: { marginTop: 6, color: "#B91C1C", fontSize: 13, fontWeight: "600" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
  reschedule: { marginTop: 6, color: "#047857", fontSize: 13, fontWeight: "600" },
  status: {
    alignSelf: "flex-start",
    overflow: "hidden",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  ok: { color: "#047857", backgroundColor: "#ECFDF5" },
  bad: { color: "#B91C1C", backgroundColor: "#FEF2F2" },
  empty: { padding: 18, borderRadius: 14, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2E8F0", gap: 6 },
  emptyTitle: { color: "#334155", fontSize: 15, fontWeight: "600" },
  link: { color: "#059669", fontSize: 14, fontWeight: "600" },
  error: { color: "#B91C1C", backgroundColor: "#FEF2F2", padding: 10, borderRadius: 8, fontSize: 14 },
});

export default withScreenTransition(MyBookingsScreen);
