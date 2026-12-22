import { Image, StyleSheet, type ImageStyle, type StyleProp } from "react-native";

type CourtPhotoProps = { photos?: string[]; style?: StyleProp<ImageStyle> };
export const SAMPLE_COURT_PHOTOS = [
  require("../../assets/images/courts/basketball.jpg"),
  require("../../assets/images/courts/tennis.jpg"),
  require("../../assets/images/courts/racquet-court.jpg"),
];

export default function CourtPhoto({ photos = [], style }: CourtPhotoProps) {
  const source = photos[0] ? { uri: photos[0] } : SAMPLE_COURT_PHOTOS[0];
  return <Image source={source} resizeMode="cover" style={[styles.image, style]} />;
}

const styles = StyleSheet.create({
  image: { width: "100%", height: 150, borderRadius: 12, backgroundColor: "#E2E8F0" },
});
