import { Alert, Platform } from "react-native";

type DestructiveConfirmation = {
  title: string;
  message: string;
  cancelLabel: string;
  confirmLabel: string;
  onConfirm: () => void;
};

export function confirmDestructiveAction({
  title,
  message,
  cancelLabel,
  confirmLabel,
  onConfirm,
}: DestructiveConfirmation): void {
  if (Platform.OS === "web") {
    if (
      typeof window !== "undefined" &&
      window.confirm(`${title}\n\n${message}`)
    ) {
      onConfirm();
    }
    return;
  }

  Alert.alert(title, message, [
    { text: cancelLabel, style: "cancel" },
    { text: confirmLabel, style: "destructive", onPress: onConfirm },
  ]);
}
