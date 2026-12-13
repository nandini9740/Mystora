module.exports = {
  preset: '@react-native/jest-preset',
  modulePathIgnorePatterns: [
    '<rootDir>/src/node_modules.stale/',
    '<rootDir>/src copy/',
  ],
  testPathIgnorePatterns: ['<rootDir>/mystora-backend/'],
};
