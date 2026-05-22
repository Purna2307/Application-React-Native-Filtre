import { ImageSourcePropType } from 'react-native';

export interface EditorDecorConfig {
  id: string;
  label: string;
  source: ImageSourcePropType | null;
  backdropColor: string;
}

export const EDITOR_DECORS: EditorDecorConfig[] = [
  { id: 'none', label: 'Aucun', source: null, backdropColor: 'transparent' },
  { id: 'noel', label: 'Noel', source: require('../assets/Decors/Noel.png'), backdropColor: 'rgba(33, 62, 44, 0.35)' },
  { id: 'halloween', label: 'Halloween', source: require('../assets/Decors/Horreur.png'), backdropColor: 'rgba(42, 20, 12, 0.4)' },
];

export const EMOJI_QUICK_PICKS = ['😀', '😂', '😍', '😎', '🔥', '❤️','😱','💩'];
