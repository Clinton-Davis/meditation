// Bottom sheet with a list of actions. Android alerts only fit three buttons; this fits any number.
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, space, touch, type } from '@/theme';

export type SheetOption = { label: string; onPress: () => void; destructive?: boolean };

export function OptionsSheet({
  visible,
  title,
  options,
  onClose,
}: {
  visible: boolean;
  title?: string;
  options: SheetOption[];
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}>
        {title && (
          <Text style={[type.name, styles.title]} numberOfLines={2}>
            {title}
          </Text>
        )}
        {options.map((o) => (
          <Pressable
            key={o.label}
            accessibilityRole="button"
            onPress={() => {
              onClose();
              o.onPress();
            }}
            style={({ pressed }) => [styles.option, pressed && { backgroundColor: colors.surfaceRaised }]}
          >
            <Text style={[type.label, o.destructive && { color: colors.danger }]}>{o.label}</Text>
          </Pressable>
        ))}
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.option}>
          <Text style={[type.label, { color: colors.muted }]}>Cancel</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(10, 6, 4, 0.6)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    paddingTop: space.lg,
    paddingHorizontal: space.md,
  },
  title: { paddingHorizontal: space.md, paddingBottom: space.sm },
  option: { minHeight: touch.min, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: radius.row },
});
