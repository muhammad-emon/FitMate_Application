import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  StyleSheet, StatusBar, ActivityIndicator, Alert, Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { auth } from '../config/firebase';
import { logOut } from '../services/authService';
import { saveUserProfile, getUserProfile, saveFastingSession, getFastingHistory } from '../services/firestoreService';
import { getSubscriptionTier, TIER_COLORS } from '../services/subscriptionService';
import { FASTING_PROTOCOLS, getFastDurationMs, formatCountdown } from '../utils/fastingUtils';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS, RADIUS, SAFE_TOP } from '../theme/colors';

const GOALS = [
  { value: 'lose',     label: 'Lose Weight', icon: 'flame-outline' },
  { value: 'maintain', label: 'Maintain',    icon: 'swap-horizontal-outline' },
  { value: 'gain',     label: 'Gain Muscle', icon: 'barbell-outline' },
];
const ACTIVITY_LEVELS = [
  { value: 'sedentary',   label: 'Sedentary' },
  { value: 'light',       label: 'Lightly Active' },
  { value: 'moderate',    label: 'Moderately Active' },
  { value: 'active',      label: 'Very Active' },
  { value: 'very_active', label: 'Extremely Active' },
];

export default function ProfileScreen({ navigation }) {
  const uid = auth.currentUser?.uid;

  // Profile fields
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('male');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [goal, setGoal] = useState('maintain');
  const [activityLevel, setActivityLevel] = useState('moderate');
  const [dietType, setDietType] = useState('balanced');
  const [allergies, setAllergies] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tier, setTier] = useState('free');

  // Fasting state
  const [fastingProtocol, setFastingProtocol] = useState('16:8');
  const [fastingActive, setFastingActive] = useState(false);
  const [fastStartTime, setFastStartTime] = useState(null);
  const [countdown, setCountdown] = useState('00:00:00');
  const [notifEnabled, setNotifEnabled] = useState(true);
  const [fastingHistory, setFastingHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);

  const completionFiredRef = useRef(false);

  useEffect(() => {
    loadProfile();
    restoreTimer();
  }, []);

  useEffect(() => {
    if (!fastingActive || !fastStartTime) return;
    const interval = setInterval(() => {
      const elapsed = Date.now() - fastStartTime;
      const total = getFastDurationMs(fastingProtocol);
      const remaining = total - elapsed;
      setCountdown(formatCountdown(remaining));

      if (remaining <= 0 && !completionFiredRef.current) {
        completionFiredRef.current = true;
        clearInterval(interval);
        if (notifEnabled) {
          Alert.alert(
            'Fast Complete',
            `You've completed your ${fastingProtocol} fast! Great discipline — time to break your fast.`
          );
        }
        finishFast(fastStartTime, Date.now());
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [fastingActive, fastStartTime, fastingProtocol]);

  async function loadProfile() {
    try {
      const data = await getUserProfile(uid);
      if (data) {
        setName(data.name || '');
        setAge(data.age ? String(data.age) : '');
        const rawGender = (data.gender || 'male').toLowerCase();
        setGender(rawGender.includes('f') ? 'female' : 'male');
        setHeight(data.height ? String(data.height) : '');
        setWeight(data.weight ? String(data.weight) : '');
        const rawGoal = (data.goal || 'maintain').toLowerCase();
        if (rawGoal.includes('lose') || rawGoal.includes('loss') || rawGoal.includes('cut')) {
          setGoal('lose');
        } else if (rawGoal.includes('gain') || rawGoal.includes('muscle') || rawGoal.includes('bulk')) {
          setGoal('gain');
        } else {
          setGoal('maintain');
        }
        const rawAct = String(data.activityLevel || data.activity_level || 'moderate').toLowerCase();
        const actNum = parseFloat(rawAct);
        if (!isNaN(actNum)) {
          if (actNum <= 1.2) setActivityLevel('sedentary');
          else if (actNum <= 1.375) setActivityLevel('light');
          else if (actNum <= 1.55) setActivityLevel('moderate');
          else if (actNum <= 1.725) setActivityLevel('active');
          else setActivityLevel('very_active');
        } else {
          if (rawAct.includes('sedentary')) setActivityLevel('sedentary');
          else if (rawAct.includes('light')) setActivityLevel('light');
          else if (rawAct.includes('very') || rawAct.includes('extreme')) setActivityLevel('very_active');
          else if (rawAct.includes('active')) setActivityLevel('active');
          else setActivityLevel('moderate');
        }
        setDietType(data.dietType || data.diet_type || 'balanced');
        setAllergies(data.allergies || '');
        setFastingProtocol(data.fastingProtocol || '16:8');
      }
      const [history, subTier] = await Promise.all([
        getFastingHistory(uid),
        getSubscriptionTier(uid),
      ]);
      setFastingHistory(history);
      setTier(subTier || 'free');
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function restoreTimer() {
    try {
      const start = await AsyncStorage.getItem('fastStartTime');
      const protocol = await AsyncStorage.getItem('fastProtocol');
      if (start) {
        setFastStartTime(Number(start));
        setFastingProtocol(protocol || '16:8');
        setFastingActive(true);
        completionFiredRef.current = false;
      }
    } catch (e) {}
  }

  async function handleSave() {
    if (!name.trim()) {
      Alert.alert('Name Required', 'Please enter your full name before saving.');
      return;
    }
    setSaving(true);
    try {
      await saveUserProfile(uid, {
        name: name.trim(),
        age: age ? Number(age) : null,
        gender,
        height: height ? Number(height) : null,
        weight: weight ? Number(weight) : null,
        goal,
        activityLevel,
        dietType,
        allergies: allergies.trim(),
        fastingProtocol,
        updatedAt: new Date().toISOString(),
      });
      Alert.alert('Saved', 'Your profile has been updated.');
    } catch (e) {
      Alert.alert('Error', 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  }

  async function startFast() {
    const now = Date.now();
    completionFiredRef.current = false;
    setFastStartTime(now);
    setFastingActive(true);
    await AsyncStorage.setItem('fastStartTime', String(now));
    await AsyncStorage.setItem('fastProtocol', fastingProtocol);
  }

  async function finishFast(start, end) {
    const durationMinutes = Math.round((end - start) / 60000);
    await AsyncStorage.removeItem('fastStartTime');
    await AsyncStorage.removeItem('fastProtocol');
    try {
      await saveFastingSession(uid, {
        protocol: fastingProtocol,
        startTime: new Date(start).toISOString(),
        endTime: new Date(end).toISOString(),
        durationMinutes,
      });
      const [history, subTier] = await Promise.all([
        getFastingHistory(uid),
        getSubscriptionTier(uid),
      ]);
      setFastingHistory(history);
      setTier(subTier || 'free');
    } catch (e) {}
    setFastingActive(false);
    setFastStartTime(null);
    setCountdown('00:00:00');
  }

  function stopFast() {
    Alert.alert('Stop Fast', 'Are you sure you want to end your current fast?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'End Fast', style: 'destructive', onPress: () => finishFast(fastStartTime, Date.now()) },
    ]);
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
        <ActivityIndicator size="large" color={COLORS.accent} />
      </View>
    );
  }

  const tierColor = TIER_COLORS[tier] || COLORS.textMuted;

  return (
    <View style={{ flex: 1 }}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bgPrimary} />
      <ScrollView contentContainerStyle={styles.scroll}>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.title}>Profile</Text>
            <View style={[styles.tierBadge, { backgroundColor: tierColor + '20', borderColor: tierColor }]}>
              <Text style={[styles.tierBadgeText, { color: tierColor }]}>{tier.toUpperCase()}</Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={() => logOut()}
            style={styles.logoutBtn}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Logout"
          >
            <Ionicons name="log-out-outline" size={16} color={COLORS.error} />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>

        {/* Personal Info */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="person-circle-outline" size={18} color={COLORS.accent} />
            <Text style={styles.sectionTitle}>Personal Information</Text>
          </View>

          <View style={styles.labelRow}>
            <Text style={styles.label}>Full Name</Text>
            <Text style={styles.required}>Required</Text>
          </View>
          <TextInput
            style={[styles.input, !name.trim() && styles.inputError]}
            value={name}
            onChangeText={setName}
            placeholder="Your full name"
            placeholderTextColor={COLORS.textDim}
            autoCapitalize="words"
          />

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Age</Text>
              <TextInput
                style={styles.input}
                value={age}
                onChangeText={setAge}
                placeholder="25"
                placeholderTextColor={COLORS.textDim}
                keyboardType="numeric"
              />
            </View>
            <View style={{ width: 12 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Gender</Text>
              <View style={styles.genderRow}>
                {['male', 'female'].map((g) => (
                  <TouchableOpacity
                    key={g}
                    style={[styles.genderBtn, gender === g && styles.genderBtnActive]}
                    onPress={() => setGender(g)}
                  >
                    <Text style={[styles.genderText, gender === g && styles.genderTextActive]}>
                      {g === 'male' ? 'Male' : 'Female'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Height (cm)</Text>
              <TextInput
                style={styles.input}
                value={height}
                onChangeText={setHeight}
                placeholder="175"
                placeholderTextColor={COLORS.textDim}
                keyboardType="numeric"
              />
            </View>
            <View style={{ width: 12 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Weight (kg)</Text>
              <TextInput
                style={styles.input}
                value={weight}
                onChangeText={setWeight}
                placeholder="70"
                placeholderTextColor={COLORS.textDim}
                keyboardType="numeric"
              />
            </View>
          </View>
        </View>

        {/* Fitness Goals */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="trophy-outline" size={18} color={COLORS.secondary} />
            <Text style={styles.sectionTitle}>Fitness Goals</Text>
          </View>

          <Text style={styles.label}>Primary Goal</Text>
          <View style={styles.pillsRow}>
            {GOALS.map(({ value, label, icon }) => {
              const active = goal === value;
              return (
                <TouchableOpacity
                  key={value}
                  style={[styles.pill, active && styles.pillActive]}
                  onPress={() => setGoal(value)}
                >
                  <Ionicons name={icon} size={14} color={active ? COLORS.accent : COLORS.textMuted} />
                  <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Activity Level</Text>
          <View style={{ gap: 8 }}>
            {ACTIVITY_LEVELS.map(({ value, label }) => {
              const active = activityLevel === value;
              return (
                <TouchableOpacity
                  key={value}
                  style={[styles.activityBtn, active && styles.activityBtnActive]}
                  onPress={() => setActivityLevel(value)}
                >
                  <Text style={[styles.activityText, active && styles.activityTextActive]}>
                    {label}
                  </Text>
                  {active && <Ionicons name="checkmark-circle" size={18} color={COLORS.accent} />}
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Diet Type</Text>
          <View style={styles.pillsRow}>
            {['balanced', 'vegetarian', 'vegan', 'keto'].map((t) => {
              const active = dietType === t;
              return (
                <TouchableOpacity
                  key={t}
                  style={[styles.pill, active && styles.pillActive]}
                  onPress={() => setDietType(t)}
                >
                  <Text style={[styles.pillText, active && styles.pillTextActive]}>
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Allergies / Dislikes</Text>
          <TextInput
            style={styles.input}
            value={allergies}
            onChangeText={setAllergies}
            placeholder="e.g. peanuts, dairy"
            placeholderTextColor={COLORS.textDim}
          />
        </View>

        {/* Intermittent Fasting */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="timer-outline" size={18} color={COLORS.info} />
            <Text style={styles.sectionTitle}>Intermittent Fasting</Text>
          </View>

          <Text style={styles.label}>Protocol</Text>
          <View style={styles.pillsRow}>
            {Object.entries(FASTING_PROTOCOLS).map(([key]) => (
              <TouchableOpacity
                key={key}
                style={[styles.pill, fastingProtocol === key && styles.pillActive]}
                onPress={() => !fastingActive && setFastingProtocol(key)}
              >
                <Text style={[styles.pillText, fastingProtocol === key && styles.pillTextActive]}>
                  {key}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.protocolDesc}>
            {FASTING_PROTOCOLS[fastingProtocol]?.label} — Fast {FASTING_PROTOCOLS[fastingProtocol]?.fast}h, eat {FASTING_PROTOCOLS[fastingProtocol]?.eat}h
          </Text>

          <View style={styles.timerCard}>
            <View style={styles.timerStatusRow}>
              <View style={[styles.statusDot, { backgroundColor: fastingActive ? COLORS.error : COLORS.textDim }]} />
              <Text style={styles.timerLabel}>{fastingActive ? 'Fasting Active' : 'Not Fasting'}</Text>
            </View>
            <Text style={styles.timerDisplay}>{fastingActive ? countdown : '--:--:--'}</Text>

            <TouchableOpacity
              style={styles.timerBtn}
              onPress={fastingActive ? stopFast : startFast}
              activeOpacity={0.85}
            >
              <View style={[styles.timerBtnGradient, { backgroundColor: fastingActive ? COLORS.error : COLORS.accentDark }]}>
                <Ionicons name={fastingActive ? 'stop' : 'play'} size={16} color="#fff" />
                <Text style={styles.timerBtnText}>
                  {fastingActive ? 'Stop Fast' : 'Start Fast'}
                </Text>
              </View>
            </TouchableOpacity>

            <View style={styles.notifRow}>
              <Text style={styles.notifLabel}>Completion alert</Text>
              <Switch
                value={notifEnabled}
                onValueChange={setNotifEnabled}
                trackColor={{ false: COLORS.border, true: COLORS.accent }}
                thumbColor="#fff"
              />
            </View>
          </View>

          <TouchableOpacity
            style={styles.historyToggle}
            onPress={() => setShowHistory(!showHistory)}
          >
            <Text style={styles.historyToggleText}>
              Fasting History ({fastingHistory.length})
            </Text>
            <Ionicons
              name={showHistory ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={COLORS.accent}
            />
          </TouchableOpacity>

          {showHistory && (
            <View style={styles.historyList}>
              {fastingHistory.length === 0 ? (
                <Text style={styles.noHistory}>No fasting sessions yet.</Text>
              ) : (
                fastingHistory.map((s, i) => (
                  <View key={s.id || i} style={styles.historyItem}>
                    <Text style={styles.historyProtocol}>{s.protocol}</Text>
                    <Text style={styles.historyDuration}>{s.durationMinutes} min</Text>
                    <Text style={styles.historyDate}>
                      {s.startTime ? new Date(s.startTime).toLocaleDateString() : '—'}
                    </Text>
                  </View>
                ))
              )}
            </View>
          )}
        </View>

        {/* Manage Subscription */}
        <TouchableOpacity
          style={styles.subscriptionBtn}
          onPress={() => navigation?.navigate('Subscription')}
          activeOpacity={0.85}
        >
          <View style={styles.subscriptionIconBox}>
            <Ionicons name="diamond-outline" size={20} color={COLORS.secondary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.subscriptionBtnText}>Manage Subscription</Text>
            <Text style={styles.subscriptionBtnSub}>Current plan: {tier.toUpperCase()}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} />
        </TouchableOpacity>

        {/* Save Button */}
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving} activeOpacity={0.85}>
          <View style={[styles.saveBtnGradient, { backgroundColor: COLORS.accentDark }]}>
            {saving
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.saveBtnText}>Save Profile</Text>
            }
          </View>
        </TouchableOpacity>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { padding: 20, paddingTop: SAFE_TOP, paddingBottom: 48, gap: 16 },

  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 26, fontWeight: '900', color: COLORS.textPrimary },
  tierBadge: { borderWidth: 1, borderRadius: RADIUS.full, paddingHorizontal: 10, paddingVertical: 3 },
  tierBadgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: COLORS.bgSecondary, paddingHorizontal: 14, minHeight: 40,
    borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border,
  },
  logoutText: { color: COLORS.error, fontSize: 13, fontWeight: '700' },

  section: {
    backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg,
    padding: 18, borderWidth: 1, borderColor: COLORS.border, gap: 4,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },

  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  required: { color: COLORS.error, fontSize: 11, fontWeight: '700', marginTop: 12 },

  input: {
    backgroundColor: COLORS.bgInner, color: COLORS.textPrimary, borderRadius: RADIUS.sm,
    paddingHorizontal: 14, minHeight: 48, fontSize: 15,
    borderWidth: 1, borderColor: COLORS.border,
  },
  inputError: { borderColor: COLORS.error },
  row: { flexDirection: 'row' },

  genderRow: { flexDirection: 'row', gap: 8 },
  genderBtn: {
    flex: 1, minHeight: 48, borderRadius: RADIUS.sm, alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLORS.bgInner, borderWidth: 1, borderColor: COLORS.border,
  },
  genderBtnActive: { borderColor: COLORS.accent, backgroundColor: COLORS.accentBg },
  genderText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '700' },
  genderTextActive: { color: COLORS.accent },

  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: RADIUS.full,
    backgroundColor: COLORS.bgInner, borderWidth: 1, borderColor: COLORS.border,
  },
  pillActive: { borderColor: COLORS.accent, backgroundColor: COLORS.accentBg },
  pillText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  pillTextActive: { color: COLORS.accent, fontWeight: '700' },

  activityBtn: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: COLORS.bgInner, paddingHorizontal: 14, minHeight: 48,
    borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border,
  },
  activityBtnActive: { borderColor: COLORS.accent, backgroundColor: COLORS.accentBg },
  activityText: { color: COLORS.textMuted, fontSize: 14, fontWeight: '600' },
  activityTextActive: { color: COLORS.textPrimary, fontWeight: '700' },

  protocolDesc: { color: COLORS.textMuted, fontSize: 12, marginTop: 8, marginBottom: 6 },
  timerCard: {
    backgroundColor: COLORS.bgInner, borderRadius: RADIUS.md, padding: 18,
    alignItems: 'center', gap: 12, borderWidth: 1, borderColor: COLORS.border, marginTop: 6,
  },
  timerStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  timerLabel: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '700' },
  timerDisplay: { fontSize: 38, fontWeight: '900', color: COLORS.textPrimary, letterSpacing: 2 },
  timerBtn: { width: '100%', borderRadius: RADIUS.sm, overflow: 'hidden' },
  timerBtnGradient: {
    minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  timerBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  notifRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    width: '100%', marginTop: 4,
  },
  notifLabel: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },

  historyToggle: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, marginTop: 12, paddingVertical: 8,
  },
  historyToggleText: { color: COLORS.accent, fontSize: 13, fontWeight: '700' },
  historyList: { gap: 8, marginTop: 4 },
  noHistory: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center', paddingVertical: 8 },
  historyItem: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: COLORS.bgInner, padding: 12, borderRadius: RADIUS.sm,
    borderWidth: 1, borderColor: COLORS.border,
  },
  historyProtocol: { color: COLORS.accent, fontWeight: '800', fontSize: 13 },
  historyDuration: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '600' },
  historyDate: { color: COLORS.textMuted, fontSize: 12 },

  subscriptionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg,
    padding: 16, borderWidth: 1, borderColor: COLORS.border,
  },
  subscriptionIconBox: {
    width: 42, height: 42, borderRadius: RADIUS.md,
    backgroundColor: COLORS.secondaryBg, alignItems: 'center', justifyContent: 'center',
  },
  subscriptionBtnText: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '800' },
  subscriptionBtnSub: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },

  saveBtn: { borderRadius: RADIUS.md, overflow: 'hidden', marginTop: 4 },
  saveBtnGradient: { minHeight: 54, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
