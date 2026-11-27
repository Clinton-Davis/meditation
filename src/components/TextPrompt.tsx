// Small popup with one text field: naming a session, renaming a library item.
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, fonts, radius, space, type } from '@/theme';

import { Button } from './Button';

type Props = {
  visible: boolean;
  title: string;
  initial?: string;
  placeholder?: string;
  confirmLabel?: string;
  onCancel: () => void;
  onSubmit: (text: string) => void;
};

export function TextPrompt(props: Props) {
  // Remounting the body on open resets the field to `initial`.
  return (
    <Modal visible={props.visible} transparent animationType="fade" onRequestClose={props.onCancel} statusBarTranslucent>
      {props.visible && <PromptBody {...props} />}
    </Modal>
  );
}

function PromptBody({ title, initial = '', placeholder, confirmLabel = 'Save', onCancel, onSubmit }: Props) {
  const [text, setText] = useState(initial);
  const ok = text.trim().length > 0;
  const submit = () => ok && onSubmit(text.trim());

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel="Cancel" />
      <View style={styles.card}>
        <Text style={type.name}>{title}</Text>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          autoFocus
          selectTextOnFocus
          maxLength={80}
          returnKeyType="done"
          onSubmitEditing={submit}
          style={styles.input}
          cursorColor={colors.accent}
          selectionColor={colors.accent}
        />
        <View style={styles.actions}>
          <Button label="Cancel" onPress={onCancel} style={styles.action} />
          <Button variant="primary" label={confirmLabel} onPress={submit} style={[styles.action, !ok && { opacity: 0.5 }]} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: space.xl, backgroundColor: 'rgba(10, 6, 4, 0.7)' },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: space.xl, gap: space.lg },
  input: {
    fontFamily: fonts.body,
    fontSize: 18,
    color: colors.text,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.row,
    paddingHorizontal: space.lg,
    minHeight: 56,
  },
  actions: { flexDirection: 'row', gap: space.md },
  action: { flex: 1 },
});
