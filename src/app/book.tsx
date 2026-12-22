import { withScreenTransition } from "@/components/ScreenTransition";
// src/app/book.tsx
import {
  getBookingDraft,
  getMaintenanceByVenue,
  getVenueById,
  saveBookingDraft,
} from "@/database/db";
import { bookingService } from "@/services/BookingService";
import type { Booking, Maintenance, Venue } from "@/database/types";
import MaintenanceDateTimeField from "@/components/MaintenanceDateTimeField";
import CourtPhotoGallery from "@/components/CourtPhotoGallery";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/context/auth";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

/* ---------- helpers ---------- */

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const toHHMM = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
// Local date, NOT toISOString() (that is UTC and gives the wrong day in the Philippines).
const toDateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const DAYS = 14;
const DURATIONS = [1, 2, 3, 4];
const PH_MOBILE = /^(09|\+639)\d{9}$/;

function Chip({
  label,
  active,
  disabled,
  onPress,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.chip,
        active && styles.chipActive,
        disabled && styles.chipDisabled,
      ]}
    >
      <Text
        style={[
          styles.chipText,
          active && styles.chipTextActive,
          disabled && styles.chipTextDisabled,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/* ---------- screen ---------- */

function BookScreen() {
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const venueId = Number(id);

  const [venue, setVenue] = useState<Venue | null>(null);
  const [maintenance, setMaintenance] = useState<Maintenance[]>([]);
  const [dayBookings, setDayBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  const [date, setDate] = useState(() => toDateKey(new Date()));
  const [court, setCourt] = useState(1);
  const [activity, setActivity] = useState("");
  const [start, setStart] = useState<number | null>(null);
  const [hours, setHours] = useState(1);
  const [contact, setContact] = useState("");
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /* load venue + maintenance once */
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [v, m, draft] = await Promise.all([
          getVenueById(venueId),
          getMaintenanceByVenue(venueId),
          user ? getBookingDraft(user.id, venueId) : Promise.resolve(null),
        ]);
        if (!active) return;
        setVenue(v);
        setMaintenance(m);
        if (v) {
          setActivity(draft?.activity ?? v.sports[0] ?? "");
          if (draft) {
            setDate(draft.date);
            setCourt(draft.court);
            setStart(draft.start);
            setHours(draft.hours);
            setContact(draft.contact);
          }
        }
        setDraftLoaded(true);
      } catch (e) {
        if (active) {
          setError(e instanceof Error ? e.message : "Could not load venue.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [venueId, user]);

  useEffect(() => {
    if (!user || !venue || !draftLoaded) return;
    const timer = setTimeout(() => {
      void saveBookingDraft(user.id, venueId, { date, court, activity, start, hours, contact }).catch((error: unknown) => {
        setError(error instanceof Error ? error.message : "Could not save booking draft.");
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [user, venue, venueId, draftLoaded, date, court, activity, start, hours, contact]);

  /* load that day's bookings whenever the date changes */
  useEffect(() => {
    let active = true;
    bookingService
      .getBookingsForVenueOnDate(venueId, date)
      .then((rows) => {
        if (active) setDayBookings(rows);
      })
      .catch((e: unknown) => {
        if (active) {
          setError(
            e instanceof Error ? e.message : "Could not load availability.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [venueId, date]);

  /* blocked ranges for the selected court + date */
  const blocks = useMemo(() => {
    const fromBookings = dayBookings
      .filter((b) => b.courtNumber === court)
      .map((b) => ({ s: toMin(b.startTime), e: toMin(b.endTime) }));
    const fromMaint = maintenance
      .filter(
        (m) =>
          m.date === date &&
          (m.courtNumber === null || m.courtNumber === court),
      )
      .map((m) => ({ s: toMin(m.startTime), e: toMin(m.endTime) }));
    return [...fromBookings, ...fromMaint];
  }, [dayBookings, maintenance, court, date]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#059669" />
      </View>
    );
  }
  if (!venue) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>This venue no longer exists.</Text>
      </View>
    );
  }

  const open = toMin(venue.openTime);
  const close = toMin(venue.closeTime);
  const now = new Date();
  const isToday = date === toDateKey(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const isFree = (s: number, e: number) =>
    s >= open &&
    e <= close &&
    !(isToday && s <= nowMin) &&
    !blocks.some((b) => b.s < e && s < b.e);

  const slots: number[] = [];
  for (let t = open; t + 60 <= close; t += 60) slots.push(t);
  const availableSlotCount = slots.filter((time) =>
    isFree(time, time + 60),
  ).length;
  const maxBookableDate = toDateKey(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + DAYS - 1),
  );

  const total = venue.pricePerHour * hours;

  function handleReview() {
    if (!venue) return;
    if (start === null) return setError("Pick a start time.");
    if (!PH_MOBILE.test(contact.trim()))
      return setError("Enter a valid mobile number, like 09171234567.");

    setError(null);
    router.push({
      pathname: "/review-booking",
      params: {
        venueId: String(venue.id),
        court: String(court),
        activity,
        date,
        start: toHHMM(start),
        end: toHHMM(start + hours * 60),
        contact: contact.trim(),
      },
    });
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <CourtPhotoGallery venuePhotos={venue.photos} />
      <Text style={styles.title}>{venue.name}</Text>
      <Text style={styles.muted}>
        {venue.location} • {venue.openTime}–{venue.closeTime} • ₱
        {venue.pricePerHour}/hr
      </Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Text style={styles.label}>Date</Text>
      <MaintenanceDateTimeField
        mode="date"
        label="Booking date"
        value={date}
        onChange={(nextDate) => {
          const todayKey = toDateKey(new Date());
          if (nextDate < todayKey || nextDate > maxBookableDate) {
            setError("Choose a date within the next 14 days.");
            return;
          }
          setDate(nextDate);
          setStart(null);
          setError(null);
        }}
      />

      {venue.courtCount > 1 ? (
        <>
          <Text style={styles.label}>Court</Text>
          <View style={styles.wrap}>
            {Array.from({ length: venue.courtCount }, (_, i) => i + 1).map(
              (n) => (
                <Chip
                  key={n}
                  label={`Court ${n}`}
                  active={n === court}
                  onPress={() => {
                    setCourt(n);
                    setStart(null);
                  }}
                />
              ),
            )}
          </View>
        </>
      ) : null}

      {venue.sports.length > 1 ? (
        <>
          <Text style={styles.label}>Sport</Text>
          <View style={styles.wrap}>
            {venue.sports.map((s) => (
              <Chip
                key={s}
                label={s}
                active={s === activity}
                onPress={() => setActivity(s)}
              />
            ))}
          </View>
        </>
      ) : null}

      <Text style={styles.label}>Start time</Text>
      <MaintenanceDateTimeField
        mode="time"
        label="Start time"
        value={start === null ? "" : toHHMM(start)}
        timeOptions={slots.filter((time) => isFree(time, time + 60)).map(toHHMM)}
        onChange={(value) => {
          const selectedStart = toMin(value);
          if (!isFree(selectedStart, selectedStart + 60)) {
            setStart(null);
            setError("That start time is unavailable. Choose another time.");
            return;
          }
          setStart(selectedStart);
          setHours(1);
          setError(null);
        }}
      />
      {availableSlotCount === 0 ? (
        <Text style={styles.muted}>
          No free slots on this court for this day. Try another date or court.
        </Text>
      ) : null}

      {start !== null ? (
        <>
          <Text style={styles.label}>Duration</Text>
          <View style={styles.wrap}>
            {DURATIONS.map((h) => (
              <Chip
                key={h}
                label={`${h} ${h === 1 ? "hour" : "hours"}`}
                active={h === hours}
                disabled={!isFree(start, start + h * 60)}
                onPress={() => setHours(h)}
              />
            ))}
          </View>
        </>
      ) : null}

      <Text style={styles.label}>Contact number</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. 09171234567"
        placeholderTextColor="#94A3B8"
        keyboardType="phone-pad"
        value={contact}
        onChangeText={setContact}
      />

      <View style={styles.summary}>
        <Text style={styles.summaryText}>
          {start === null
            ? "Pick a start time to see the total"
            : `${toHHMM(start)}–${toHHMM(start + hours * 60)}`}
        </Text>
        <Text style={styles.summaryPrice}>₱{start === null ? 0 : total}</Text>
      </View>

      <Pressable
        accessibilityRole="button"
        style={[styles.button, start === null && styles.buttonDisabled]}
        disabled={start === null}
        onPress={handleReview}
      >
        <Text style={styles.buttonText}>Review booking</Text>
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
    backgroundColor: "#F8FAFC",
  },
  title: { fontSize: 24, fontWeight: "700", color: "#1E293B" },
  muted: { fontSize: 13, color: "#64748B" },
  label: { marginTop: 10, fontSize: 14, fontWeight: "600", color: "#334155" },
  row: { gap: 8 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: "#E2E8F0",
  },
  chipActive: { backgroundColor: "#059669" },
  chipDisabled: { backgroundColor: "#F1F5F9" },
  chipText: { fontSize: 13, fontWeight: "600", color: "#334155" },
  chipTextActive: { color: "#FFFFFF" },
  chipTextDisabled: { color: "#CBD5E1", textDecorationLine: "line-through" },
  input: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
  },
  error: {
    color: "#B91C1C",
    backgroundColor: "#FEF2F2",
    padding: 10,
    borderRadius: 8,
    fontSize: 14,
  },
  summary: {
    marginTop: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#ECFDF5",
  },
  summaryText: { color: "#047857", fontSize: 14, fontWeight: "600" },
  summaryPrice: { color: "#047857", fontSize: 20, fontWeight: "700" },
  button: {
    backgroundColor: "#059669",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 6,
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});

export default withScreenTransition(BookScreen);
