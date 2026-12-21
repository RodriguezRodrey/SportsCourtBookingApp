import {
  getBookingById,
  getBookingsForVenueOnDate,
  getMaintenanceByVenue,
  getVenueById,
  rescheduleBooking,
  type RescheduleResult,
} from "@/database/db";
import type { Booking, Maintenance, Venue } from "@/database/types";
import { useAuth } from "@/context/auth";
import { VenueModel } from "@/models/VenueModel";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

const DAY_COUNT = 14;
const DURATIONS = [1, 2, 3, 4];

const toDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const toHHMM = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

const ERROR_MESSAGES: Record<
  Extract<RescheduleResult, { ok: false }>["reason"],
  string
> = {
  BOOKING_NOT_FOUND: "This booking could not be found.",
  NOT_BOOKING_OWNER: "You can only reschedule your own bookings.",
  BOOKING_NOT_UPCOMING: "Only upcoming confirmed bookings can be rescheduled.",
  INVALID_DATE: "Choose a valid date that is today or later.",
  INVALID_TIME: "Choose a valid time range.",
  INVALID_COURT: "That court is not available at this venue.",
  OUT_OF_HOURS: "That time is outside the venue's opening hours.",
  MAINTENANCE: "The court is closed for maintenance at that time.",
  COURT_TAKEN: "Someone just booked that court and time.",
  CONTACT_BUSY: "This contact number already has an overlapping booking.",
};

