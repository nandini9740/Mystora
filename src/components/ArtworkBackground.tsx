import type {ReactNode} from 'react';
import {
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

type Props = {
  children: ReactNode;
  imageStyle?: StyleProp<ImageStyle>;
  source: ImageSourcePropType;
  style?: StyleProp<ViewStyle>;
};

export function ArtworkBackground({
  children,
  imageStyle,
  source,
  style,
}: Props) {
  return (
    <View style={[styles.container, style]}>
      <Image
        pointerEvents="none"
        resizeMode="cover"
        source={source}
        style={[styles.image, imageStyle]}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  image: {
    ...StyleSheet.absoluteFill,
  },
});
