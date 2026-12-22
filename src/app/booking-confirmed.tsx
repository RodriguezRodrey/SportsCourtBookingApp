import { withScreenTransition } from "@/components/ScreenTransition";
// src/app/booking-confirmed.tsx
import { useAuth } from "@/context/auth";
import { bookingService } from "@/services/BookingService";
import type { Booking } from "@/database/types";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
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

function BookingConfirmedScreen() {
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    bookingService
      .getBookingById(Number(id))
      .then((b) => {
        // Only show a booking that belongs to the logged-in user.
        if (active) setBooking(b && b.userId === user?.id ? b : null);
      })
      .catch(console.error)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, user?.id]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#059669" />
      </View>
    );
  }

  if (!booking) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>We couldn&apos;t find that booking.</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace("/bookings")}
        >
          <Text style={styles.link}>Go to my bookings</Text>
        </Pressable>
      </View>
    );
  }

  const hours = (toMin(booking.endTime) - toMin(booking.startTime)) / 60;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.badge}>
        <Text style={styles.check}>✓</Text>
      </View>
      <Text style={styles.title}>Booking confirmed</Text>
      <Text style={styles.muted}>
        Reference BK-{String(booking.id).padStart(5, "0")}
      </Text>

      <View style={styles.card}>
        <Text style={styles.venue}>{booking.venueName}</Text>
        <Row label="Sport" value={booking.activity} />
        <Row label="Court" value={`Court ${booking.courtNumber}`} />
        <Row label="Date" value={formatDate(booking.date)} />
        <Row
          label="Time"
          value={`${booking.startTime} – ${booking.endTime} (${hours} ${hours === 1 ? "hour" : "hours"})`}
        />
        <Row label="Contact" value={booking.contactNumber} />
        <View style={styles.divider} />
        <View style={styles.row}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>₱{booking.totalPrice}</Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        style={styles.button}
        onPress={() => router.replace("/bookings")}
      >
        <Text style={styles.buttonText}>View my bookings</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        style={styles.secondary}
        onPress={() => router.replace("/courts")}
      >
        <Text style={styles.secondaryText}>Book another court</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { padding: 20, paddingBottom: 40, alignItems: "center", gap: 10 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#F8FAFC",
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#ECFDF5",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  check: { fontSize: 32, color: "#059669", fontWeight: "700" },
  title: { fontSize: 24, fontWeight: "700", color: "#1E293B" },
  muted: { fontSize: 13, color: "#64748B" },
  link: { color: "#059669", fontSize: 14, fontWeight: "600" },
  card: {
    alignSelf: "stretch",
    marginTop: 12,
    padding: 18,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 10,
  },
  venue: { fontSize: 17, fontWeight: "700", color: "#1E293B" },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 16 },
  rowLabel: { fontSize: 14, color: "#64748B" },
  rowValue: {
    flex: 1,
    textAlign: "right",
    fontSize: 14,
    fontWeight: "600",
    color: "#334155",
  },
  divider: { height: 1, backgroundColor: "#E2E8F0" },
  totalLabel: { fontSize: 15, fontWeight: "700", color: "#1E293B" },
  totalValue: { fontSize: 20, fontWeight: "700", color: "#059669" },
  button: {
    alignSelf: "stretch",
    marginTop: 12,
    backgroundColor: "#059669",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  secondary: {
    alignSelf: "stretch",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  secondaryText: { color: "#334155", fontSize: 16, fontWeight: "600" },
});

export default withScreenTransition(BookingConfirmedScreen);