export default function RescheduleBookingScreen() {
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const bookingId = Number(id);
  const dates = useMemo(() => {
    const today = new Date();
    return Array.from({ length: DAY_COUNT }, (_, index) => {
      const date = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() + index,
      );
      return {
        key: toDateKey(date),
        label:
          index === 0
            ? "Today"
            : date.toLocaleDateString("en-PH", {
                weekday: "short",
                day: "numeric",
                month: "short",
              }),
      };
    });
  }, []);

  const [booking, setBooking] = useState<Booking | null>(null);
  const [venue, setVenue] = useState<Venue | null>(null);
  const [maintenance, setMaintenance] = useState<Maintenance[]>([]);
  const [dayBookings, setDayBookings] = useState<Booking[]>([]);
  const [date, setDate] = useState(dates[0].key);
  const [court, setCourt] = useState(1);
  const [start, setStart] = useState<number | null>(null);
  const [hours, setHours] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const found = await getBookingById(bookingId);
        if (!active) return;
        if (!found || found.userId !== user?.id) {
          setError("We couldn't find that booking.");
          return;
        }
        if (found.status !== "confirmed") {
          setError("Only confirmed bookings can be rescheduled.");
          return;
        }
        const [foundVenue, closures] = await Promise.all([
          getVenueById(found.venueId),
          getMaintenanceByVenue(found.venueId),
        ]);
        if (!active) return;
        if (!foundVenue) {
          setError("This venue no longer exists.");
          return;
        }
        setBooking(found);
        setVenue(foundVenue);
        setMaintenance(closures);
        setDate(found.date);
        setCourt(found.courtNumber);
        setHours(
          Math.max(
            1,
            (VenueModel.toMinutes(found.endTime) -
              VenueModel.toMinutes(found.startTime)) /
              60,
          ),
        );
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load booking.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [bookingId, user?.id]);

  useEffect(() => {
    if (!booking) return;
    let active = true;
    getBookingsForVenueOnDate(booking.venueId, date)
      .then((rows) => {
        if (active) setDayBookings(rows);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load availability.");
        }
      });
    return () => {
      active = false;
    };
  }, [booking, date]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#059669" />
      </View>
    );
  }

  if (!booking || !venue) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>{error ?? "Booking unavailable."}</Text>
        <Pressable accessibilityRole="button" onPress={() => router.replace("/bookings")}>
          <Text style={styles.link}>Back to my bookings</Text>
        </Pressable>
      </View>
    );
  }

  const currentBooking = booking;
  const currentVenue = venue;
  const openMinutes = VenueModel.toMinutes(venue.openTime);
  const closeMinutes = VenueModel.toMinutes(venue.closeTime);
  const now = new Date();
  const todayKey = toDateKey(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const blockedBookings = dayBookings.filter((item) => item.id !== booking.id);
  const blocked = [
    ...blockedBookings
      .filter((item) => item.courtNumber === court)
      .map((item) => ({
        start: VenueModel.toMinutes(item.startTime),
        end: VenueModel.toMinutes(item.endTime),
      })),
    ...maintenance
      .filter(
        (item) =>
          item.date === date &&
          (item.courtNumber === null || item.courtNumber === court),
      )
      .map((item) => ({
        start: VenueModel.toMinutes(item.startTime),
        end: VenueModel.toMinutes(item.endTime),
      })),
  ];
  const isFree = (slotStart: number, slotEnd: number) =>
    slotStart >= openMinutes &&
    slotEnd <= closeMinutes &&
    !(date === todayKey && slotStart <= nowMinutes) &&
    !blocked.some((item) => item.start < slotEnd && slotStart < item.end);
  const slots: number[] = [];
  for (let time = openMinutes; time + 60 <= closeMinutes; time += 60) {
    slots.push(time);
  }

  async function saveReschedule() {
    if (start === null || !user) {
      setError("Choose a new start time.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const end = start + hours * 60;
      const result = await rescheduleBooking(currentBooking.id, user.id, {
        courtNumber: court,
        date,
        startTime: toHHMM(start),
        endTime: toHHMM(end),
        totalPrice: currentVenue.pricePerHour * hours,
      });
      if (!result.ok) {
        setError(ERROR_MESSAGES[result.reason]);
        return;
      }
      router.replace("/bookings");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reschedule booking.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{venue.name}</Text>
      <Text style={styles.muted}>
        Current: {booking.date}, {booking.startTime}–{booking.endTime}
      </Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Text style={styles.label}>New date</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {dates.map((item) => (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            accessibilityState={{ selected: item.key === date }}
            onPress={() => {
              setDate(item.key);
              setStart(null);
              setError(null);
            }}
            style={[styles.chip, item.key === date && styles.chipActive]}
          >
            <Text style={[styles.chipText, item.key === date && styles.chipTextActive]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {venue.courtCount > 1 ? (
        <>
          <Text style={styles.label}>Court</Text>
          <View style={styles.wrap}>
            {venue.courtCount &&
              Array.from({ length: venue.courtCount }, (_, index) => index + 1).map(
                (courtNumber) => (
                  <Pressable
                    key={courtNumber}
                    accessibilityRole="button"
                    accessibilityState={{ selected: courtNumber === court }}
                    onPress={() => {
                      setCourt(courtNumber);
                      setStart(null);
                    }}
                    style={[styles.chip, courtNumber === court && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        courtNumber === court && styles.chipTextActive,
                      ]}
                    >
                      Court {courtNumber}
                    </Text>
                  </Pressable>
                ),
              )}
          </View>
        </>
      ) : null}

      <Text style={styles.label}>New start time</Text>
      <View style={styles.wrap}>
        {slots.map((slot) => {
          const disabled = !isFree(slot, slot + 60);
          return (
            <Pressable
              key={slot}
              accessibilityRole="button"
              accessibilityState={{ selected: slot === start, disabled }}
              disabled={disabled}
              onPress={() => {
                setStart(slot);
                setHours(1);
                setError(null);
              }}
              style={[
                styles.chip,
                slot === start && styles.chipActive,
                disabled && styles.chipDisabled,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  slot === start && styles.chipTextActive,
                  disabled && styles.chipTextDisabled,
                ]}
              >
                {toHHMM(slot)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {start !== null ? (
        <>
          <Text style={styles.label}>Duration</Text>
          <View style={styles.wrap}>
            {DURATIONS.map((duration) => {
              const disabled = !isFree(start, start + duration * 60);
              return (
                <Pressable
                  key={duration}
                  accessibilityRole="button"
                  accessibilityState={{ selected: duration === hours, disabled }}
                  disabled={disabled}
                  onPress={() => setHours(duration)}
                  style={[
                    styles.chip,
                    duration === hours && styles.chipActive,
                    disabled && styles.chipDisabled,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      duration === hours && styles.chipTextActive,
                      disabled && styles.chipTextDisabled,
                    ]}
                  >
                    {duration} {duration === 1 ? "hour" : "hours"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      <View style={styles.summary}>
        <Text style={styles.summaryText}>
          {start === null
            ? "Choose a start time"
            : `${toHHMM(start)}–${toHHMM(start + hours * 60)}`}
        </Text>
        <Text style={styles.summaryPrice}>
          ₱{start === null ? 0 : venue.pricePerHour * hours}
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        disabled={start === null || saving}
        onPress={() => void saveReschedule()}
        style={[styles.button, (start === null || saving) && styles.buttonDisabled]}
      >
        <Text style={styles.buttonText}>
          {saving ? "Saving..." : "Save new booking time"}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { padding: 20, paddingBottom: 40, gap: 10 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 24,
    backgroundColor: "#F8FAFC",
  },
  title: { fontSize: 23, fontWeight: "700", color: "#1E293B" },
  muted: { fontSize: 13, color: "#64748B" },
  label: { marginTop: 6, fontSize: 14, fontWeight: "600", color: "#334155" },
  row: { gap: 8, alignItems: "center" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: "#E2E8F0",
  },
  chipActive: { backgroundColor: "#059669" },
  chipDisabled: { backgroundColor: "#F1F5F9" },
  chipText: { color: "#334155", fontSize: 13, fontWeight: "600" },
  chipTextActive: { color: "#FFFFFF" },
  chipTextDisabled: { color: "#94A3B8" },
  error: {
    padding: 11,
    borderRadius: 9,
    color: "#B91C1C",
    backgroundColor: "#FEF2F2",
    fontSize: 13,
  },
  summary: {
    marginTop: 8,
    padding: 14,
    borderRadius: 11,
    backgroundColor: "#ECFDF5",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryText: { color: "#334155", fontSize: 14, fontWeight: "600" },
  summaryPrice: { color: "#047857", fontSize: 19, fontWeight: "700" },
  button: {
    marginTop: 4,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: "#059669",
  },
  buttonDisabled: { opacity: 0.55 },
  buttonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  link: { color: "#059669", fontSize: 14, fontWeight: "600" },
});
