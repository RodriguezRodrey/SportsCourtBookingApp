import { Image, StyleSheet, type ImageStyle, type ImageSourcePropType, type StyleProp } from "react-native";

const PHOTOS = {
  basketball: require("../../assets/images/courts/basketball.jpg"),
  tennis: require("../../assets/images/courts/tennis.jpg"),
  racquet: require("../../assets/images/courts/racquet-court.jpg"),
};

type CourtPhotoProps = { sports: string[]; photos?: string[]; style?: StyleProp<ImageStyle> };

export function getCourtPhotos(sports: string[], venuePhotos: string[] = []): ImageSourcePropType[] {
  if (venuePhotos.length > 0) return venuePhotos.map((uri) => ({ uri }));
  const normalizedSports = sports.map((sport) => sport.toLowerCase());
  const primary = normalizedSports.some((sport) => sport.includes("tennis"))
    ? "tennis"
    : normalizedSports.some((sport) =>
          ["basketball", "volleyball", "futsal", "football"].some((name) => sport.includes(name)),
        )
      ? "basketball"
      : "racquet";
  const order = [primary, ...Object.keys(PHOTOS).filter((name) => name !== primary)] as (keyof typeof PHOTOS)[];
  return order.map((name) => PHOTOS[name]);
}

export default function CourtPhoto({ sports, photos, style }: CourtPhotoProps) {
  const [source] = getCourtPhotos(sports, photos);

  return <Image source={source} resizeMode="cover" style={[styles.image, style]} />;
}

const styles = StyleSheet.create({ image: { width: "100%", height: 150, borderRadius: 12, backgroundColor: "#E2E8F0" } });
