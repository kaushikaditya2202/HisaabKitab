import React, { useCallback, useState } from "react";
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { ChevronLeft, TrendingUp, TrendingDown } from "lucide-react-native";
import { Colors, FontFamily, Radius, ButtonHeight } from "../../src/theme";
import { listEntries, Entry, HKApiError } from "../../src/api";
import { useAuth } from "../../src/auth";
import { formatPaise, pendingLabel, initials, formatDate } from "../../src/money";

export default function LedgerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, signOut } = useAuth();
  const router = useRouter();

  const [lender, setLender] = useState<{ id: string; name: string; contact: string | null } | null>(null);
  const [totals, setTotals] = useState({ received_paise: 0, returned_paise: 0, pending_paise: 0 });
  const [entries, setEntries] = useState<Entry[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !id) return;
    setRefreshing(true); setError(null);
    try {
      const data = await listEntries(token, id);
      setLender(data.lender); setTotals(data.totals); setEntries(data.entries);
    } catch (e) {
      if (e instanceof HKApiError && e.code === "UNAUTHORIZED") { signOut(); return; }
      setError(e instanceof HKApiError ? e.message : "Failed to load ledger.");
    } finally { setRefreshing(false); }
  }, [token, id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const pl = pendingLabel(totals.pending_paise);
  const ini = lender ? initials(lender.name) : "?";

  return (
    <View style={s.root}>
      <View style={s.nav}>
        <TouchableOpacity id="btn-back" onPress={() => router.back()} style={s.backBtn}>
          <ChevronLeft size={24} color={Colors.ink} strokeWidth={2} />
        </TouchableOpacity>
        <View style={[s.navAvatar, { backgroundColor: pl.isSettled ? Colors.settledBg : pl.isAdvance ? Colors.returnedBg : Colors.receivedBg }]}>
          <Text style={[s.navAvatarText, { color: pl.isSettled ? Colors.settled : pl.isAdvance ? Colors.returned : Colors.received }]}>{ini}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0, marginLeft: 6 }}>
          <Text style={s.navName} numberOfLines={1}>{lender?.name ?? "—"}</Text>
          {lender?.contact ? <Text style={s.navContact}>+91 {lender.contact}</Text> : null}
        </View>
      </View>

      <View style={s.heroCard}>
        <Text style={s.heroLabel}>{pl.isSettled ? "Settled" : pl.isAdvance ? "They owe you" : "Still to return"}</Text>
        <Text style={s.heroBig}>{pl.isSettled ? "0" : pl.amount}</Text>
        <View style={s.heroRow}>
          <View style={s.heroStat}>
            <Text style={s.heroStatLabel}>Received</Text>
            <Text style={s.heroStatVal}>{formatPaise(totals.received_paise)}</Text>
          </View>
          <View style={s.heroStat}>
            <Text style={s.heroStatLabel}>Returned</Text>
            <Text style={s.heroStatVal}>{formatPaise(totals.returned_paise)}</Text>
          </View>
        </View>
      </View>

      <View style={s.histHeader}>
        <Text style={s.histTitle}>History</Text>
        <Text style={s.histCount}>{entries.length} {entries.length === 1 ? "entry" : "entries"}</Text>
      </View>

      {error ? <Text style={s.errorText}>{error}</Text> : null}

      <FlatList
        data={entries}
        keyExtractor={e => e.id}
        style={{ flex: 1 }}
        contentContainerStyle={s.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Colors.primary} />}
        ListEmptyComponent={!refreshing ? <Text style={s.emptyText}>No entries yet. Add one below.</Text> : null}
        ItemSeparatorComponent={() => <View style={s.sep} />}
        renderItem={({ item }) => <EntryRow entry={item} />}
      />

      <View style={s.footer}>
        <TouchableOpacity id="btn-add-returned" style={s.retBtn} onPress={() => router.push("/lender/" + id + "/add-entry?type=returned")} activeOpacity={0.85}>
          <TrendingUp size={20} color={Colors.surface} strokeWidth={2.4} />
          <Text style={s.retBtnText}>Returned</Text>
        </TouchableOpacity>
        <TouchableOpacity id="btn-add-received" style={s.recBtn} onPress={() => router.push("/lender/" + id + "/add-entry?type=received")} activeOpacity={0.85}>
          <TrendingDown size={20} color={Colors.surface} strokeWidth={2.4} />
          <Text style={s.recBtnText}>Received</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function EntryRow({ entry }: { entry: Entry }) {
  const isReceived = entry.type === "received";
  return (
    <View style={s.entryRow}>
      <View style={[s.entryIcon, { backgroundColor: isReceived ? Colors.receivedBg : Colors.returnedBg }]}>
        {isReceived ? <TrendingDown size={20} color={Colors.received} strokeWidth={2.2} /> : <TrendingUp size={20} color={Colors.returned} strokeWidth={2.2} />}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.entryRemarks} numberOfLines={1}>{entry.remarks || (isReceived ? "Received" : "Returned")}</Text>
        <Text style={s.entrySub}>{isReceived ? "Received" : "Returned"} - {formatDate(entry.entry_date)}</Text>
      </View>
      <Text style={[s.entryAmount, { color: isReceived ? Colors.received : Colors.returned }]}>
        {isReceived ? "+" : "-"}{formatPaise(entry.amount_paise)}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  nav: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 20, paddingTop: 20, paddingLeft: 14 },
  backBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  navAvatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  navAvatarText: { fontFamily: FontFamily.extrabold, fontSize: 14 },
  navName: { fontFamily: FontFamily.heading, fontSize: 20, color: Colors.ink, lineHeight: 24 },
  navContact: { fontFamily: FontFamily.medium, fontSize: 13, color: Colors.muted },
  heroCard: { margin: 16, marginHorizontal: 20, padding: 20, borderRadius: Radius.card, backgroundColor: Colors.primary },
  heroLabel: { fontFamily: FontFamily.semibold, fontSize: 13, color: Colors.heroSubtext },
  heroBig: { fontFamily: FontFamily.heading, fontSize: 40, color: Colors.surface, letterSpacing: -0.8, lineHeight: 46, marginTop: 2 },
  heroRow: { flexDirection: "row", marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: Colors.heroDivider },
  heroStat: { flex: 1 },
  heroStatLabel: { fontFamily: FontFamily.bold, fontSize: 12, color: Colors.heroSubtext },
  heroStatVal: { fontFamily: FontFamily.extrabold, fontSize: 17, color: Colors.surface, marginTop: 2 },
  histHeader: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 10, paddingTop: 24 },
  histTitle: { fontFamily: FontFamily.heading, fontSize: 20, color: Colors.ink },
  histCount: { fontFamily: FontFamily.semibold, fontSize: 13, color: Colors.muted },
  list: { marginHorizontal: 20, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line, borderRadius: Radius.xl, overflow: "hidden" },
  errorText: { fontFamily: FontFamily.medium, fontSize: 14, color: Colors.returned, paddingHorizontal: 20, marginBottom: 8 },
  emptyText: { fontFamily: FontFamily.medium, fontSize: 14, color: Colors.muted, textAlign: "center", padding: 32 },
  sep: { height: 1, backgroundColor: Colors.line, marginHorizontal: 16 },
  entryRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, paddingHorizontal: 16 },
  entryIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  entryRemarks: { fontFamily: FontFamily.bold, fontSize: 15, color: Colors.ink },
  entrySub: { fontFamily: FontFamily.medium, fontSize: 13, color: Colors.muted, marginTop: 1 },
  entryAmount: { fontFamily: FontFamily.extrabold, fontSize: 16 },
  footer: { flexDirection: "row", gap: 12, padding: 16, paddingBottom: 28, paddingHorizontal: 20 },
  retBtn: { flex: 1, height: ButtonHeight, borderRadius: ButtonHeight / 2, backgroundColor: Colors.returned, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  retBtnText: { fontFamily: FontFamily.extrabold, fontSize: 16, color: Colors.surface },
  recBtn: { flex: 1, height: ButtonHeight, borderRadius: ButtonHeight / 2, backgroundColor: Colors.received, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  recBtnText: { fontFamily: FontFamily.extrabold, fontSize: 16, color: Colors.surface },
});