module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    ['react-native-worklets-core/plugin'],
    // Le plugin Reanimated doit toujours être le dernier
    'react-native-reanimated/plugin',
  ],
};