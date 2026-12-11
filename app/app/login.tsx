import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform, Alert, ScrollView,
} from 'react-native';
import { BookOpen, Lock } from 'lucide-react-native';
import { Colors, FontFamily, Radius, Spacing, ButtonHeight } from '../src/theme';
import { login, HKApiError } from '../src/api';
import { useAuth } from '../src/auth';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [phone,    setPhone]    = useState('');
  const [password, setPassword] = useState('');
  const [show,     setShow]     = useState(false);
  const [busy,     setBusy]     = useState(false);

  async function handleLogin() {
    const p = phone.trim().replace(/\s/g, '');
    if (p.length !== 10) { Alert.alert('Error', 'Enter a 10-digit phone number.'); return; }
    if (!password.trim()) { Alert.alert('Error', 'Enter your password.'); return; }
    setBusy(true);
    try {
      const result = await login(p, password);
      await signIn(result.token, result.user);
    } catch (e) {
      const msg = e instanceof HKApiError ? e.message : 'Something went wrong.';
      Alert.alert('Login failed', msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        {/* Logo */}
        <View style={s.logoRow}>
          <View style={s.logoBox}>
            <BookOpen size={22} color={Colors.accent} strokeWidth={2} />
          </View>
          <Text style={s.logoText}>HisaabKitab</Text>
        </View>

        <Text style={s.heading}>Welcome back.</Text>
        <Text style={s.sub}>Log in with your phone number and the password your admin gave you.</Text>

        {/* Phone */}
        <View style={s.fieldGroup}>
          <Text style={s.label}>Phone number</Text>
          <View style={s.phoneRow}>
            <View style={s.prefix}><Text style={s.prefixText}>+91</Text></View>
            <TextInput
              id="lg-phone"
              style={s.phoneInput}
              placeholder="98765 43210"
              placeholderTextColor={Colors.muted}
              keyboardType="phone-pad"
              maxLength={10}
              value={phone}
              onChangeText={setPhone}
            />
          </View>
        </View>

        {/* Password */}
        <View style={s.fieldGroup}>
          <Text style={s.label}>Password</Text>
          <View style={s.passRow}>
            <TextInput
              id="lg-pass"
              style={s.passInput}
              placeholder="Enter your password"
              placeholderTextColor={Colors.muted}
              secureTextEntry={!show}
              value={password}
              onChangeText={setPassword}
            />
            <TouchableOpacity onPress={() => setShow(!show)} style={s.showBtn}>
              <Text style={s.showBtnText}>{show ? 'Hide' : 'Show'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Info note */}
        <View style={s.note}>
          <Lock size={20} color={Colors.settled} strokeWidth={2} style={{ flexShrink: 0, marginTop: 1 }} />
          <Text style={s.noteText}>No sign-up needed. Your admin creates your account and sets your password. Forgot it? Ask your admin for a new one.</Text>
        </View>

        {/* Button */}
        <TouchableOpacity
          id="btn-login"
          style={[s.btn, busy && s.btnDisabled]}
          onPress={handleLogin}
          disabled={busy}
          activeOpacity={0.85}
        >
          <Text style={s.btnText}>{busy ? 'Logging in…' : 'Log in'}</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root:        { flex: 1, backgroundColor: Colors.background },
  scroll:      { flexGrow: 1, padding: 24, paddingTop: 28 },
  logoRow:     { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoBox:     { width: 40, height: 40, borderRadius: 12, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  logoText:    { fontFamily: FontFamily.heading, fontSize: 22, color: Colors.ink, letterSpacing: -0.2 },
  heading:     { fontFamily: FontFamily.heading, fontSize: 36, color: Colors.ink, marginTop: 44, lineHeight: 40, letterSpacing: -0.7 },
  sub:         { fontFamily: FontFamily.medium,  fontSize: 15, color: Colors.muted, marginTop: 12, lineHeight: 22 },
  fieldGroup:  { marginTop: 18 },
  label:       { fontFamily: FontFamily.bold, fontSize: 13, color: Colors.ink, marginBottom: 6 },
  phoneRow:    { flexDirection: 'row', gap: 8 },
  prefix:      { height: 52, paddingHorizontal: 14, borderWidth: 1.5, borderColor: Colors.inputBorder, borderRadius: Radius.md, backgroundColor: Colors.surface, justifyContent: 'center' },
  prefixText:  { fontFamily: FontFamily.bold, fontSize: 16, color: Colors.ink },
  phoneInput:  { flex: 1, height: 52, paddingHorizontal: 14, borderWidth: 1.5, borderColor: Colors.inputBorder, borderRadius: Radius.md, backgroundColor: Colors.surface, color: Colors.ink, fontFamily: FontFamily.body, fontSize: 16 },
  passRow:     { flexDirection: 'row', alignItems: 'center', height: 52, paddingLeft: 14, paddingRight: 6, borderWidth: 1.5, borderColor: Colors.inputBorder, borderRadius: Radius.md, backgroundColor: Colors.surface },
  passInput:   { flex: 1, color: Colors.ink, fontFamily: FontFamily.body, fontSize: 16 },
  showBtn:     { height: 44, minWidth: 56, paddingHorizontal: 10, justifyContent: 'center', alignItems: 'center' },
  showBtnText: { fontFamily: FontFamily.extrabold, fontSize: 14, color: Colors.primary },
  note:        { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginTop: 24, padding: 14, borderRadius: Radius.lg, backgroundColor: Colors.settledBg },
  noteText:    { flex: 1, fontFamily: FontFamily.medium, fontSize: 14, color: Colors.settled, lineHeight: 21 },
  btn:         { height: ButtonHeight, borderRadius: ButtonHeight / 2, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 'auto', marginBottom: 0, marginTop: 32 },
  btnDisabled: { opacity: 0.6 },
  btnText:     { fontFamily: FontFamily.extrabold, fontSize: 16, color: Colors.surface },
});
