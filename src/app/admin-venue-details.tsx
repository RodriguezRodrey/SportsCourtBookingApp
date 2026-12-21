import { withScreenTransition } from "@/components/ScreenTransition";
import CourtPhotoGallery from "@/components/CourtPhotoGallery";
import { useAuth } from "@/context/auth";
import { getVenueById } from "@/database/db";
import type { Venue } from "@/database/types";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";

function AdminVenueDetailsScreen() {
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [venue, setVenue] = useState<Venue | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getVenueById(Number(id))
      .then((result) => {
        if (active) setVenue(result);
      })
      .catch(() => {
        if (active) setVenue(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (!user) return <Redirect href="/login" />;
  if (user.role !== "admin") return <Redirect href="/user" />;

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color="#059669" /></View>;
  }
  if (!venue) {
    return <View style={styles.center}><Text style={styles.muted}>Venue not found.</Text></View>;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <CourtPhotoGallery sports={venue.sports} venuePhotos={venue.photos} />
      <Text style={styles.title}>{venue.name}</Text>
      <Text style={styles.muted}>{venue.location}</Text>
      <View style={styles.infoCard}>
        <Text style={styles.price}>₱{venue.pricePerHour}/hr</Text>
        <Text style={styles.info}>{venue.sports.join(", ")}</Text>
        <Text style={styles.info}>Open {venue.openTime}–{venue.closeTime}</Text>
        <Text style={styles.info}>{venue.courtCount} {venue.courtCount === 1 ? "court" : "courts"}</Text>
        {venue.description ? <Text style={styles.description}>{venue.description}</Text> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { padding: 20, paddingBottom: 40, gap: 10 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#F8FAFC" },
  title: { fontSize: 24, fontWeight: "700", color: "#1E293B" },
  muted: { fontSize: 14, color: "#64748B" },
  infoCard: { marginTop: 8, padding: 16, gap: 8, borderRadius: 14, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2E8F0" },
  price: { fontSize: 18, fontWeight: "700", color: "#059669" },
  info: { fontSize: 14, color: "#334155" },
  description: { marginTop: 4, fontSize: 14, lineHeight: 21, color: "#64748B" },
});

export default withScreenTransition(AdminVenueDetailsScreen);
