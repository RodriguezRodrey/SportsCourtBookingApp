// src/app/_layout.tsx
import { AuthProvider, useAuth } from "@/context/auth";
import { Stack } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { initDatabase } from "@/database/db";

function AppNavigator() {
  const { user, isRestoring } = useAuth();

  // Wait until the saved login has been checked
  if (isRestoring) {
    return (
      <View style={styles.statusContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const homeRoute = user?.role === "admin" ? "admin-dashboard" : "courts";
  const userDeniedRoute = user ? "admin-dashboard" : "login";
  const adminDeniedRoute = user ? "courts" : "login";

  return (
    <Stack screenOptions={{ animation: "none" }}>
      {/* Landing Screen */}
      <Stack.Screen name="index" />

      <Stack.Protected guard={!user} redirectTo={homeRoute}>
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
      </Stack.Protected>

      {/* Regular users */}
      <Stack.Protected
        guard={user?.role === "user"}
        redirectTo={userDeniedRoute}
      >
        <Stack.Screen name="courts" options={{ title: "Courts" }} />
        <Stack.Screen name="book" options={{ title: "Book a court" }} />
        <Stack.Screen
          name="review-booking"
          options={{ title: "Review booking" }}
        />
        <Stack.Screen
          name="submit-booking"
          options={{ title: "Final estimate" }}
        />
        <Stack.Screen
          name="booking-confirmed"
          options={{ title: "Booking confirmed", headerBackVisible: false }}
        />
        <Stack.Screen name="bookings" options={{ title: "My bookings" }} />
        <Stack.Screen
          name="reschedule-booking"
          options={{ title: "Reschedule booking" }}
        />
      </Stack.Protected>

      {/* Admin */}
      <Stack.Protected
        guard={user?.role === "admin"}
        redirectTo={adminDeniedRoute}
      >
        <Stack.Screen name="admin-dashboard" />
        <Stack.Screen name="admin-venue-details" options={{ title: "Venue details" }} />
        <Stack.Screen name="admin-venues" />
        <Stack.Screen name="admin-maintenance" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [isDatabaseReady, setIsDatabaseReady] = useState(false);
  const [databaseError, setDatabaseError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function initializeDatabase() {
      try {
        await initDatabase();
        if (isMounted) {
          setIsDatabaseReady(true);
        }
      } catch (error) {
        if (isMounted) {
          setDatabaseError(
            error instanceof Error
              ? error.message
              : "An unknown database error occurred.",
          );
        }
      }
    }

    initializeDatabase();

    return () => {
      isMounted = false;
    };
  }, []);

  if (databaseError) {
    return (
      <View style={styles.statusContainer}>
        <Text style={styles.errorTitle}>Database unavailable</Text>
        <Text style={styles.errorMessage}>{databaseError}</Text>
      </View>
    );
  }

  if (!isDatabaseReady) {
    return (
      <View style={styles.statusContainer}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Preparing the app...</Text>
      </View>
    );
  }

  return (
    <AuthProvider>
      <AppNavigator />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  statusContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  loadingText: {
    marginTop: 12,
    color: "#64748B",
  },
  errorTitle: {
    color: "#B91C1C",
    fontSize: 18,
    fontWeight: "700",
  },
  errorMessage: {
    marginTop: 8,
    color: "#64748B",
    textAlign: "center",
  },
});
