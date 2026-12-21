import { withScreenTransition } from "@/components/ScreenTransition";
import CourtPhotoGallery from "@/components/CourtPhotoGallery";
import { useAuth } from "@/context/auth";
import { getVenues } from "@/database/db";
import type { Booking, Venue } from "@/database/types";
import { bookingService } from "@/services/BookingService";
import { confirmDestructiveAction } from "@/utils/confirmation";
import { Redirect, router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

async function fetchDashboardData() {
  const [venues, bookings] = await Promise.all([
    getVenues(),
    bookingService.getAllBookings(),
  ]);
  return { venues, bookings };
}

function AdminScreen() {
  const { user, logout } = useAuth();
  const [venues, setVenues] = useState<Venue[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [activeDashboardTab, setActiveDashboardTab] = useState<"venues" | "bookings">("venues");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadDashboard() {
    setIsLoading(true);
    setError(null);

    try {
      const data = await fetchDashboardData();
      setVenues(data.venues);
      setBookings(data.bookings);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load dashboard data.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleCancelBooking(booking: Booking) {
    confirmDestructiveAction({
      title: "Cancel booking?",
      message: `Cancel ${booking.venueName ?? "Venue"} (Court ${booking.courtNumber}) on ${booking.date}?`,
      cancelLabel: "Keep",
      confirmLabel: "Cancel booking",
      onConfirm: () => {
        void bookingService
          .cancelBooking(booking.id)
          .then(loadDashboard)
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

  useEffect(() => {
    let isActive = true;

    fetchDashboardData()
      .then((data) => {
        if (isActive) {
          setVenues(data.venues);
          setBookings(data.bookings);
        }
      })
      .catch((err: unknown) => {
        if (isActive) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load dashboard data.",
          );
        }
      })
      .finally(() => {
        if (isActive) {
          setIsLoading(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, []);

  const confirmedCount = bookings.filter(
    (booking) => booking.status === "confirmed",
  ).length;

  if (!user) {
    return <Redirect href="/login" />;
  }
  if (user.role !== "admin") {
    return <Redirect href="/user" />;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>SPORTS COURT BOOKING</Text>
          <Text style={styles.title}>Admin Dashboard</Text>
          <Text style={styles.greeting}>
            Welcome, {user?.name ?? "Administrator"}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={logout}
          style={({ pressed }) => [
            styles.logoutButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Overview</Text>
        <Pressable
          accessibilityRole="button"
          disabled={isLoading}
          onPress={() => {
            void loadDashboard();
          }}
          style={({ pressed }) => [
            styles.refreshButton,
            (pressed || isLoading) && styles.buttonPressed,
          ]}
        >
          <Text style={styles.refreshText}>
            {isLoading ? "Refreshing..." : "Refresh"}
          </Text>
        </Pressable>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Venues</Text>
          <Text style={styles.statValue}>{isLoading ? "—" : venues.length}</Text>
          <Text style={styles.statHint}>Available in the app</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Confirmed bookings</Text>
          <Text style={styles.statValue}>
            {isLoading ? "—" : confirmedCount}
          </Text>
          <Text style={styles.statHint}>Currently active</Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/admin-venues")}
        style={({ pressed }) => [
          styles.manageButton,
          pressed && styles.buttonPressed,
        ]}
      >
        <Text style={styles.manageButtonText}>Manage Venues</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/admin-maintenance")}
        style={({ pressed }) => [
          styles.manageButton,
          pressed && styles.buttonPressed,
        ]}
      >
        <Text style={styles.manageButtonText}>Manage Maintenance</Text>
      </Pressable>

      {error ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Couldn’t load dashboard</Text>
          <Text style={styles.errorMessage}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.dashboardTabs}>
        <Pressable accessibilityRole="button" onPress={() => setActiveDashboardTab("venues")} style={[styles.dashboardTab, activeDashboardTab === "venues" && styles.dashboardTabActive]}>
          <Text style={[styles.dashboardTabText, activeDashboardTab === "venues" && styles.dashboardTabTextActive]}>Venues ({venues.length})</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => setActiveDashboardTab("bookings")} style={[styles.dashboardTab, activeDashboardTab === "bookings" && styles.dashboardTabActive]}>
          <Text style={[styles.dashboardTabText, activeDashboardTab === "bookings" && styles.dashboardTabTextActive]}>Bookings ({bookings.length})</Text>
        </Pressable>
      </View>

      {activeDashboardTab === "venues" && isLoading && venues.length === 0 ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator color="#059669" />
          <Text style={styles.loadingText}>Loading venues...</Text>
        </View>
      ) : activeDashboardTab === "venues" && venues.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No venues yet</Text>
          <Text style={styles.emptyMessage}>Add venues to make them available for booking.</Text>
        </View>
      ) : activeDashboardTab === "venues" ? (
        <>
          {venues.map((venue) => (
            <View key={venue.id} style={styles.venueCard}>
              <CourtPhotoGallery sports={venue.sports} venuePhotos={venue.photos} compact />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`View ${venue.name} details`}
                onPress={() => router.push({ pathname: "/admin-venue-details", params: { id: String(venue.id) } })}
                style={({ pressed }) => [styles.venueDetailsLink, pressed && styles.buttonPressed]}
              >
                <View style={styles.bookingDetails}>
                  <Text style={styles.bookingVenue}>{venue.name}</Text>
                  <Text style={styles.bookingMeta}>{venue.location}</Text>
                  <Text style={styles.bookingMeta}>
                    {venue.sports.join(", ")} · {venue.openTime}–{venue.closeTime}
                  </Text>
                </View>
                <View style={styles.venueSummary}>
                  <Text style={styles.venuePrice}>₱{venue.pricePerHour}/hr</Text>
                  <Text style={styles.bookingMeta}>
                    {venue.courtCount} {venue.courtCount === 1 ? "court" : "courts"}
                  </Text>
                </View>
              </Pressable>
            </View>
          ))}
        </>
      ) : null}

      {activeDashboardTab === "bookings" && isLoading && bookings.length === 0 ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator color="#059669" />
          <Text style={styles.loadingText}>Loading bookings...</Text>
        </View>
      ) : activeDashboardTab === "bookings" && bookings.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No bookings yet</Text>
          <Text style={styles.emptyMessage}>
            New bookings will appear here.
          </Text>
        </View>
      ) : activeDashboardTab === "bookings" ? (
        bookings.map((booking) => (
          <View key={booking.id} style={styles.bookingCard}>
            <View style={styles.bookingDetails}>
              <Text style={styles.bookingVenue}>
                {booking.venueName ?? "Venue"}
              </Text>
              <Text style={styles.bookingMeta}>
                {booking.activity} · {booking.date}
              </Text>
              <Text style={styles.bookingMeta}>
                {booking.startTime}–{booking.endTime} · Court{" "}
                {booking.courtNumber}
              </Text>
            </View>
            <View style={styles.bookingActions}>
              <Text
                style={[
                  styles.status,
                  booking.status === "confirmed"
                    ? styles.confirmedStatus
                    : styles.cancelledStatus,
                ]}
              >
                {booking.status}
              </Text>
              {booking.status === "confirmed" ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => handleCancelBooking(booking)}
                  style={({ pressed }) => [
                    styles.cancelButton,
                    pressed && styles.buttonPressed,
                  ]}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ))
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  content: {
    padding: 20,
    paddingTop: 28,
    paddingBottom: 36,
    gap: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    color: "#059669",
  },
  title: {
    marginTop: 4,
    fontSize: 25,
    fontWeight: "700",
    color: "#1E293B",
  },
  greeting: {
    marginTop: 4,
    fontSize: 14,
    color: "#64748B",
  },
  logoutButton: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  logoutText: {
    color: "#334155",
    fontSize: 13,
    fontWeight: "600",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1E293B",
  },
  sectionMeta: {
    color: "#64748B",
    fontSize: 13,
  },
  refreshButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#ECFDF5",
  },
  refreshText: {
    color: "#047857",
    fontSize: 13,
    fontWeight: "600",
  },
  buttonPressed: {
    opacity: 0.6,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
  },
  statCard: {
    flex: 1,
    minHeight: 116,
    justifyContent: "center",
    padding: 16,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  statLabel: {
    color: "#64748B",
    fontSize: 13,
    fontWeight: "600",
  },
  statValue: {
    marginTop: 7,
    color: "#1E293B",
    fontSize: 30,
    fontWeight: "700",
  },
  statHint: {
    marginTop: 2,
    color: "#94A3B8",
    fontSize: 12,
  },
  errorCard: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#FEF2F2",
    gap: 4,
  },
  errorTitle: {
    color: "#991B1B",
    fontWeight: "700",
  },
  errorMessage: {
    color: "#B91C1C",
    fontSize: 13,
  },
  loadingCard: {
    minHeight: 100,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
  },
  loadingText: {
    color: "#64748B",
    fontSize: 13,
  },
  emptyCard: {
    padding: 18,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  emptyTitle: {
    color: "#334155",
    fontSize: 15,
    fontWeight: "600",
  },
  emptyMessage: {
    marginTop: 5,
    color: "#64748B",
    fontSize: 13,
  },
  bookingCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    padding: 15,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  bookingDetails: {
    flex: 1,
    gap: 4,
  },
  venueCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "stretch",
    gap: 12,
    padding: 15,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  venueDetailsLink: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  dashboardTabs: { flexDirection: "row", padding: 4, borderRadius: 11, backgroundColor: "#E2E8F0", gap: 4 },
  dashboardTab: { flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 8 },
  dashboardTabActive: { backgroundColor: "#FFFFFF" },
  dashboardTabText: { color: "#64748B", fontSize: 13, fontWeight: "600" },
  dashboardTabTextActive: { color: "#047857" },
  venueSummary: { alignItems: "flex-end", justifyContent: "center", gap: 4 },
  venuePrice: { color: "#059669", fontSize: 14, fontWeight: "700" },
  bookingVenue: {
    color: "#1E293B",
    fontSize: 15,
    fontWeight: "700",
  },
  bookingMeta: {
    color: "#64748B",
    fontSize: 12,
  },
  status: {
    overflow: "hidden",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  confirmedStatus: {
    color: "#047857",
    backgroundColor: "#ECFDF5",
  },
  cancelledStatus: {
    color: "#B91C1C",
    backgroundColor: "#FEF2F2",
  },
  bookingActions: {
    alignItems: "flex-end",
    gap: 6,
  },
  cancelButton: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#FECACA",
    backgroundColor: "#FEF2F2",
  },
  cancelButtonText: {
    color: "#B91C1C",
    fontSize: 12,
    fontWeight: "600",
  },
  manageButton: {
    backgroundColor: "#059669",
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
  },
  manageButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
});

export default withScreenTransition(AdminScreen);
