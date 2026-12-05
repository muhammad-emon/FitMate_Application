import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  StyleSheet, StatusBar, ActivityIndicator, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { auth } from '../config/firebase';
import { getUserProfile, saveWeightLog, getWeightLog, saveUserProfile } from '../services/firestoreService';
import { calculateBMI, calculateTDEE, calculateBMR } from '../utils/metricsCalculator';
import { COLORS, RADIUS, SAFE_TOP } from '../theme/colors';

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function StatCard({ icon, label, value, unit, color }) {
  return (
    <View style={[styles.statCard, { borderColor: color + '38' }]}>
      <View style={[styles.statIconBox, { backgroundColor: color + '1E' }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={[styles.statValue, { color }]} numberOfLines={1}>{value}</Text>
      <Text style={styles.statLabel}>
        {label}{unit ? ` (${unit})` : ''}
      </Text>
    </View>
  );
}

function WeightBarChart({ data }) {
  const entries = [...data].reverse();
  const weights = entries.map(e => parseFloat(e.weight));
  const minW = Math.min(...weights);
  const maxW = Math.max(...weights);
  const range = maxW - minW || 1;
  const CHART_H = 74;
  const MIN_BAR = 12;

  return (
    <View>
      <View style={styles.chartBars}>
        {entries.map((entry, i) => {
          const w = parseFloat(entry.weight);
          const barH = ((w - minW) / range) * CHART_H + MIN_BAR;
          const isLatest = i === entries.length - 1;
          const date = entry.date?.toDate ? entry.date.toDate() : new Date();
          const label = `${date.getMonth() + 1}/${date.getDate()}`;
          return (
            <View key={entry.id || i} style={styles.chartBarCol}>
              <Text style={[styles.chartBarVal, { color: isLatest ? COLORS.accent : COLORS.textMuted }]}>
                {w}
              </Text>
              <View style={styles.chartBarTrack}>
                <View
                  style={[
                    styles.chartBar,
                    { height: barH, backgroundColor: isLatest ? COLORS.accent : COLORS.bgElevated },
                    isLatest && styles.chartBarLatest,
                  ]}
                />
              </View>
              <Text style={styles.chartBarDate}>{label}</Text>
            </View>
          );
        })}
      </View>
      {entries.length >= 2 && (() => {
        const diff = (weights[weights.length - 1] - weights[0]).toFixed(1);
        const isDown = diff < 0;
        const trendColor = isDown ? COLORS.accent : COLORS.secondary;
        return (
          <View style={[styles.chartTrend, { backgroundColor: trendColor + '16', borderColor: trendColor + '33' }]}>
            <Ionicons
              name={isDown ? 'trending-down' : 'trending-up'}
              size={16}
              color={trendColor}
            />
            <Text style={[styles.chartTrendText, { color: trendColor }]}>
              {Math.abs(diff)} kg over {entries.length} entries
            </Text>
          </View>
        );
      })()}
    </View>
  );
}

export default function DashboardHomeScreen({ navigation }) {
  const uid = auth.currentUser?.uid;
  const [profile, setProfile] = useState(null);
  const [weightLog, setWeightLog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newWeight, setNewWeight] = useState('');
  const [logging, setLogging] = useState(false);
  const [metrics, setMetrics] = useState({ bmi: null, tdee: null });

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const [p, log] = await Promise.all([getUserProfile(uid), getWeightLog(uid)]);
      setProfile(p);
      setWeightLog(log);
      if (p?.weight && p?.height && p?.age) {
        const bmi = calculateBMI(parseFloat(p.weight), parseFloat(p.height));
        const bmr = calculateBMR(parseFloat(p.weight), parseFloat(p.height), parseFloat(p.age), p.gender || 'male');
        const tdee = calculateTDEE(bmr, p.activityLevel || 'moderate');
        setMetrics({ bmi: bmi.toFixed(1), tdee: Math.round(tdee) });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogWeight() {
    if (!newWeight || isNaN(parseFloat(newWeight))) {
      Alert.alert('Invalid', 'Please enter a valid weight.');
      return;
    }
    const kg = parseFloat(parseFloat(newWeight).toFixed(1));
    setLogging(true);
    try {
      await saveWeightLog(uid, kg);
      await saveUserProfile(uid, { weight: kg });
      setNewWeight('');
      const log = await getWeightLog(uid);
      setWeightLog(log);
      setProfile(prev => prev ? { ...prev, weight: kg } : prev);
      Alert.alert('Logged', `Weight ${kg} kg saved and profile updated.`);
    } catch (e) {
      Alert.alert('Error', 'Could not save weight.');
    } finally {
      setLogging(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
        <ActivityIndicator size="large" color={COLORS.accent} />
      </View>
    );
  }

  const currentWeight = weightLog[0]?.weight ?? profile?.weight ?? '—';
  const firstName = profile?.name?.split(' ')[0] || 'Athlete';

  return (
    <View style={{ flex: 1 }}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bgPrimary} />

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Hero Greeting Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>{getGreeting()},</Text>
            <Text style={styles.name}>{firstName}</Text>
            <Text style={styles.greetingSub}>Your daily fitness &amp; nutrition overview</Text>
          </View>
          <TouchableOpacity
            style={styles.avatarBtn}
            onPress={() => navigation.navigate('Profile')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Open Profile"
          >
            <Text style={styles.avatarText}>{firstName[0].toUpperCase()}</Text>
          </TouchableOpacity>
        </View>

        {/* Key Metric Cards */}
        <View style={styles.statsRow}>
          <StatCard icon="speedometer-outline" label="BMI" value={metrics.bmi || '—'} unit="" color={COLORS.accent} />
          <StatCard icon="flame-outline" label="TDEE" value={metrics.tdee || '—'} unit="kcal" color={COLORS.secondary} />
          <StatCard icon="scale-outline" label="Weight" value={currentWeight} unit="kg" color={COLORS.info} />
        </View>

        {/* Log Weight Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardHeaderIcon, { backgroundColor: COLORS.accentBg }]}>
              <Ionicons name="add-circle-outline" size={18} color={COLORS.accent} />
            </View>
            <Text style={styles.cardTitle}>Log Today&apos;s Weight</Text>
          </View>
          <View style={styles.logRow}>
            <TextInput
              style={styles.logInput}
              placeholder="Weight in kg (e.g. 72.5)"
              placeholderTextColor={COLORS.textDim}
              keyboardType="decimal-pad"
              value={newWeight}
              onChangeText={setNewWeight}
            />
            <TouchableOpacity
              style={styles.logBtn}
              onPress={handleLogWeight}
              disabled={logging}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Log weight"
            >
              <View style={[styles.logBtnGradient, { backgroundColor: COLORS.accentDark }]}>
                {logging
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.logBtnText}>Save</Text>
                }
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Weight Trend Chart Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardHeaderIcon, { backgroundColor: COLORS.secondaryBg }]}>
              <Ionicons name="analytics-outline" size={18} color={COLORS.secondary} />
            </View>
            <Text style={styles.cardTitle}>Weight Trend</Text>
          </View>
          {weightLog.length === 0 ? (
            <Text style={styles.noData}>No weight entries yet. Log your first one above.</Text>
          ) : weightLog.length === 1 ? (
            <View style={styles.historyRow}>
              <Text style={styles.historyDate}>
                {weightLog[0].date?.toDate
                  ? weightLog[0].date.toDate().toLocaleDateString()
                  : new Date().toLocaleDateString()}
              </Text>
              <Text style={styles.historyWeight}>{weightLog[0].weight} kg</Text>
              <View style={styles.latestBadge}><Text style={styles.latestText}>LATEST</Text></View>
            </View>
          ) : (
            <WeightBarChart data={weightLog} />
          )}
        </View>

        {/* Quick Actions Grid */}
        <Text style={styles.sectionTitle}>QUICK ACTIONS</Text>
        <View style={styles.quickGrid}>
          {[
            { icon: 'stats-chart-outline', label: 'Health Metrics', sub: 'BMI, BMR & AI', screen: 'Health', color: COLORS.accent },
            { icon: 'restaurant-outline',  label: 'Diet Plan',      sub: 'Weekly meals',  screen: 'Diet', color: COLORS.success },
            { icon: 'barbell-outline',     label: 'Workout',        sub: 'Routines & AI', screen: 'Workout', color: COLORS.secondary },
            { icon: 'sparkles-outline',    label: 'AI Coach',       sub: 'Ask Zenith',    screen: 'AI Coach', color: COLORS.info },
          ].map(({ icon, label, sub, screen, color }) => (
            <TouchableOpacity
              key={screen}
              style={styles.quickCard}
              onPress={() => navigation.navigate(screen)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={label}
            >
              <View style={[styles.quickIconBox, { backgroundColor: color + '20' }]}>
                <Ionicons name={icon} size={22} color={color} />
              </View>
              <Text style={styles.quickLabel}>{label}</Text>
              <Text style={styles.quickSub}>{sub}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { padding: 20, paddingTop: SAFE_TOP, paddingBottom: 40, gap: 16 },

  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  greeting: { fontSize: 15, color: COLORS.textMuted, fontWeight: '600' },
  name: { fontSize: 28, fontWeight: '900', color: COLORS.textPrimary, marginTop: 2 },
  greetingSub: { color: COLORS.textDim, fontSize: 13, marginTop: 4 },
  avatarBtn: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: COLORS.accentBg,
    borderWidth: 1.5, borderColor: COLORS.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: COLORS.accent, fontSize: 18, fontWeight: '900' },

  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: {
    flex: 1, backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg,
    paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center',
    gap: 6, borderWidth: 1,
  },
  statIconBox: {
    width: 34, height: 34, borderRadius: RADIUS.sm,
    alignItems: 'center', justifyContent: 'center',
  },
  statValue: { fontSize: 20, fontWeight: '900' },
  statLabel: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600', textAlign: 'center' },

  card: {
    backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg,
    padding: 16, borderWidth: 1, borderColor: COLORS.border, gap: 12,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardHeaderIcon: {
    width: 32, height: 32, borderRadius: RADIUS.sm,
    alignItems: 'center', justifyContent: 'center',
  },
  cardTitle: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '800' },

  logRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  logInput: {
    flex: 1, backgroundColor: COLORS.bgInner, color: COLORS.textPrimary,
    borderRadius: RADIUS.sm, paddingHorizontal: 12, height: 40, fontSize: 14,
    borderWidth: 1, borderColor: COLORS.border,
  },
  logBtn: { borderRadius: RADIUS.sm, overflow: 'hidden' },
  logBtnGradient: { paddingHorizontal: 18, height: 40, alignItems: 'center', justifyContent: 'center' },
  logBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },

  noData: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center', paddingVertical: 10 },
  historyRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: COLORS.bgInner, borderRadius: RADIUS.sm, padding: 12,
  },
  historyDate: { color: COLORS.textMuted, fontSize: 13 },
  historyWeight: { color: COLORS.textPrimary, fontWeight: '800', fontSize: 16 },
  latestBadge: { backgroundColor: COLORS.accentBg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  latestText: { color: COLORS.accent, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },

  chartBars: { flexDirection: 'row', alignItems: 'flex-end', height: 108, gap: 6, paddingTop: 8 },
  chartBarCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  chartBarVal: { fontSize: 10, fontWeight: '700', marginBottom: 4 },
  chartBarTrack: { width: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  chartBar: { width: '74%', borderRadius: 6 },
  chartBarLatest: { shadowColor: COLORS.accent, shadowOpacity: 0.5, shadowRadius: 6, elevation: 4 },
  chartBarDate: { color: COLORS.textDim, fontSize: 9, marginTop: 6, fontWeight: '600' },
  chartTrend: {
    marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: RADIUS.sm, borderWidth: 1,
  },
  chartTrendText: { fontSize: 12, fontWeight: '700' },

  sectionTitle: { color: COLORS.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1, marginTop: 4 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  quickCard: {
    width: '48%', backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg,
    padding: 16, gap: 6, borderWidth: 1, borderColor: COLORS.border,
  },
  quickIconBox: {
    width: 42, height: 42, borderRadius: RADIUS.md,
    alignItems: 'center', justifyContent: 'center', marginBottom: 4,
  },
  quickLabel: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '800' },
  quickSub: { color: COLORS.textMuted, fontSize: 12 },
});
