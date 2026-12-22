import { withScreenTransition } from "@/components/ScreenTransition";
import { useAuth } from "@/context/auth";
import {
  addMaintenance,
  deleteMaintenance,
  getMaintenanceByVenue,
  getVenues,
} from "@/database/db";
import MaintenanceDateTimeField from "@/components/MaintenanceDateTimeField";
import type { Maintenance, Venue } from "@/database/types";
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { confirmDestructiveAction } from "@/utils/confirmation";
import { bookingService } from "@/services/BookingService";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const VENUE_DROPDOWN_MAX_VISIBLE = 10;
const VENUE_DROPDOWN_ROW_HEIGHT = 46;

function isValidDate(value: string) {
  if (!DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));

  return (
    parsedDate.getUTCFullYear() === year &&
    parsedDate.getUTCMonth() === month - 1 &&
    parsedDate.getUTCDate() === day
  );
}

function AdminMaintenanceScreen() {
  const { user } = useAuth();
  const [venues, setVenues] = useState<Venue[]>([]);
  const [selectedVenueId, setSelectedVenueId] = useState<number | null>(null);
  const [isVenueMenuOpen, setIsVenueMenuOpen] = useState(false);
  const [maintenance, setMaintenance] = useState<Maintenance[]>([]);
  const [maintenanceVenueId, setMaintenanceVenueId] = useState<number | null>(
    null,
  );
  const [isLoadingVenues, setIsLoadingVenues] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState("");
  const [courtScope, setCourtScope] = useState("all");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [reason, setReason] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [deletingMaintenanceId, setDeletingMaintenanceId] = useState<
    number | null
  >(null);

  useEffect(() => {
    let isActive = true;

    getVenues()
      .then((rows) => {
        if (isActive) {
          setVenues(rows);
          setSelectedVenueId(rows[0]?.id ?? null);
        }
      })
      .catch((err: unknown) => {
        if (isActive) {
          setError(
            err instanceof Error ? err.message : "Could not load venues.",
          );
        }
      })
      .finally(() => {
        if (isActive) setIsLoadingVenues(false);
      });

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    if (selectedVenueId === null) return;

    let isActive = true;

    getMaintenanceByVenue(selectedVenueId)
      .then((rows) => {
        if (isActive) {
          setMaintenance(rows);
          setMaintenanceVenueId(selectedVenueId);
        }
      })
      .catch((err: unknown) => {
        if (isActive) {
          setMaintenance([]);
          setError(
            err instanceof Error
              ? err.message
              : "Could not load maintenance records.",
          );
          setMaintenanceVenueId(selectedVenueId);
        }
      });

    return () => {
      isActive = false;
    };
  }, [selectedVenueId]);

  async function handleAddMaintenance() {
    const venue = venues.find((item) => item.id === selectedVenueId);
    const courtNumber = courtScope === "all" ? null : Number(courtScope);

    if (!venue) {
      setError("Select a venue first.");
      return;
    }

    if (
      !isValidDate(date) ||
      !TIME_PATTERN.test(startTime) ||
      !TIME_PATTERN.test(endTime) ||
      startTime >= endTime
    ) {
      setError("Enter a valid date (YYYY-MM-DD) and time range (HH:MM).");
      return;
    }

    if (
      courtNumber !== null &&
      (!Number.isInteger(courtNumber) ||
        courtNumber < 1 ||
        courtNumber > venue.courtCount)
    ) {
      setError(`Choose a court number from 1 to ${venue.courtCount}.`);
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const bookings = await bookingService.getBookingsForVenueOnDate(
        venue.id,
        date,
      );
      const conflicts = bookings.filter(
        (booking) =>
          (courtNumber === null || booking.courtNumber === courtNumber) &&
          booking.startTime < endTime &&
          startTime < booking.endTime,
      );

      if (conflicts.length > 0) {
        setError(
          `Cannot add this closure because it overlaps confirmed booking(s): ${conflicts
            .map((booking) => `#${booking.id}`)
            .join(", ")}.`,
        );
        return;
      }

      await addMaintenance({
        venueId: venue.id,
        courtNumber,
        date,
        startTime,
        endTime,
        reason: reason.trim() || null,
      });

      const updatedMaintenance = await getMaintenanceByVenue(venue.id);
      setMaintenance(updatedMaintenance);
      setMaintenanceVenueId(venue.id);
      setDate("");
      setCourtScope("all");
      setStartTime("");
      setEndTime("");
      setReason("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not add the maintenance closure.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteClosure(item: Maintenance) {
    setDeletingMaintenanceId(item.id);
    setError(null);

    try {
      await deleteMaintenance(item.id);
      setMaintenance((current) =>
        current.filter((closure) => closure.id !== item.id),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not delete the maintenance closure.",
      );
    } finally {
      setDeletingMaintenanceId(null);
    }
  }

  function confirmDeleteClosure(item: Maintenance) {
    const scope =
      item.courtNumber === null ? "whole venue" : `Court ${item.courtNumber}`;

    confirmDestructiveAction({
      title: "Delete closure?",
      message: `Delete the ${scope} closure on ${item.date} (${item.startTime}–${item.endTime})?`,
      cancelLabel: "Cancel",
      confirmLabel: "Delete",
      onConfirm: () => {
        void deleteClosure(item);
      },
    });
  }

  if (!user) return <Redirect href="/login" />;
  if (user.role !== "admin") return <Redirect href="/courts" />;

  const selectedVenue = venues.find((venue) => venue.id === selectedVenueId);
  const isLoadingMaintenance =
    selectedVenueId !== null && maintenanceVenueId !== selectedVenueId;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>Maintenance Closures</Text>
      <Text style={styles.subtitle}>
        Select a venue to view its scheduled closures.
      </Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {isLoadingVenues ? (
        <ActivityIndicator color="#059669" />
      ) : venues.length === 0 ? (
        <Text style={styles.empty}>
          Add a venue before scheduling closures.
        </Text>
      ) : (
        <>
          <View style={styles.venueDropdown}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Select venue"
              accessibilityState={{ expanded: isVenueMenuOpen }}
              disabled={isSaving}
              onPress={() => setIsVenueMenuOpen((open) => !open)}
              style={({ pressed }) => [
                styles.venueDropdownTrigger,
                (pressed || isSaving) && styles.buttonDisabled,
              ]}
            >
              <Text style={styles.venueDropdownText}>
                {selectedVenue?.name ?? "Select a venue"}
              </Text>
              <Text style={styles.venueDropdownArrow}>
                {isVenueMenuOpen ? "▲" : "▼"}
              </Text>
            </Pressable>

            {isVenueMenuOpen ? (
              <ScrollView
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={
                  venues.length > VENUE_DROPDOWN_MAX_VISIBLE
                }
                style={[
                  styles.venueDropdownMenu,
                  {
                    height:
                      Math.min(venues.length, VENUE_DROPDOWN_MAX_VISIBLE) *
                      VENUE_DROPDOWN_ROW_HEIGHT,
                  },
                ]}
              >
                {venues.map((venue) => {
                  const isSelected = venue.id === selectedVenueId;

                  return (
                    <Pressable
                      key={venue.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      disabled={isSaving}
                      onPress={() => {
                        setError(null);
                        setSelectedVenueId(venue.id);
                        setCourtScope("all");
                        setIsVenueMenuOpen(false);
                      }}
                      style={({ pressed }) => [
                        styles.venueDropdownOption,
                        isSelected && styles.venueDropdownOptionSelected,
                        pressed && styles.buttonDisabled,
                      ]}
                    >
                      <Text style={styles.venueDropdownText}>
                        {venue.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
          </View>

          <Text style={styles.sectionTitle}>
            {selectedVenue?.name ?? "Selected venue"}
          </Text>

          {selectedVenue ? (
            <View style={styles.form}>
              <Text style={styles.formTitle}>Add a closure</Text>
              <MaintenanceDateTimeField
                mode="date"
                label="Closure date"
                value={date}
                onChange={setDate}
              />

              <Text style={styles.fieldLabel}>Closure applies to</Text>
              <View style={styles.venueList}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: courtScope === "all" }}
                  disabled={isSaving}
                  onPress={() => setCourtScope("all")}
                  style={[
                    styles.venueButton,
                    courtScope === "all" && styles.selectedVenueButton,
                  ]}
                >
                  <Text
                    style={[
                      styles.venueButtonText,
                      courtScope === "all" && styles.selectedVenueButtonText,
                    ]}
                  >
                    Whole venue
                  </Text>
                </Pressable>

                {Array.from({ length: selectedVenue.courtCount }, (_, index) =>
                  String(index + 1),
                ).map((court) => (
                  <Pressable
                    key={court}
                    accessibilityRole="button"
                    accessibilityState={{ selected: courtScope === court }}
                    disabled={isSaving}
                    onPress={() => setCourtScope(court)}
                    style={[
                      styles.venueButton,
                      courtScope === court && styles.selectedVenueButton,
                    ]}
                  >
                    <Text
                      style={[
                        styles.venueButtonText,
                        courtScope === court && styles.selectedVenueButtonText,
                      ]}
                    >
                      Court {court}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.inputRow}>
                <View style={styles.inputHalf}>
                  <MaintenanceDateTimeField
                    mode="time"
                    label="Start time"
                    value={startTime}
                    onChange={setStartTime}
                  />
                </View>
                <View style={styles.inputHalf}>
                  <MaintenanceDateTimeField
                    mode="time"
                    label="End time"
                    value={endTime}
                    onChange={setEndTime}
                  />
                </View>
              </View>

              <TextInput
                style={styles.input}
                placeholder="Reason (optional)"
                value={reason}
                onChangeText={setReason}
              />

              <Pressable
                accessibilityRole="button"
                disabled={isSaving}
                onPress={() => void handleAddMaintenance()}
                style={({ pressed }) => [
                  styles.saveButton,
                  (pressed || isSaving) && styles.buttonDisabled,
                ]}
              >
                <Text style={styles.saveButtonText}>
                  {isSaving ? "Saving..." : "Add closure"}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {isLoadingMaintenance ? (
            <ActivityIndicator color="#059669" />
          ) : maintenance.length === 0 ? (
            <Text style={styles.empty}>No closures scheduled.</Text>
          ) : (
            maintenance.map((item) => (
              <View key={item.id} style={styles.card}>
                <Text style={styles.cardTitle}>
                  {item.courtNumber === null
                    ? "Whole venue"
                    : `Court ${item.courtNumber}`}
                </Text>
                <Text style={styles.cardDetail}>
                  {item.date} · {item.startTime}–{item.endTime}
                </Text>
                {item.reason ? (
                  <Text style={styles.cardDetail}>{item.reason}</Text>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Delete closure on ${item.date}`}
                  disabled={deletingMaintenanceId !== null}
                  onPress={() => confirmDeleteClosure(item)}
                  style={[
                    styles.deleteButton,
                    deletingMaintenanceId !== null && styles.buttonDisabled,
                  ]}
                >
                  <Text style={styles.deleteButtonText}>
                    {deletingMaintenanceId === item.id
                      ? "Deleting..."
                      : "Delete"}
                  </Text>
                </Pressable>
              </View>
            ))
          )}
        </>
      )}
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
    paddingTop: 24,
    paddingBottom: 36,
    gap: 14,
  },
  title: {
    color: "#1E293B",
    fontSize: 24,
    fontWeight: "700",
  },
  subtitle: {
    color: "#64748B",
    fontSize: 14,
  },
  venueList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  form: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 12,
  },
  formTitle: {
    color: "#1E293B",
    fontSize: 16,
    fontWeight: "700",
  },
  fieldLabel: {
    color: "#334155",
    fontSize: 13,
    fontWeight: "600",
  },
  input: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 9,
    backgroundColor: "#FFFFFF",
    color: "#0F172A",
    fontSize: 14,
  },
  inputRow: {
    flexDirection: "row",
    gap: 8,
  },
  inputHalf: {
    flex: 1,
  },
  venueDropdown: {
    gap: 6,
  },
  venueDropdownTrigger: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 9,
    backgroundColor: "#FFFFFF",
  },
  venueDropdownText: {
    color: "#0F172A",
    fontSize: 14,
    fontWeight: "500",
  },
  venueDropdownArrow: {
    color: "#64748B",
    fontSize: 12,
  },
  venueDropdownMenu: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 9,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  venueDropdownOption: {
    height: VENUE_DROPDOWN_ROW_HEIGHT,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  venueDropdownOptionSelected: {
    backgroundColor: "#ECFDF5",
  },
  saveButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 9,
    backgroundColor: "#059669",
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  venueButton: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: "#E2E8F0",
  },
  selectedVenueButton: {
    backgroundColor: "#059669",
  },
  venueButtonText: {
    color: "#334155",
    fontSize: 13,
    fontWeight: "600",
  },
  selectedVenueButtonText: {
    color: "#FFFFFF",
  },
  sectionTitle: {
    marginTop: 4,
    color: "#1E293B",
    fontSize: 18,
    fontWeight: "700",
  },
  card: {
    padding: 15,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 5,
  },
  cardTitle: {
    color: "#1E293B",
    fontSize: 15,
    fontWeight: "700",
  },
  cardDetail: {
    color: "#64748B",
    fontSize: 13,
  },
  deleteButton: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  deleteButtonText: {
    color: "#B91C1C",
    fontSize: 13,
    fontWeight: "600",
  },
  empty: {
    color: "#64748B",
    fontSize: 14,
  },
  error: {
    padding: 10,
    borderRadius: 8,
    backgroundColor: "#FEF2F2",
    color: "#B91C1C",
    fontSize: 13,
  },
});

export default withScreenTransition(AdminMaintenanceScreen);
