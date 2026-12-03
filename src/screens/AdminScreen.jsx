import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  StatusBar, ActivityIndicator, RefreshControl, Modal, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { signOut } from 'firebase/auth';
import { auth } from '../config/firebase';
import { getAllUsers, getAllFeedback, setUserBan, deleteUserData } from '../services/firestoreService';
import { COLORS, RADIUS, SAFE_TOP } from '../theme/colors';

const STARS = ['', '★', '★★', '★★★', '★★★★', '★★★★★'];
const STAR_COLORS = ['', COLORS.error, COLORS.secondary, COLORS.warning, '#84CC16', COLORS.success];
const RATING_LABELS = ['', 'Terrible', 'Poor', 'Okay', 'Good', 'Excellent'];

function StatCard({ icon, label, value, color }) {
  return (
    <View style={[styles.statCard, { borderColor: color + '38' }]}>
      <View style={[styles.statIconBox, { backgroundColor: color + '1E' }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function UserCard({ user, onPress }) {
  const isBanned = user.disabled === true;
  return (
    <TouchableOpacity style={[styles.userCard, isBanned && { borderColor: '#EF444466' }]} onPress={onPress} activeOpacity={0.8}>
      <View style={[styles.userAvatar, isBanned && { backgroundColor: '#EF444422' }]}>
        <Text style={[styles.userAvatarText, isBanned && { color: COLORS.error }]}>
          {(user.displayName || user.name || user.email || 'U')[0].toUpperCase()}
        </Text>
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={styles.userName}>{user.displayName || user.name || 'No name'}</Text>
          {isBanned && (
            <View style={styles.bannedChip}>
              <Text style={styles.bannedChipText}>BANNED</Text>
            </View>
          )}
        </View>
        <Text style={styles.userEmail}>{user.email || user.uid}</Text>
        <View style={styles.userTags}>
          {user.goal && <View style={styles.tag}><Text style={styles.tagText}>{user.goal}</Text></View>}
          {user.weight && <View style={styles.tag}><Text style={styles.tagText}>{user.weight} kg</Text></View>}
          {user.bmi && <View style={styles.tag}><Text style={styles.tagText}>BMI {parseFloat(user.bmi).toFixed(1)}</Text></View>}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
    </TouchableOpacity>
  );
}

function FeedbackCard({ fb }) {
  const ts = fb.createdAt?.seconds
    ? new Date(fb.createdAt.seconds * 1000).toLocaleDateString()
    : 'Unknown date';
  return (
    <View style={styles.feedbackCard}>
      <View style={styles.feedbackHeader}>
        <Text style={[styles.feedbackStars, { color: STAR_COLORS[fb.rating] || COLORS.accent }]}>
          {STARS[fb.rating] || '?'}
        </Text>
        <Text style={[styles.feedbackRatingLabel, { color: STAR_COLORS[fb.rating] || COLORS.accent }]}>
          {RATING_LABELS[fb.rating] || ''}
        </Text>
        <Text style={styles.feedbackDate}>{ts}</Text>
      </View>
      <Text style={styles.feedbackEmail}>{fb.userEmail || fb.uid || 'Anonymous'}</Text>
      <Text style={styles.feedbackMessage}>{fb.message}</Text>
    </View>
  );
}

function UserDetailModal({ user, onClose, onUpdate }) {
  const [working, setWorking] = useState(false);
  if (!user) return null;

  const isBanned = user.disabled === true;

  const fields = [
    ['Age', user.age], ['Gender', user.gender],
    ['Height', user.height ? `${user.height} cm` : null],
    ['Weight', user.weight ? `${user.weight} kg` : null],
    ['Goal', user.goal], ['Activity Level', user.activityLevel],
    ['Country', user.country],
    ['BMI',  user.bmi  ? parseFloat(user.bmi).toFixed(2)         : null],
    ['BMR',  user.bmr  ? Math.round(user.bmr)  + ' kcal'         : null],
    ['TDEE', user.tdee ? Math.round(user.tdee) + ' kcal'         : null],
    ['Status', isBanned ? 'Banned' : 'Active'],
  ].filter(([, v]) => v != null);

  async function handleBan() {
    Alert.alert(
      isBanned ? 'Unban User' : 'Ban User',
      isBanned
        ? `Allow ${user.displayName || user.email} to log in again?`
        : `Block ${user.displayName || user.email} from logging in?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: isBanned ? 'Unban' : 'Ban',
          style: isBanned ? 'default' : 'destructive',
          onPress: async () => {
            setWorking(true);
            try {
              await setUserBan(user.uid, !isBanned);
              onUpdate();
              onClose();
            } catch (e) {
              Alert.alert('Error', e.message);
            } finally { setWorking(false); }
          },
        },
      ],
    );
  }

  async function handleDelete() {
    Alert.alert(
      'Delete User Data',
      `Permanently delete ALL data for ${user.displayName || user.email}? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setWorking(true);
            try {
              await deleteUserData(user.uid);
              onUpdate();
              onClose();
            } catch (e) {
              Alert.alert('Error', e.message);
            } finally { setWorking(false); }
          },
        },
      ],
    );
  }

  return (
    <Modal visible animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalBox}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>{user.displayName || user.name || 'User'}</Text>
              <Text style={styles.modalEmail}>{user.email || user.uid}</Text>
              {isBanned && (
                <View style={styles.bannedBadge}>
                  <Text style={styles.bannedBadgeText}>BANNED</Text>
                </View>
              )}
            </View>
            <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}>
              <Ionicons name="close" size={22} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ marginTop: 12, maxHeight: 280 }}>
            {fields.map(([k, v]) => (
              <View key={k} style={styles.detailRow}>
                <Text style={styles.detailKey}>{k}</Text>
                <Text style={styles.detailVal}>{v}</Text>
              </View>
            ))}
          </ScrollView>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionBtn, isBanned ? styles.actionUnban : styles.actionBan]}
              onPress={handleBan}
              disabled={working}
            >
              {working ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Ionicons name={isBanned ? 'checkmark-circle-outline' : 'ban-outline'} size={16} color="#fff" />
                  <Text style={styles.actionBtnText}>{isBanned ? 'Unban' : 'Ban'}</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, styles.actionDelete]}
              onPress={handleDelete}
              disabled={working}
            >
              <Ionicons name="trash-outline" size={16} color="#fff" />
              <Text style={styles.actionBtnText}>Delete Data</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export default function AdminScreen() {
  const [activeTab, setActiveTab] = useState('overview');
  const [users, setUsers] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [filterRating, setFilterRating] = useState(0);

  const load = useCallback(async () => {
    try {
      const [u, f] = await Promise.all([getAllUsers(), getAllFeedback()]);
      setUsers(u);
      setFeedback(f);
    } catch (e) {
      console.error('Admin load error:', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = () => { setRefreshing(true); load(); };
  const onUserUpdated = () => load();

  const avgRating = feedback.length
    ? (feedback.reduce((s, f) => s + (f.rating || 0), 0) / feedback.length).toFixed(1)
    : '—';

  const filteredFeedback = filterRating
    ? feedback.filter(f => f.rating === filterRating)
    : feedback;

  if (loading) {
    return (
      <View style={styles.centered}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
        <ActivityIndicator size="large" color={COLORS.accent} />
        <Text style={styles.loadingText}>Loading admin data...</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bgPrimary} />

      {/* Header */}
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={styles.headerIconBox}>
            <Ionicons name="shield-checkmark" size={20} color={COLORS.accent} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Admin Panel</Text>
            <Text style={styles.headerSub}>FitMate Management</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={() =>
            Alert.alert('Logout', 'Are you sure you want to logout?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Logout', style: 'destructive', onPress: () => signOut(auth) },
            ])
          }
        >
          <Ionicons name="log-out-outline" size={16} color={COLORS.error} />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        {[
          { id: 'overview', label: 'Overview', icon: 'stats-chart-outline' },
          { id: 'users',    label: `Users (${users.length})`, icon: 'people-outline' },
          { id: 'feedback', label: `Feedback (${feedback.length})`, icon: 'chatbubbles-outline' },
        ].map(t => {
          const active = activeTab === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              style={[styles.tabBtn, active && styles.tabBtnActive]}
              onPress={() => setActiveTab(t.id)}
            >
              <Ionicons name={t.icon} size={14} color={active ? COLORS.accent : COLORS.textMuted} />
              <Text style={[styles.tabBtnText, active && styles.tabBtnTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.accent} />}
      >
        {activeTab === 'overview' && (
          <>
            <View style={styles.statRow}>
              <StatCard icon="people-outline"      label="Total Users" value={users.length}    color={COLORS.accent} />
              <StatCard icon="chatbubbles-outline" label="Feedbacks"   value={feedback.length} color={COLORS.secondary} />
              <StatCard icon="star-outline"        label="Avg Rating"  value={avgRating}       color={COLORS.warning} />
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Rating Breakdown</Text>
              {[5, 4, 3, 2, 1].map(r => {
                const count = feedback.filter(f => f.rating === r).length;
                const pct   = feedback.length ? (count / feedback.length) * 100 : 0;
                return (
                  <View key={r} style={styles.ratingRow}>
                    <Text style={[styles.ratingStarLabel, { color: STAR_COLORS[r] }]}>{STARS[r]}</Text>
                    <View style={styles.ratingBar}>
                      <View style={[styles.ratingBarFill, { width: `${pct}%`, backgroundColor: STAR_COLORS[r] }]} />
                    </View>
                    <Text style={styles.ratingCount}>{count}</Text>
                  </View>
                );
              })}
            </View>

            <Text style={styles.sectionTitle}>RECENT FEEDBACK</Text>
            {feedback.slice(0, 3).map(f => <FeedbackCard key={f.id} fb={f} />)}

            <Text style={styles.sectionTitle}>RECENT USERS</Text>
            {users.slice(0, 5).map(u => (
              <UserCard key={u.uid} user={u} onPress={() => setSelectedUser(u)} />
            ))}
          </>
        )}

        {activeTab === 'users' && (
          <>
            <Text style={styles.sectionTitle}>ALL REGISTERED USERS</Text>
            {users.length === 0
              ? <Text style={styles.emptyText}>No users found.</Text>
              : users.map(u => (
                  <UserCard key={u.uid} user={u} onPress={() => setSelectedUser(u)} />
                ))
            }
          </>
        )}

        {activeTab === 'feedback' && (
          <>
            <View style={styles.filterRow}>
              <Text style={styles.filterLabel}>Filter:</Text>
              {[0, 5, 4, 3, 2, 1].map(r => (
                <TouchableOpacity
                  key={r}
                  style={[styles.filterBtn, filterRating === r && styles.filterBtnActive]}
                  onPress={() => setFilterRating(r)}
                >
                  <Text style={[styles.filterBtnText, filterRating === r && styles.filterBtnTextActive]}>
                    {r === 0 ? 'All' : `${r}★`}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            {filteredFeedback.length === 0
              ? <Text style={styles.emptyText}>No feedback matching this filter.</Text>
              : filteredFeedback.map(f => <FeedbackCard key={f.id} fb={f} />)
            }
          </>
        )}
      </ScrollView>

      {selectedUser && (
        <UserDetailModal
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
          onUpdate={onUserUpdated}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { color: COLORS.textMuted, fontSize: 14 },

  header: {
    paddingTop: SAFE_TOP, paddingHorizontal: 20, paddingBottom: 14,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  headerIconBox: {
    width: 40, height: 40, borderRadius: RADIUS.sm,
    backgroundColor: COLORS.accentBg, borderWidth: 1, borderColor: '#10B98144',
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { color: COLORS.textPrimary, fontSize: 22, fontWeight: '900' },
  headerSub: { color: COLORS.accent, fontSize: 12, fontWeight: '700' },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: COLORS.bgSecondary, borderWidth: 1, borderColor: COLORS.border,
    paddingHorizontal: 14, minHeight: 40, borderRadius: RADIUS.sm,
  },
  logoutText: { color: COLORS.error, fontSize: 13, fontWeight: '700' },

  tabRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 8 },
  tabBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    minHeight: 42, borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bgSecondary, borderWidth: 1, borderColor: COLORS.border,
  },
  tabBtnActive: { borderColor: COLORS.accent, backgroundColor: COLORS.accentBg },
  tabBtnText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
  tabBtnTextActive: { color: COLORS.accent },

  scroll: { padding: 16, paddingBottom: 48, gap: 12 },

  statRow: { flexDirection: 'row', gap: 10 },
  statCard: {
    flex: 1, backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg,
    padding: 14, alignItems: 'center', gap: 6, borderWidth: 1,
  },
  statIconBox: { width: 34, height: 34, borderRadius: RADIUS.sm, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 22, fontWeight: '900' },
  statLabel: { color: COLORS.textMuted, fontSize: 11, fontWeight: '600', textAlign: 'center' },

  card: {
    backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg,
    padding: 16, borderWidth: 1, borderColor: COLORS.border, gap: 8,
  },
  cardTitle: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '800', marginBottom: 4 },
  sectionTitle: { color: COLORS.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1, marginTop: 6 },

  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ratingStarLabel: { width: 72, fontSize: 12 },
  ratingBar: { flex: 1, height: 8, backgroundColor: COLORS.bgInner, borderRadius: 4, overflow: 'hidden' },
  ratingBarFill: { height: 8, borderRadius: 4 },
  ratingCount: { width: 24, color: COLORS.textSecondary, fontSize: 12, textAlign: 'right', fontWeight: '700' },

  userCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg,
    padding: 14, borderWidth: 1, borderColor: COLORS.border,
  },
  userAvatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.accentBg,
    alignItems: 'center', justifyContent: 'center',
  },
  userAvatarText: { color: COLORS.accent, fontSize: 18, fontWeight: '900' },
  userName: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '800' },
  userEmail: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  userTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  tag: { backgroundColor: COLORS.bgInner, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: COLORS.borderSubtle },
  tagText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
  bannedChip: { backgroundColor: '#EF444422', borderColor: COLORS.error, borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  bannedChipText: { color: COLORS.error, fontSize: 10, fontWeight: '800' },

  feedbackCard: {
    backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg,
    padding: 14, borderWidth: 1, borderColor: COLORS.border, gap: 6,
  },
  feedbackHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  feedbackStars: { fontSize: 14 },
  feedbackRatingLabel: { fontSize: 12, fontWeight: '800' },
  feedbackDate: { marginLeft: 'auto', color: COLORS.textDim, fontSize: 11 },
  feedbackEmail: { color: COLORS.textMuted, fontSize: 12 },
  feedbackMessage: { color: COLORS.textPrimary, fontSize: 14, lineHeight: 20 },

  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  filterLabel: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700', marginRight: 4 },
  filterBtn: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.full,
    backgroundColor: COLORS.bgSecondary, borderWidth: 1, borderColor: COLORS.border,
  },
  filterBtnActive: { backgroundColor: COLORS.accentBg, borderColor: COLORS.accent },
  filterBtnText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
  filterBtnTextActive: { color: COLORS.accent },

  emptyText: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center', paddingVertical: 20 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  modalBox: {
    backgroundColor: COLORS.bgSecondary, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, borderTopWidth: 1, borderColor: COLORS.border,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  modalTitle: { color: COLORS.textPrimary, fontSize: 20, fontWeight: '900' },
  modalEmail: { color: COLORS.textMuted, fontSize: 13, marginTop: 2 },
  modalCloseBtn: { padding: 6 },
  bannedBadge: {
    alignSelf: 'flex-start', marginTop: 6, backgroundColor: '#EF444422',
    borderWidth: 1, borderColor: COLORS.error, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2,
  },
  bannedBadgeText: { color: COLORS.error, fontSize: 11, fontWeight: '800' },
  detailRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.borderSubtle,
  },
  detailKey: { color: COLORS.textMuted, fontSize: 13 },
  detailVal: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '700' },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 18 },
  actionBtn: {
    flex: 1, minHeight: 48, borderRadius: RADIUS.md,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  actionBan: { backgroundColor: COLORS.secondary },
  actionUnban: { backgroundColor: COLORS.accent },
  actionDelete: { backgroundColor: COLORS.error },
  actionBtnText: { color: '#fff', fontSize: 14, fontWeight: '800' },
});
