import {StyleSheet} from 'react-native';
import Video from 'react-native-video';

type Props = {
  enabled: boolean;
  onError: (error: unknown) => void;
  onReady: () => void;
};

export function BackgroundMusicPlayer({enabled, onError, onReady}: Props) {
  if (!enabled) {
    return null;
  }

  return (
    <Video
      source={require('../assets/audio/mystora-ambient.wav')}
      pointerEvents="none"
      style={styles.player}
      controls={false}
      ignoreSilentSwitch="ignore"
      muted={false}
      onError={onError}
      onLoad={onReady}
      paused={false}
      playInBackground={false}
      playWhenInactive={false}
      repeat
      volume={0.22}
    />
  );
}

const styles = StyleSheet.create({
  player: {
    height: 1,
    opacity: 0,
    position: 'absolute',
    width: 1,
  },
});
