// src/app/book.tsx
import {
  getBookingsForVenueOnDate,
  getMaintenanceByVenue,
  getVenueById,
} from "@/database/db";
import type { Booking, Maintenance, Venue } from "@/database/types";
import { router, useLocalSearchParams } from "expo-router";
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

export default function BookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const venueId = Number(id);

  const [venue, setVenue] = useState<Venue | null>(null);
  const [maintenance, setMaintenance] = useState<Maintenance[]>([]);
  const [dayBookings, setDayBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  const dates = useMemo(() => {
    const today = new Date();
    return Array.from({ length: DAYS }, (_, i) => {
      const d = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() + i,
      );
      return {
        key: toDateKey(d),
        label:
          i === 0
            ? "Today"
            : d.toLocaleDateString("en-PH", {
                weekday: "short",
                day: "numeric",
                month: "short",
              }),
      };
    });
  }, []);

  const [date, setDate] = useState(dates[0].key);
  const [court, setCourt] = useState(1);
  const [activity, setActivity] = useState("");
  const [start, setStart] = useState<number | null>(null);
  const [hours, setHours] = useState(1);
  const [contact, setContact] = useState("");
  const [error, setError] = useState<string | null>(null);

  /* load venue + maintenance once */
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [v, m] = await Promise.all([
          getVenueById(venueId),
          getMaintenanceByVenue(venueId),
        ]);
        if (!active) return;
        setVenue(v);
        setMaintenance(m);
        if (v) setActivity(v.sports[0] ?? "");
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
  }, [venueId]);

  /* load that day's bookings whenever the date changes */
  useEffect(() => {
    let active = true;
    getBookingsForVenueOnDate(venueId, date)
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
      <Text style={styles.title}>{venue.name}</Text>
      <Text style={styles.muted}>
        {venue.location} • {venue.openTime}–{venue.closeTime} • ₱
        {venue.pricePerHour}/hr
      </Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Text style={styles.label}>Date</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {dates.map((d) => (
          <Chip
            key={d.key}
            label={d.label}
            active={d.key === date}
            onPress={() => {
              setDate(d.key);
              setStart(null);
              setError(null);
            }}
          />
        ))}
      </ScrollView>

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
      <View style={styles.wrap}>
        {slots.map((t) => (
          <Chip
            key={t}
            label={toHHMM(t)}
            active={t === start}
            disabled={!isFree(t, t + 60)}
            onPress={() => {
              setStart(t);
              setHours(1);
              setError(null);
            }}
          />
        ))}
      </View>
      {slots.every((t) => !isFree(t, t + 60)) ? (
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
        placeholder="09171234567"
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
