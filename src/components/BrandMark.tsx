import { StyleSheet, Text, View } from 'react-native';

export function BrandMark() {
  return (
    <View style={styles.mark}>
      <View style={styles.crystalFrame}>
        <View style={styles.crystal}>
          <View style={styles.crystalFacet} />
          <View style={styles.crystalCore} />
        </View>
      </View>
      <Text style={styles.sparkle}>✦</Text>
      <Text style={styles.smallSparkle}>·</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: {
    alignItems: 'center',
    backgroundColor: '#17142D',
    borderColor: '#9B83E8',
    borderRadius: 18,
    borderWidth: 1,
    height: 56,
    justifyContent: 'center',
    width: 56,
    shadowColor: '#9472F5',
    shadowOpacity: 0.65,
    shadowRadius: 18,
    elevation: 8,
    overflow: 'visible',
  },
  crystalFrame: {
    width: 32,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{rotate: '45deg'}],
  },
  crystal: {
    width: 25,
    height: 33,
    borderRadius: 7,
    backgroundColor: '#8B65E8',
    borderWidth: 1,
    borderColor: '#DDD2FF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  crystalFacet: {
    position: 'absolute',
    width: 13,
    height: 38,
    backgroundColor: 'rgba(217, 202, 255, 0.38)',
    left: 3,
    transform: [{rotate: '22deg'}],
  },
  crystalCore: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFE7A6',
    shadowColor: '#FFE7A6',
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
  },
  sparkle: {
    position: 'absolute',
    top: 1,
    right: 7,
    color: '#FFE7A6',
    fontSize: 14,
    fontWeight: '900',
  },
  smallSparkle: {
    position: 'absolute',
    bottom: 1,
    left: 8,
    color: '#C9B6FF',
    fontSize: 18,
    fontWeight: '900',
  },
});