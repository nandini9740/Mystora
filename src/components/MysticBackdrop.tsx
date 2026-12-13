import {useEffect, useRef} from 'react';
import {Animated, StyleSheet, View} from 'react-native';

export function MysticBackdrop() {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.sequence([
      Animated.timing(pulse, {
        toValue: 1,
        duration: 2400,
        useNativeDriver: true,
      }),
      Animated.timing(pulse, {
        toValue: 0,
        duration: 2400,
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [pulse]);

  const glowOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0.72],
  });
  const glowScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.94, 1.08],
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={styles.base} />
      <Animated.View
        style={[
          styles.purpleGlow,
          {opacity: glowOpacity, transform: [{scale: glowScale}]},
        ]}
      />
      <Animated.View
        style={[
          styles.blueGlow,
          {opacity: glowOpacity, transform: [{scale: glowScale}]},
        ]}
      />
      <View style={styles.starOne} />
      <View style={styles.starTwo} />
      <View style={styles.starThree} />
      <View style={styles.starFour} />
      <View style={styles.horizon} />
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#080A17',
  },
  purpleGlow: {
    position: 'absolute',
    width: 290,
    height: 290,
    borderRadius: 145,
    top: -155,
    right: -120,
    backgroundColor: '#5730A0',
    opacity: 0.3,
  },
  blueGlow: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    bottom: 28,
    left: -175,
    backgroundColor: '#174B77',
    opacity: 0.22,
  },
  starOne: {
    position: 'absolute',
    top: '18%',
    right: '16%',
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#E9D8FF',
    opacity: 0.8,
  },
  starTwo: {
    position: 'absolute',
    top: '34%',
    left: '12%',
    width: 2,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#B6D7FF',
    opacity: 0.75,
  },
  starThree: {
    position: 'absolute',
    top: '68%',
    right: '11%',
    width: 2,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#FFE6AC',
    opacity: 0.8,
  },
  starFour: {
    position: 'absolute',
    top: '83%',
    left: '27%',
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#D5C3FF',
    opacity: 0.65,
  },
  horizon: {
    position: 'absolute',
    left: -100,
    right: -100,
    bottom: -240,
    height: 360,
    borderRadius: 220,
    borderTopWidth: 1,
    borderTopColor: 'rgba(147, 108, 255, 0.12)',
    backgroundColor: 'rgba(15, 20, 43, 0.32)',
  },
});
