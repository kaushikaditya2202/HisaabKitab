import React, { useCallback, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Plus } from 'lucide-react-native';
import { Colors, FontFamily, Radius, Spacing, ButtonHeight } from '../src/theme';
import { listLenders, me, Lender, HKApiError } from '../src/api';
import { useAuth } from '../src/auth';
import { formatPaise, pendingLabel, returnedPercent, initials, formatDate } from '../src/money';

export default function HomeScreen() {
  const { token, user, signOut } = useAuth();
  const router = useRouter();

  const [lenders,        setLenders]        = useState<Lender[]>([]);
  const [totals,         setTotals]         = useState({ received_paise: 0, returned_paise: 0, pending_paise: 0 });
  const [refreshing,     setRefreshing]     = useState(false);
  const [error,          setError]          = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setRefreshing(true);
    setError(null);
    try {
      const [meData, lenderData] = await Promise.all([me(token), listLenders(token)]);
      setTotals(meData.totals);
      setLenders(lenderData);
    } catch (e) {
      if (e instanceof HKApiError && e.code === 'UNAUTHORIZED') { signOut(); return; }
      setError(e instanceof HKApiError ? e.message : 'Failed to load data.');
    } finally {
      setRefreshing(false);
    }
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const pct = returnedPercent(totals.received_paise, totals.returned_paise);

  return (
    <View style={s.root}>
      {/* Header */}
      <View style={s.header}>
        <View>
          <Text style={s.greeting}>Namaste,</Text>
          <Text style={s.userName}>{user?.name ?? '—'}</Text>
        </View>
        <TouchableOpacity id="btn-profile" onPress={() => router.push('/profile')} style={s.avatar}>
          <Text style={s.avatarText}>{user?.name?.[0]?.toUpperCase() ?? '?'}</Text>
        </TouchableOpacity>
      </View>

      {/* Hero card */}
      <View style={s.heroCard}>
        <Text style={s.heroLabel}>Still to return</Text>
        <Text style={s.heroBig}>{formatPaise(totals.pending_paise)}</Text>
        {/* Progress bar */}
        <View style={s.barBg}>
          <View style={[s.barFill, { width: `${pct}%` }]} />
        </View>
        <Text style={s.barLabel}>{pct}% returned so far</Text>
        <View style={s.heroRow}>
          <View style={s.heroStat}>
            <Text style={s.heroStatLabel}>Total received</Text>
            <Text style={s.heroStatVal}>{formatPaise(totals.received_paise)}</Text>
          </View>
          <View style={s.heroStat}>
            <Text style={s.heroStatLabel}>Total returned</Text>
            <Text style={s.heroStatVal}>{formatPaise(totals.returned_paise)}</Text>
          </View>
        </View>
      </View>

      {/* Lenders header */}
      <View style={s.listHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={s.listTitle}>Lenders</Text>
          <View style={s.badge}><Text style={s.badgeText}>{lenders.length}</Text></View>
        </View>
      </View>

      {error ? <Text style={s.errorText}>{error}</Text> : null}

      <FlatList
        data={lenders}
        keyExtractor={l => l.id}
        style={{ flex: 1 }}
        contentContainerStyle={s.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Colors.primary} />}
        ListEmptyComponent={
          !refreshing ? <Text style={s.emptyText}>No lenders yet. Tap "Add lender" to get started.</Text> : null
        }
        renderItem={({ item }) => <LenderRow lender={item} onPress={() => router.push(`/lender/${item.id}`)} />}
      />

      {/* Add lender button */}
      <View style={s.footer}>
        <TouchableOpacity id="btn-add-lender" style={s.addBtn} onPress={() => router.push('/add-lender')} activeOpacity={0.85}>
          <Plus size={20} color={Colors.primary} strokeWidth={2.5} />
          <Text style={s.addBtnText}>Add lender</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function LenderRow({ lender, onPress }: { lender: Lender; onPress: () => void }) {
  const pl = pendingLabel(lender.pending_paise);
  const ini = initials(lender.name);

  // Avatar colour: settled=green bg, advance=orange bg, else muted
  const avatarBg   = pl.isSettled ? Colors.settledBg  : pl.isAdvance ? Colors.returnedBg : Colors.receivedBg;
  const avatarText = pl.isSettled ? Colors.settled     : pl.isAdvance ? Colors.returned   : Colors.received;

  return (
    <TouchableOpacity id={`lender-${lender.id}`} style={s.row} onPress={onPress} activeOpacity={0.8}>
      <View style={[s.rowAvatar, { backgroundColor: avatarBg }]}>
        <Text style={[s.rowAvatarText, { color: avatarText }]}>{ini}</Text>
      </View>
      <View style={s.rowBody}>
        <Text style={s.rowName} numberOfLines={1}>{lender.name}</Text>
        <Text style={s.rowSub} numberOfLines={1}>
          {lender.last_entry
            ? `${lender.last_entry.type === 'received' ? 'Received' : 'Returned'} ${formatPaise(lender.last_entry.amount_paise)} · ${formatDate(lender.last_entry.entry_date)}`
            : 'No entries yet'}
        </Text>
      </View>
      {pl.isSettled ? (
        <View style={s.settledChip}>
          <Text style={s.settledChipText}>Settled</Text>
        </View>
      ) : (
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[s.rowAmount, pl.isAdvance && { color: Colors.returned }]}>{pl.amount}</Text>
          <Text style={s.rowAmountLabel}>{pl.isAdvance ? 'advance' : 'pending'}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  root:          { flex: 1, backgroundColor: Colors.background },
  header:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 28, paddingBottom: 8 },
  greeting:      { fontFamily: FontFamily.semibold, fontSize: 14, color: Colors.muted },
  userName:      { fontFamily: FontFamily.heading, fontSize: 28, color: Colors.ink, letterSpacing: -0.5, lineHeight: 34 },
  avatar:        { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText:    { fontFamily: FontFamily.extrabold, fontSize: 18, color: Colors.accent },
  heroCard:      { margin: 12, marginHorizontal: 20, padding: 22, borderRadius: Radius.card, backgroundColor: Colors.primary },
  heroLabel:     { fontFamily: FontFamily.semibold, fontSize: 13, color: Colors.heroSubtext },
  heroBig:       { fontFamily: FontFamily.heading, fontSize: 48, color: Colors.surface, letterSpacing: -1, lineHeight: 54, marginTop: 4 },
  barBg:         { height: 8, borderRadius: 4, backgroundColor: Colors.heroDivider, marginTop: 16, overflow: 'hidden' },
  barFill:       { height: 8, borderRadius: 4, backgroundColor: Colors.accent },
  barLabel:      { fontFamily: FontFamily.bold, fontSize: 12, color: Colors.heroSubtext, marginTop: 8 },
  heroRow:       { flexDirection: 'row', marginTop: 18, paddingTop: 16, borderTopWidth: 1, borderTopColor: Colors.heroDivider },
  heroStat:      { flex: 1 },
  heroStatLabel: { fontFamily: FontFamily.bold, fontSize: 12, color: Colors.heroSubtext },
  heroStatVal:   { fontFamily: FontFamily.extrabold, fontSize: 18, color: Colors.surface, marginTop: 2 },
  listHeader:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 26, paddingBottom: 8 },
  listTitle:     { fontFamily: FontFamily.heading, fontSize: 20, color: Colors.ink },
  badge:         { minWidth: 24, height: 24, paddingHorizontal: 6, borderRadius: 12, backgroundColor: Colors.line, alignItems: 'center', justifyContent: 'center' },
  badgeText:     { fontFamily: FontFamily.bold, fontSize: 13, color: Colors.ink },
  list:          { paddingHorizontal: 20, paddingBottom: 20, gap: 10 },
  errorText:     { fontFamily: FontFamily.medium, fontSize: 14, color: Colors.returned, paddingHorizontal: 20, marginBottom: 8 },
  emptyText:     { fontFamily: FontFamily.medium, fontSize: 14, color: Colors.muted, textAlign: 'center', marginTop: 32 },
  row:           { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, paddingHorizontal: 16, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line, borderRadius: Radius.lg },
  rowAvatar:     { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  rowAvatarText: { fontFamily: FontFamily.extrabold, fontSize: 15 },
  rowBody:       { flex: 1, minWidth: 0 },
  rowName:       { fontFamily: FontFamily.bold, fontSize: 16, color: Colors.ink },
  rowSub:        { fontFamily: FontFamily.medium, fontSize: 13, color: Colors.muted, marginTop: 2 },
  rowAmount:     { fontFamily: FontFamily.extrabold, fontSize: 16, color: Colors.ink },
  rowAmountLabel:{ fontFamily: FontFamily.medium, fontSize: 12, color: Colors.muted, marginTop: 2 },
  settledChip:   { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: Colors.settledBg },
  settledChipText:{ fontFamily: FontFamily.bold, fontSize: 13, color: Colors.settled },
  footer:        { padding: 16, paddingBottom: 28, paddingHorizontal: 20 },
  addBtn:        { height: ButtonHeight, borderRadius: ButtonHeight / 2, backgroundColor: Colors.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  addBtnText:    { fontFamily: FontFamily.extrabold, fontSize: 16, color: Colors.primary },
});
