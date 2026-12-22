import { withScreenTransition } from "@/components/ScreenTransition";
import { Redirect } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type ScrollViewInstance,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { File, Paths } from "expo-file-system";

import { useAuth } from "@/context/auth";
import { VenueService } from "@/services/VenueService";
import MaintenanceDateTimeField from "@/components/MaintenanceDateTimeField";
import type { Venue } from "@/database/types";
import { confirmDestructiveAction } from "@/utils/confirmation";

const venueService = new VenueService();

function DropdownField({
  label,
  placeholder,
  options,
  selected,
  onChange,
  multiple = false,
  numeric = false,
}: {
  label: string;
  placeholder: string;
  options: string[];
  selected: string[];
  onChange: (values: string[]) => void;
  multiple?: boolean;
  numeric?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const value = selected.join(", ");

  function addOption() {
    const next = draft.trim();
    if (!next) return;
    onChange(multiple ? [...new Set([...selected, next])] : [next]);
    setDraft("");
    setAdding(false);
    if (!multiple) setOpen(false);
  }

  return (
    <View style={styles.dropdownWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((current) => !current)}
        style={styles.dropdownTrigger}
      >
        <Text style={[styles.dropdownValue, !value && styles.dropdownPlaceholder]}>
          {value || placeholder}
        </Text>
        <Text style={styles.dropdownArrow}>{open ? "▲" : "▼"}</Text>
      </Pressable>
      {open ? (
        <View style={styles.dropdownMenu}>
          <ScrollView nestedScrollEnabled style={styles.dropdownOptions}>
            {options.map((option) => {
              const active = selected.includes(option);
              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    if (multiple) {
                      onChange(
                        active
                          ? selected.filter((item) => item !== option)
                          : [...selected, option],
                      );
                    } else {
                      onChange([option]);
                      setOpen(false);
                    }
                  }}
                  style={[styles.dropdownOption, active && styles.dropdownOptionActive]}
                >
                  <Text style={styles.dropdownOptionText}>
                    {multiple ? `${active ? "✓ " : "○ "}${option}` : option}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {adding ? (
            <View style={styles.addOptionRow}>
              <TextInput
                style={[styles.input, styles.addOptionInput]}
                placeholder={
                  numeric && label === "Price / hr"
                    ? "Enter price per hour"
                    : `Enter ${label.toLowerCase()}`
                }
                keyboardType={numeric ? "decimal-pad" : "default"}
                value={draft}
                onChangeText={setDraft}
              />
              <Pressable accessibilityRole="button" onPress={addOption} style={styles.addOptionButton}>
                <Text style={styles.addOptionText}>Add</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => setAdding(true)}
              style={styles.addNewOption}
            >
              <Text style={styles.addNewOptionText}>+ Add new {label.toLowerCase()}</Text>
            </Pressable>
          )}
        </View>
      ) : null}
    </View>
  );
}

function AdminVenuesScreen() {
  const { user } = useAuth();
  const scrollViewRef = useRef<ScrollViewInstance>(null);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingVenueId, setEditingVenueId] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [sportsText, setSportsText] = useState("");
  const [priceText, setPriceText] = useState("");
  const [openTime, setOpenTime] = useState("08:00");
  const [closeTime, setCloseTime] = useState("22:00");
  const [courtsText, setCourtsText] = useState("1");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [isPickingPhotos, setIsPickingPhotos] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locationOptions = [...new Set(venues.map((venue) => venue.location))].sort();
  const sportOptions = [...new Set(venues.flatMap((venue) => venue.sports))].sort();
  const priceOptions = [...new Set(venues.map((venue) => String(venue.pricePerHour)))].sort(
    (left, right) => Number(left) - Number(right),
  );
  const courtCountOptions = [...new Set(venues.map((venue) => String(venue.courtCount)))].sort(
    (left, right) => Number(left) - Number(right),
  );

  async function loadVenues() {
    const rows = await venueService.getVenues();
    setVenues(rows);
  }

  useEffect(() => {
    let isActive = true;

    venueService
      .getVenues()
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
    return <Redirect href="/courts" />;
  }

  function resetForm() {
    setEditingVenueId(null);
    setName("");
    setLocation("");
    setSportsText("");
    setPriceText("");
    setOpenTime("08:00");
    setCloseTime("22:00");
    setCourtsText("1");
    setDescription("");
    setPhotos([]);
    setError(null);
  }

  function startEditingVenue(venue: Venue) {
    setEditingVenueId(venue.id);
    setName(venue.name);
    setLocation(venue.location);
    setSportsText(venue.sports.join(", "));
    setPriceText(String(venue.pricePerHour));
    setOpenTime(venue.openTime);
    setCloseTime(venue.closeTime);
    setCourtsText(String(venue.courtCount));
    setDescription(venue.description ?? "");
    setPhotos(venue.photos);
    setError(null);
    setShowForm(true);
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });
  }

  async function handleAddPhotos() {
    const remaining = 6 - photos.length;
    if (remaining <= 0) return;
    setIsPickingPhotos(true);
    setError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        quality: 0.75,
        base64: Platform.OS === "web",
      });
      if (result.canceled) return;

      const savedPhotos = await Promise.all(
        result.assets.slice(0, remaining).map(async (asset, index) => {
          if (Platform.OS === "web") {
            if (!asset.base64) throw new Error("Could not read the selected photo.");
            return `data:${asset.mimeType ?? "image/jpeg"};base64,${asset.base64}`;
          }
          const extension = asset.fileName?.split(".").pop()?.toLowerCase() || "jpg";
          const destination = new File(
            Paths.document,
            `venue-photo-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}.${extension}`,
          );
          await new File(asset.uri).copy(destination);
          return destination.uri;
        }),
      );
      setPhotos((current) => [...current, ...savedPhotos]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add venue photos.");
    } finally {
      setIsPickingPhotos(false);
    }
  }

  async function handleSaveVenue() {
    const sports = sportsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const pricePerHour = Number(priceText);
    const courtCount = Number(courtsText);

    setError(null);
    setIsSaving(true);
    try {
      const input = {
        name,
        location,
        sports,
        pricePerHour,
        openTime,
        closeTime,
        courtCount,
        bookingLink: null,
        description: description.trim() || null,
        photos,
      };

      if (editingVenueId === null) {
        await venueService.createVenue(input);
      } else {
        const currentVenue = venues.find((venue) => venue.id === editingVenueId);
        await venueService.updateVenue(editingVenueId, {
          ...input,
          bookingLink: currentVenue?.bookingLink ?? null,
        });
      }

      resetForm();
      setShowForm(false);
      await loadVenues();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save venue.");
    } finally {
      setIsSaving(false);
    }
  }

  function handleDeleteVenue(venue: Venue) {
    confirmDestructiveAction({
      title: "Delete venue?",
      message: `Remove "${venue.name}" and all its bookings?`,
      cancelLabel: "Cancel",
      confirmLabel: "Delete",
      onConfirm: () => {
        void venueService
          .deleteVenue(venue.id)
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
    <ScrollView
      ref={scrollViewRef}
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Manage Venues</Text>
        <Pressable
          accessibilityRole="button"
          style={styles.addButton}
          onPress={() => {
            if (showForm) {
              resetForm();
              setShowForm(false);
            } else {
              resetForm();
              setShowForm(true);
            }
          }}
        >
          <Text style={styles.addButtonText}>
            {showForm ? "Close" : "+ Add Venue"}
          </Text>
        </Pressable>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {showForm ? (
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>
            {editingVenueId === null ? "Add venue" : "Edit venue"}
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Venue name"
            value={name}
            onChangeText={setName}
          />
          <DropdownField
            label="Location"
            placeholder="Choose or add a location"
            options={locationOptions}
            selected={location ? [location] : []}
            onChange={(values) => setLocation(values[0] ?? "")}
          />
          <DropdownField
            label="Sports"
            placeholder="Choose or add sports"
            options={sportOptions}
            selected={sportsText.split(",").map((sport) => sport.trim()).filter(Boolean)}
            multiple
            onChange={(values) => setSportsText(values.join(", "))}
          />
          <View style={styles.row}>
            <View style={styles.half}>
              <DropdownField
                label="Price / hr"
                placeholder="Choose or add a price"
                options={priceOptions}
                selected={priceText ? [priceText] : []}
                numeric
                onChange={(values) => setPriceText(values[0] ?? "")}
              />
            </View>
            <View style={styles.half}>
              <DropdownField
                label="Courts"
                placeholder="Choose or add a court count"
                options={courtCountOptions}
                selected={courtsText ? [courtsText] : []}
                numeric
                onChange={(values) => setCourtsText(values[0] ?? "")}
              />
            </View>
          </View>
          <View style={styles.row}>
            <View style={styles.half}>
              <Text style={styles.fieldLabel}>Opens</Text>
              <MaintenanceDateTimeField
                mode="time"
                label="Opening time"
                value={openTime}
                onChange={setOpenTime}
              />
            </View>
            <View style={styles.half}>
              <Text style={styles.fieldLabel}>Closes</Text>
              <MaintenanceDateTimeField
                mode="time"
                label="Closing time"
                value={closeTime}
                onChange={setCloseTime}
              />
            </View>
          </View>
          <TextInput
            style={styles.input}
            placeholder="Description (optional)"
            value={description}
            onChangeText={setDescription}
          />
          <View style={styles.photoSection}>
            <View style={styles.photoHeading}>
              <Text style={styles.fieldLabel}>Venue photos ({photos.length}/6) · at least 1 required</Text>
              <Pressable
                accessibilityRole="button"
                disabled={isPickingPhotos || photos.length >= 6}
                onPress={() => void handleAddPhotos()}
                style={[styles.photoAddButton, (isPickingPhotos || photos.length >= 6) && styles.photoAddDisabled]}
              >
                <Text style={styles.photoAddText}>
                  {isPickingPhotos ? "Adding..." : "+ Add photos"}
                </Text>
              </Pressable>
            </View>
            <Text style={styles.photoHint}>Choose up to 6 photos. Tap × to remove one.</Text>
            {photos.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoList}>
                {photos.map((photo, index) => (
                  <View key={`${index}-${photo.slice(-24)}`} style={styles.photoPreviewWrap}>
                    <Image source={{ uri: photo }} style={styles.photoPreview} />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove photo ${index + 1}`}
                      onPress={() => setPhotos((current) => current.filter((_, photoIndex) => photoIndex !== index))}
                      style={styles.removePhotoButton}
                    >
                      <Text style={styles.removePhotoText}>×</Text>
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            ) : null}
          </View>

          <Pressable
            accessibilityRole="button"
            style={styles.saveButton}
            disabled={isSaving}
            onPress={() => void handleSaveVenue()}
          >
            <Text style={styles.saveButtonText}>
              {isSaving
                ? "Saving..."
                : editingVenueId === null
                  ? "Save Venue"
                  : "Save Changes"}
            </Text>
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
            style={styles.editButton}
            onPress={() => startEditingVenue(venue)}
          >
            <Text style={styles.editButtonText}>Edit</Text>
          </Pressable>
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
  photoSection: { gap: 6 },
  photoHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  photoAddButton: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 8, backgroundColor: "#ECFDF5" },
  photoAddDisabled: { opacity: 0.5 },
  photoAddText: { color: "#047857", fontSize: 12, fontWeight: "700" },
  photoHint: { color: "#64748B", fontSize: 12 },
  photoList: { gap: 8, paddingVertical: 4 },
  photoPreviewWrap: { position: "relative" },
  photoPreview: { width: 88, height: 68, borderRadius: 8, backgroundColor: "#E2E8F0" },
  removePhotoButton: {
    position: "absolute",
    top: 3,
    right: 3,
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: "rgba(15, 23, 42, 0.78)",
  },
  removePhotoText: { color: "#FFFFFF", fontSize: 17, lineHeight: 20, fontWeight: "600" },
  formTitle: { fontSize: 16, fontWeight: "700", color: "#1E293B" },
  fieldLabel: { color: "#334155", fontSize: 13, fontWeight: "600" },
  dropdownWrap: { gap: 5 },
  dropdownTrigger: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
  },
  dropdownValue: { flex: 1, color: "#0F172A", fontSize: 14 },
  dropdownPlaceholder: { color: "#94A3B8" },
  dropdownArrow: { color: "#64748B", fontSize: 11 },
  dropdownMenu: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  dropdownOptions: { maxHeight: 180 },
  dropdownOption: { paddingHorizontal: 12, paddingVertical: 10 },
  dropdownOptionActive: { backgroundColor: "#ECFDF5" },
  dropdownOptionText: { color: "#334155", fontSize: 14 },
  addNewOption: { padding: 11, borderTopWidth: 1, borderTopColor: "#E2E8F0" },
  addNewOptionText: { color: "#047857", fontSize: 13, fontWeight: "600" },
  addOptionRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 8, borderTopWidth: 1, borderTopColor: "#E2E8F0" },
  addOptionInput: { flex: 1, minWidth: 0 },
  addOptionButton: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, backgroundColor: "#059669" },
  addOptionText: { color: "#FFFFFF", fontSize: 13, fontWeight: "600" },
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
  editButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
  },
  editButtonText: { color: "#047857", fontSize: 12, fontWeight: "600" },
});

export default withScreenTransition(AdminVenuesScreen);
