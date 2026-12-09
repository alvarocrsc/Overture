import { StyleSheet, View } from 'react-native';
import { Colors, Dimensions, Radius } from '@/src/lib/colors';

export function DragHandle(): React.JSX.Element {
  return <View style={styles.handle} />;
}

const styles = StyleSheet.create({
  handle: {
    width: Dimensions.dragHandleWidth,
    height: Dimensions.dragHandleHeight,
    borderRadius: Radius.progress,
    backgroundColor: Colors.white,
    alignSelf: 'center',
    marginTop: 15,
  },
});
