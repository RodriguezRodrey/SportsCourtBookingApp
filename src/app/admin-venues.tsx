import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useAuth } from "@/context/auth";
import { createVenue, deleteVenue, getVenues } from "@/database/db";
import type { Venue } from "@/database/types";
import { confirmDestructiveAction } from "@/utils/confirmation";

export default function AdminVenuesScreen() {
  const { user } = useAuth();
  const [venues, setVenues] = useState<Venue[]>([]);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [sportsText, setSportsText] = useState("");
  const [priceText, setPriceText] = useState("");
  const [openTime, setOpenTime] = useState("08:00");
  const [closeTime, setCloseTime] = useState("22:00");
  const [courtsText, setCourtsText] = useState("1");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function loadVenues() {
    const rows = await getVenues();
    setVenues(rows);
  }

  useEffect(() => {
    let isActive = true;

    getVenues()
      .then((rows) => {
        if (isActive) {
          setVenues(rows);
        }
      })
      .catch(console.error);

    return () => {
      isActive = false;
    };
  }, []);

  if (!user) {
    return <Redirect href="/login" />;
  }
  if (user.role !== "admin") {
    return <Redirect href="/user" />;
  }

  async function handleCreateVenue() {
    const sports = sportsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const pricePerHour = Number(priceText);
    const courtCount = Number(courtsText);

    if (
      !name.trim() ||
      !location.trim() ||
      sports.length === 0 ||
      Number.isNaN(pricePerHour) ||
      pricePerHour < 0 ||
      !Number.isInteger(courtCount) ||
      courtCount < 1 ||
      openTime >= closeTime
    ) {
      setError(
        "Fill all required fields (valid price, court count >= 1, and openTime < closeTime).",
      );
      return;
    }

    setError(null);
    await createVenue({
      name: name.trim(),
      location: location.trim(),
      sports,
      pricePerHour,
      openTime: openTime.trim(),
      closeTime: closeTime.trim(),
      courtCount,
      bookingLink: null,
      description: description.trim() || null,
    });

    setName("");
    setLocation("");
    setSportsText("");
    setPriceText("");
    setCourtsText("1");
    setDescription("");
    setShowForm(false);
    await loadVenues();
  }

  function handleDeleteVenue(venue: Venue) {
    confirmDestructiveAction({
      title: "Delete venue?",
      message: `Remove "${venue.name}" and all its bookings?`,
      cancelLabel: "Cancel",
      confirmLabel: "Delete",
      onConfirm: () => {
        void deleteVenue(venue.id)
          .then(loadVenues)
          .catch((err: unknown) => {
            setError(
              err instanceof Error ? err.message : "Could not delete venue.",
            );
          });
      },
    });
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>Manage Venues</Text>
        <Pressable
          accessibilityRole="button"
          style={styles.addButton}
          onPress={() => setShowForm((prev) => !prev)}
        >
          <Text style={styles.addButtonText}>
            {showForm ? "Close" : "+ Add Venue"}
          </Text>
        </Pressable>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {showForm ? (
        <View style={styles.formCard}>
          <TextInput
            style={styles.input}
            placeholder="Venue name"
            value={name}
            onChangeText={setName}
          />
          <TextInput
            style={styles.input}
            placeholder="Location (e.g. Tagum City)"
            value={location}
            onChangeText={setLocation}
          />
          <TextInput
            style={styles.input}
            placeholder="Sports (comma-separated: Basketball, Badminton)"
            value={sportsText}
            onChangeText={setSportsText}
          />
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.half]}
              placeholder="Price / hr"
              keyboardType="numeric"
              value={priceText}
              onChangeText={setPriceText}
            />
            <TextInput
              style={[styles.input, styles.half]}
              placeholder="Courts"
              keyboardType="numeric"
              value={courtsText}
              onChangeText={setCourtsText}
            />
          </View>
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.half]}
              placeholder="Open (08:00)"
              value={openTime}
              onChangeText={setOpenTime}
            />
            <TextInput
              style={[styles.input, styles.half]}
              placeholder="Close (22:00)"
              value={closeTime}
              onChangeText={setCloseTime}
            />
          </View>
          <TextInput
            style={styles.input}
            placeholder="Description (optional)"
            value={description}
            onChangeText={setDescription}
          />

          <Pressable
            accessibilityRole="button"
            style={styles.saveButton}
            onPress={() => {
              void handleCreateVenue();
            }}
          >
            <Text style={styles.saveButtonText}>Save Venue</Text>
          </Pressable>
        </View>
      ) : null}

      {venues.map((venue) => (
        <View key={venue.id} style={styles.card}>
          <View style={styles.cardInfo}>
            <Text style={styles.venueName}>{venue.name}</Text>
            <Text style={styles.meta}>
              {venue.location} · ₱{venue.pricePerHour}/hr · {venue.courtCount}{" "}
              {venue.courtCount === 1 ? "court" : "courts"}
            </Text>
            <Text style={styles.meta}>
              {venue.sports.join(", ")} · {venue.openTime}–{venue.closeTime}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            style={styles.deleteButton}
            onPress={() => handleDeleteVenue(venue)}
          >
            <Text style={styles.deleteButtonText}>Delete</Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { padding: 20, gap: 14 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: { fontSize: 22, fontWeight: "700", color: "#1E293B" },
  addButton: {
    backgroundColor: "#059669",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  addButtonText: { color: "#FFFFFF", fontWeight: "600", fontSize: 13 },
  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  row: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
  input: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#0F172A",
  },
  error: {
    color: "#B91C1C",
    backgroundColor: "#FEF2F2",
    padding: 10,
    borderRadius: 8,
    fontSize: 13,
  },
  saveButton: {
    backgroundColor: "#059669",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 4,
  },
  saveButtonText: { color: "#FFFFFF", fontWeight: "600", fontSize: 15 },
  card: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  cardInfo: { flex: 1, gap: 3 },
  venueName: { fontSize: 16, fontWeight: "700", color: "#1E293B" },
  meta: { fontSize: 13, color: "#64748B" },
  deleteButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  deleteButtonText: {
    color: "#B91C1C",
    fontSize: 12,
    fontWeight: "600",
  },
});
