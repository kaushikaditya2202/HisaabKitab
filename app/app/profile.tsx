import React from "react";
import {
  View, Text, TouchableOpacity, StyleSheet, Alert, ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import { ChevronLeft, User, Phone, Mail, Lock, LogOut } from "lucide-react-native";
import { Colors, FontFamily, Radius, ButtonHeight } from "../src/theme";
import { useAuth } from "../src/auth";
import { formatPaise } from "../src/money";

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();

  function handleLogout() {
    Alert.alert("Log out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: signOut },
    ]);
  }

  const initial = user?.name?.[0]?.toUpperCase() ?? "?";
  const memberSince = user ? "Member" : "";

  return (
    <ScrollView style={s.root} contentContainerStyle={s.scroll}>
      {/* Nav */}
      <View style={s.nav}>
        <TouchableOpacity id="btn-back" onPress={() => router.back()} style={s.backBtn}>
          <ChevronLeft size={24} color={Colors.ink} strokeWidth={2} />
        </TouchableOpacity>
        <Text style={s.navTitle}>Profile</Text>
      </View>

      {/* Avatar */}
      <View style={s.avatarSection}>
        <View style={s.avatar}>
          <Text style={s.avatarText}>{initial}</Text>
        </View>
        <Text style={s.userName}>{user?.name ?? "—"}</Text>
        <Text style={s.memberSince}>Member</Text>
      </View>

      {/* Info card */}
      <View style={s.card}>
        <InfoRow icon={<User size={20} color={Colors.muted} strokeWidth={2} />} label="Name" value={user?.name ?? "—"} />
        <View style={s.divider} />
        <InfoRow icon={<Phone size={20} color={Colors.muted} strokeWidth={2} />} label="Phone number" value={user?.phone ? "+91 " + user.phone : "—"} />
        <View style={s.divider} />
        <InfoRow icon={<Mail size={20} color={Colors.muted} strokeWidth={2} />} label="Email - optional" value={user?.email ?? "Not set"} />
        <View style={s.divider} />
        <InfoRow icon={<Lock size={20} color={Colors.muted} strokeWidth={2} />} label="Password" value="Set by your admin" />
      </View>

      {/* Log out */}
      <TouchableOpacity id="btn-logout" style={s.logoutBtn} onPress={handleLogout} activeOpacity={0.85}>
        <LogOut size={20} color={Colors.ink} strokeWidth={2} />
        <Text style={s.logoutBtnText}>Log out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <View style={s.infoRow}>
      <View style={s.infoIcon}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={s.infoLabel}>{label}</Text>
        <Text style={s.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 20, paddingTop: 20, paddingBottom: 28 },
  nav: { flexDirection: "row", alignItems: "center", gap: 4, marginLeft: -4 },
  backBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  navTitle: { fontFamily: FontFamily.heading, fontSize: 20, color: Colors.ink },
  avatarSection: { alignItems: "center", marginTop: 16 },
  avatar: { width: 88, height: 88, borderRadius: 44, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: FontFamily.heading, fontSize: 40, color: Colors.accent },
  userName: { marginTop: 12, fontFamily: FontFamily.heading, fontSize: 26, color: Colors.ink, letterSpacing: -0.5 },
  memberSince: { fontFamily: FontFamily.medium, fontSize: 13, color: Colors.muted, marginTop: 2 },
  card: { marginTop: 22, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line, borderRadius: Radius.xl, overflow: "hidden" },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, paddingHorizontal: 16 },
  infoIcon: { color: Colors.muted },
  infoLabel: { fontFamily: FontFamily.semibold, fontSize: 12, color: Colors.muted },
  infoValue: { fontFamily: FontFamily.bold, fontSize: 16, color: Colors.ink, marginTop: 1 },
  divider: { height: 1, backgroundColor: Colors.line, marginHorizontal: 16 },
  logoutBtn: { height: ButtonHeight, borderRadius: ButtonHeight / 2, borderWidth: 1.5, borderColor: Colors.ink, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: "auto", marginTop: 32 },
  logoutBtnText: { fontFamily: FontFamily.extrabold, fontSize: 16, color: Colors.ink },
});