import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, ScrollView, KeyboardAvoidingView, Platform,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft, TrendingUp, TrendingDown, Calendar } from "lucide-react-native";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Colors, FontFamily, Radius, ButtonHeight } from "../../../src/theme";
import { addEntry, HKApiError } from "../../../src/api";
import { useAuth } from "../../../src/auth";
import { rupeesToPaise, pendingAfter, formatPaise, todayISO, formatDate, dateToISO, isoToDate, daysAgoISO } from "../../../src/money";

export default function AddEntryScreen() {
  const { id, type: initialType } = useLocalSearchParams<{ id: string; type?: string }>();
  const { token, signOut } = useAuth();
  const router = useRouter();

  const [type, setType] = useState<"received" | "returned">(
    initialType === "returned" ? "returned" : "received"
  );
  const [amountStr, setAmountStr] = useState("");
  const [date, setDate] = useState(todayISO());
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const [currentPending] = useState(0); // Will be populated via navigation param in real use

  const amountPaise = rupeesToPaise(amountStr) ?? 0;
  const afterPaise = amountPaise > 0 ? pendingAfter(currentPending, type, amountPaise) : currentPending;

  // Opens the Android calendar. Only today or past days can be chosen.
  function openCalendar() {
    DateTimePickerAndroid.open({
      value: isoToDate(date),
      mode: "date",
      maximumDate: new Date(),
      onChange: (event, selected) => {
        if (event.type === "set" && selected) setDate(dateToISO(selected));
      },
    });
  }

  async function handleSave() {
    const paise = rupeesToPaise(amountStr);
    if (!paise || paise <= 0) { Alert.alert("Error", "Enter a valid amount greater than 0."); return; }

    const d = date.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { Alert.alert("Error", "Date must be YYYY-MM-DD."); return; }
    if (d > todayISO()) { Alert.alert("Error", "Entry date cannot be in the future."); return; }

    setBusy(true);
    try {
      await addEntry(token!, id!, type, paise, d, remarks.trim() || undefined);
      router.back();
    } catch (e) {
      if (e instanceof HKApiError && e.code === "UNAUTHORIZED") { signOut(); return; }
      Alert.alert("Error", e instanceof HKApiError ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const isReceived = type === "received";

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        {/* Nav */}
        <View style={s.nav}>
          <TouchableOpacity id="btn-back" onPress={() => router.back()} style={s.backBtn}>
            <ChevronLeft size={24} color={Colors.ink} strokeWidth={2} />
          </TouchableOpacity>
          <View>
            <Text style={s.navTitle}>Add entry</Text>
          </View>
        </View>

        {/* Type toggle */}
        <View style={s.toggle}>
          <TouchableOpacity
            id="toggle-received"
            style={[s.toggleBtn, isReceived && s.toggleBtnActiveRec]}
            onPress={() => setType("received")}
            activeOpacity={0.85}
          >
            <TrendingDown size={18} color={isReceived ? Colors.surface : Colors.ink} strokeWidth={2.4} />
            <Text style={[s.toggleBtnText, isReceived && { color: Colors.surface }]}>Received</Text>
          </TouchableOpacity>
          <TouchableOpacity
            id="toggle-returned"
            style={[s.toggleBtn, !isReceived && s.toggleBtnActiveRet]}
            onPress={() => setType("returned")}
            activeOpacity={0.85}
          >
            <TrendingUp size={18} color={!isReceived ? Colors.surface : Colors.ink} strokeWidth={2.4} />
            <Text style={[s.toggleBtnText, !isReceived && { color: Colors.surface }]}>Returned</Text>
          </TouchableOpacity>
        </View>

        {/* Amount */}
        <View style={s.amountGroup}>
          <Text style={s.label}>Amount</Text>
          <View style={s.amountRow}>
            <Text style={s.rupeeSign}>&#8377;</Text>
            <TextInput
              id="ae-amount"
              style={s.amountInput}
              placeholder="0"
              placeholderTextColor={Colors.muted}
              keyboardType="numeric"
              value={amountStr}
              onChangeText={setAmountStr}
            />
          </View>
        </View>

        {/* Date */}
        <View style={s.fieldGroup}>
          <Text style={s.label}>Date</Text>
          <TouchableOpacity
            id="ae-date"
            style={s.dateBtn}
            onPress={openCalendar}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Choose date"
          >
            <Calendar size={20} color={Colors.muted} strokeWidth={2} />
            <Text style={s.dateText}>{formatDate(date)}</Text>
          </TouchableOpacity>
          <View style={s.chipRow}>
            <TouchableOpacity
              id="chip-today"
              style={[s.chip, date === todayISO() && s.chipActive]}
              onPress={() => setDate(todayISO())}
              activeOpacity={0.8}
            >
              <Text style={[s.chipText, date === todayISO() && s.chipTextActive]}>Today</Text>
            </TouchableOpacity>
            <TouchableOpacity
              id="chip-yesterday"
              style={[s.chip, date === daysAgoISO(1) && s.chipActive]}
              onPress={() => setDate(daysAgoISO(1))}
              activeOpacity={0.8}
            >
              <Text style={[s.chipText, date === daysAgoISO(1) && s.chipTextActive]}>Yesterday</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Remarks */}
        <View style={s.fieldGroup}>
          <View style={s.labelRow}>
            <Text style={s.label}>Remarks</Text>
            <Text style={s.optional}>Optional</Text>
          </View>
          <TextInput
            id="ae-remarks"
            style={s.input}
            placeholder="e.g. Medical expense"
            placeholderTextColor={Colors.muted}
            value={remarks}
            onChangeText={setRemarks}
          />
        </View>

        {/* Pending preview */}
        <View style={s.preview}>
          <Text style={s.previewLabel}>Pending after this entry</Text>
          <Text style={[s.previewVal, afterPaise < 0 && { color: Colors.returned }]}>
            {amountPaise > 0 ? (afterPaise < 0 ? "-" + formatPaise(-afterPaise) : formatPaise(afterPaise)) : "—"}
          </Text>
        </View>

        <TouchableOpacity
          id="btn-save-entry"
          style={[s.btn, busy && s.btnDisabled]}
          onPress={handleSave}
          disabled={busy}
          activeOpacity={0.85}
        >
          <Text style={s.btnText}>{busy ? "Saving…" : "Save entry"}</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { flexGrow: 1, padding: 24, paddingTop: 20 },
  nav: { flexDirection: "row", alignItems: "center", gap: 4, marginLeft: -10 },
  backBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  navTitle: { fontFamily: FontFamily.heading, fontSize: 20, color: Colors.ink, lineHeight: 24 },
  toggle: { flexDirection: "row", gap: 4, marginTop: 20, padding: 4, borderRadius: Radius.lg, backgroundColor: Colors.line },
  toggleBtn: { flex: 1, height: 48, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  toggleBtnActiveRec: { backgroundColor: Colors.received },
  toggleBtnActiveRet: { backgroundColor: Colors.returned },
  toggleBtnText: { fontFamily: FontFamily.bold, fontSize: 15, color: Colors.ink },
  amountGroup: { marginTop: 20 },
  label: { fontFamily: FontFamily.bold, fontSize: 13, color: Colors.ink, marginBottom: 6 },
  amountRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 6, paddingHorizontal: 16, borderRadius: Radius.lg + 4, backgroundColor: Colors.surface, borderWidth: 1.5, borderColor: Colors.inputBorder },
  rupeeSign: { fontFamily: FontFamily.heading, fontSize: 36, color: Colors.muted },
  amountInput: { flex: 1, height: 56, fontFamily: FontFamily.heading, fontSize: 40, color: Colors.ink, letterSpacing: -0.8, padding: 0 },
  fieldGroup: { marginTop: 16 },
  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 },
  optional: { fontFamily: FontFamily.medium, fontSize: 12, color: Colors.muted },
  dateBtn: { height: 52, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, borderWidth: 1.5, borderColor: Colors.inputBorder, borderRadius: Radius.md, backgroundColor: Colors.surface },
  dateText: { fontFamily: FontFamily.body, fontSize: 16, color: Colors.ink },
  chipRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  chip: { height: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1.5, borderColor: Colors.inputBorder, backgroundColor: Colors.surface, alignItems: "center", justifyContent: "center" },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontFamily: FontFamily.bold, fontSize: 14, color: Colors.ink },
  chipTextActive: { color: Colors.surface },
  input: { height: 52, paddingHorizontal: 14, borderWidth: 1.5, borderColor: Colors.inputBorder, borderRadius: Radius.md, backgroundColor: Colors.surface, color: Colors.ink, fontFamily: FontFamily.body, fontSize: 16 },
  preview: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 20, padding: 14, paddingHorizontal: 16, borderRadius: Radius.lg, backgroundColor: Colors.settledBg },
  previewLabel: { fontFamily: FontFamily.semibold, fontSize: 14, color: Colors.settled },
  previewVal: { fontFamily: FontFamily.heading, fontSize: 20, color: Colors.primary },
  btn: { height: ButtonHeight, borderRadius: ButtonHeight / 2, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center", marginTop: 32 },
  btnDisabled: { opacity: 0.6 },
  btnText: { fontFamily: FontFamily.extrabold, fontSize: 16, color: Colors.surface },
});