import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronLeft, Info } from 'lucide-react-native';
import { Colors, FontFamily, Radius, ButtonHeight } from '../src/theme';
import { addLender, HKApiError } from '../src/api';
import { useAuth } from '../src/auth';

export default function AddLenderScreen() {
  const { token, signOut } = useAuth();
  const router = useRouter();

  const [name,    setName]    = useState('');
  const [contact, setContact] = useState('');
  const [busy,    setBusy]    = useState(false);

  async function handleSave() {
    const n = name.trim();
    if (!n) { Alert.alert('Error', 'Name is required.'); return; }
    if (n.length > 100) { Alert.alert('Error', 'Name must be 100 characters or fewer.'); return; }
    const c = contact.trim().replace(/\s/g, '');
    if (c && !/^\d{10}$/.test(c)) { Alert.alert('Error', 'Phone number must be exactly 10 digits.'); return; }

    setBusy(true);
    try {
      await addLender(token!, n, c || undefined);
      router.back();
    } catch (e) {
      if (e instanceof HKApiError && e.code === 'UNAUTHORIZED') { signOut(); return; }
      Alert.alert('Error', e instanceof HKApiError ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        {/* Back nav */}
        <View style={s.nav}>
          <TouchableOpacity id="btn-back" onPress={() => router.back()} style={s.backBtn}>
            <ChevronLeft size={24} color={Colors.ink} strokeWidth={2} />
          </TouchableOpacity>
          <Text style={s.navTitle}>Add lender</Text>
        </View>

        <Text style={s.heading}>Who did you borrow from?</Text>

        {/* Name */}
        <View style={s.fieldGroup}>
          <View style={s.labelRow}>
            <Text style={s.label}>Name</Text>
            <Text style={s.required}>Required</Text>
          </View>
          <TextInput
            id="al-name"
            style={s.input}
            placeholder="e.g. Suresh Uncle"
            placeholderTextColor={Colors.muted}
            value={name}
            onChangeText={setName}
            maxLength={100}
          />
        </View>

        {/* Contact */}
        <View style={s.fieldGroup}>
          <View style={s.labelRow}>
            <Text style={s.label}>Phone number</Text>
            <Text style={s.optional}>Optional</Text>
          </View>
          <View style={s.phoneRow}>
            <View style={s.prefix}><Text style={s.prefixText}>+91</Text></View>
            <TextInput
              id="al-contact"
              style={s.phoneInput}
              placeholder="98765 43210"
              placeholderTextColor={Colors.muted}
              keyboardType="phone-pad"
              maxLength={10}
              value={contact}
              onChangeText={setContact}
            />
          </View>
        </View>

        {/* Info note */}
        <View style={s.note}>
          <Info size={20} color={Colors.settled} strokeWidth={2} style={{ flexShrink: 0, marginTop: 1 }} />
          <Text style={s.noteText}>Only a name is needed. You can add a phone number later, and start recording what you received and returned right away.</Text>
        </View>

        <TouchableOpacity
          id="btn-save-lender"
          style={[s.btn, busy && s.btnDisabled]}
          onPress={handleSave}
          disabled={busy}
          activeOpacity={0.85}
        >
          <Text style={s.btnText}>{busy ? 'Saving…' : 'Save lender'}</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root:       { flex: 1, backgroundColor: Colors.background },
  scroll:     { flexGrow: 1, padding: 24, paddingTop: 20 },
  nav:        { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -10 },
  backBtn:    { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  navTitle:   { fontFamily: FontFamily.heading, fontSize: 20, color: Colors.ink },
  heading:    { fontFamily: FontFamily.heading, fontSize: 30, color: Colors.ink, marginTop: 20, lineHeight: 34, letterSpacing: -0.5 },
  fieldGroup: { marginTop: 18 },
  labelRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 },
  label:      { fontFamily: FontFamily.bold,   fontSize: 13, color: Colors.ink },
  required:   { fontFamily: FontFamily.medium, fontSize: 12, color: Colors.muted },
  optional:   { fontFamily: FontFamily.medium, fontSize: 12, color: Colors.muted },
  input:      { width: '100%', height: 52, paddingHorizontal: 14, borderWidth: 1.5, borderColor: Colors.inputBorder, borderRadius: Radius.md, backgroundColor: Colors.surface, color: Colors.ink, fontFamily: FontFamily.body, fontSize: 16 },
  phoneRow:   { flexDirection: 'row', gap: 8 },
  prefix:     { height: 52, paddingHorizontal: 14, borderWidth: 1.5, borderColor: Colors.inputBorder, borderRadius: Radius.md, backgroundColor: Colors.surface, justifyContent: 'center' },
  prefixText: { fontFamily: FontFamily.bold, fontSize: 16, color: Colors.ink },
  phoneInput: { flex: 1, height: 52, paddingHorizontal: 14, borderWidth: 1.5, borderColor: Colors.inputBorder, borderRadius: Radius.md, backgroundColor: Colors.surface, color: Colors.ink, fontFamily: FontFamily.body, fontSize: 16 },
  note:       { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginTop: 24, padding: 14, borderRadius: Radius.lg, backgroundColor: Colors.settledBg },
  noteText:   { flex: 1, fontFamily: FontFamily.medium, fontSize: 14, color: Colors.settled, lineHeight: 21 },
  btn:        { height: ButtonHeight, borderRadius: ButtonHeight / 2, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 32 },
  btnDisabled:{ opacity: 0.6 },
  btnText:    { fontFamily: FontFamily.extrabold, fontSize: 16, color: Colors.surface },
});
