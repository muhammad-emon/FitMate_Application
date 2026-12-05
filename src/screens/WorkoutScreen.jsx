import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, StatusBar, ActivityIndicator, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import YoutubePlayer from 'react-native-youtube-iframe';
import { auth } from '../config/firebase';
import {
  getUserProfile,
  saveWorkoutPlan,
  getWorkoutPlan,
} from '../services/firestoreService';
import { getSubscriptionTier } from '../services/subscriptionService';
import { selectRoutine, resolveYoutubeId } from '../utils/workoutSelector';
import { generateWorkoutPlan } from '../services/api';
import { COLORS, RADIUS, SAFE_TOP } from '../theme/colors';

const GOAL_COLORS = {
  'Lose Weight':       [COLORS.secondary, '#C2410C'],
  'Gain Muscle':       [COLORS.accent, '#047857'],
  'Maintain Fitness':  [COLORS.info, '#0284C7'],
  'Build Muscle Mass': [COLORS.purple, '#6D28D9'],
};

const GOAL_LABELS = {
  lose: 'Lose Weight',
  gain: 'Gain Muscle',
  maintain: 'Maintain Fitness',
};

function RoutineBanner({ routine, isAIGenerated }) {
  const goalLabel = GOAL_LABELS[String(routine.goal || '').toLowerCase()] || routine.goal;
  const colors = GOAL_COLORS[goalLabel] || [COLORS.accent, '#047857'];
  return (
    <View style={[styles.bannerCard, { borderColor: colors[0] + '44' }]}>
      <View style={[styles.bannerGradient, { backgroundColor: COLORS.bgSecondary }]}>
        <View style={styles.bannerTop}>
          <View style={[styles.goalBadge, { backgroundColor: colors[0] + '22', borderColor: colors[0] }]}>
            <Text style={[styles.goalBadgeText, { color: colors[0] }]}>{goalLabel}</Text>
          </View>
          {isAIGenerated && (
            <View style={styles.aiBadge}>
              <Ionicons name="sparkles" size={11} color={COLORS.accent} />
              <Text style={styles.aiBadgeText}>AI Generated</Text>
            </View>
          )}
        </View>
        <Text style={styles.routineName}>{routine.name}</Text>
        <Text style={styles.routineDesc}>{routine.description}</Text>
        <View style={styles.routineMeta}>
          <View style={styles.metaItem}>
            <Ionicons name="calendar-outline" size={14} color={colors[0]} />
            <Text style={styles.metaText}>{routine.daysPerWeek} days / week</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="barbell-outline" size={14} color={colors[0]} />
            <Text style={styles.metaText}>{routine.exercises.length} exercises</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function ExerciseCard({ exercise, index, isPlaying, onPlay }) {
  const videoId = resolveYoutubeId(exercise);
  return (
    <View style={[styles.exerciseCard, isPlaying && styles.exerciseCardActive]}>
      <View style={styles.exerciseHeader}>
        <View style={[styles.exerciseIndex, isPlaying && styles.exerciseIndexActive]}>
          <Text style={[styles.exerciseIndexText, isPlaying && { color: COLORS.onAccent }]}>
            {index + 1}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.exerciseName}>{exercise.name}</Text>
          <Text style={styles.muscleGroup}>{exercise.muscleGroup}</Text>
        </View>
        <TouchableOpacity
          style={[styles.watchBtn, isPlaying && styles.watchBtnActive]}
          onPress={onPlay}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? 'Close tutorial' : 'Watch tutorial'}
        >
          <Ionicons
            name={isPlaying ? 'close' : 'play'}
            size={13}
            color={isPlaying ? COLORS.textSecondary : COLORS.accent}
          />
          <Text style={[styles.watchBtnText, isPlaying && { color: COLORS.textSecondary }]}>
            {isPlaying ? 'Close' : 'Watch'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.setsRow}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{exercise.sets} sets</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{exercise.reps}</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{exercise.rest} rest</Text>
        </View>
      </View>

      {isPlaying && (
        <View style={styles.playerBox}>
          <YoutubePlayer
            height={210}
            videoId={videoId}
            play={true}
          />
        </View>
      )}
    </View>
  );
}

export default function WorkoutScreen() {
  const uid = auth.currentUser?.uid;
  const [routine,       setRoutine]       = useState(null);
  const [loading,       setLoading]       = useState(true);
  const [generating,    setGenerating]    = useState(false);
  const [error,         setError]         = useState(false);
  const [activeId,      setActiveId]      = useState(null);
  const [isAIGenerated, setIsAIGenerated] = useState(false);
  const [subscription,  setSubscription]  = useState('free');

  useEffect(() => {
    if (uid) loadRoutine();
  }, [uid]);

  async function loadRoutine() {
    try {
      setLoading(true);
      const [profile, saved, tier] = await Promise.all([
        getUserProfile(uid),
        getWorkoutPlan(uid),
        getSubscriptionTier(uid),
      ]);

      setSubscription(tier || 'free');

      if (!profile) { setError(true); return; }

      if (saved && saved.exercises?.length > 0) {
        setRoutine(saved);
        setIsAIGenerated(!!saved.aiGenerated);
      } else {
        const selected = selectRoutine(profile);
        if (!selected) { setError(true); return; }
        await saveWorkoutPlan(uid, { ...selected, aiGenerated: false });
        setRoutine(selected);
        setIsAIGenerated(false);
      }
    } catch (e) {
      console.error('[WorkoutScreen] loadRoutine error:', e);
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateAI() {
    if (subscription === 'free') {
      Alert.alert(
        'Pro Feature',
        'AI-generated workout plans are available for Pro and Ultra subscribers. Upgrade to unlock.',
        [{ text: 'OK' }]
      );
      return;
    }

    try {
      setGenerating(true);
      const profile = await getUserProfile(uid);
      if (!profile) throw new Error('No profile');

      const aiPlan = await generateWorkoutPlan(profile);

      if (!aiPlan || !aiPlan.exercises?.length) {
        Alert.alert('Generation Failed', 'Could not generate a plan right now. Your current plan is still active.');
        return;
      }

      const planToSave = { ...aiPlan, aiGenerated: true };
      await saveWorkoutPlan(uid, planToSave);
      setRoutine(planToSave);
      setIsAIGenerated(true);
      setActiveId(null);
    } catch (e) {
      console.error('[WorkoutScreen] handleGenerateAI error:', e);
      Alert.alert('Error', 'Something went wrong. Please try again.');
    } finally {
      setGenerating(false);
    }
  }

  function handlePlay(exercise) {
    setActiveId((prev) => (prev === exercise.name ? null : exercise.name));
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
        <ActivityIndicator color={COLORS.accent} size="large" />
        <Text style={styles.loadingText}>Loading your workout...</Text>
      </View>
    );
  }

  if (error || !routine) {
    return (
      <View style={styles.centered}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
        <Ionicons name="barbell-outline" size={44} color={COLORS.textMuted} />
        <Text style={styles.errorText}>Could not load workout.{'\n'}Complete your profile first.</Text>
      </View>
    );
  }

  const isPremium = subscription === 'pro' || subscription === 'ultra';

  return (
    <View style={{ flex: 1 }}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bgPrimary} />

      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.pageTitle}>Your Workout Plan</Text>

        <RoutineBanner routine={routine} isAIGenerated={isAIGenerated} />

        {isPremium && (
          <TouchableOpacity
            style={[styles.generateBtn, generating && styles.generateBtnDisabled]}
            onPress={handleGenerateAI}
            disabled={generating}
            activeOpacity={0.85}
          >
            <View style={[styles.generateBtnGradient, { backgroundColor: COLORS.accentDark }]}>
              {generating ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Ionicons name="sparkles-outline" size={18} color="#fff" />
                  <Text style={styles.generateBtnText}>
                    {isAIGenerated ? 'Regenerate AI Plan' : 'Generate AI Plan'}
                  </Text>
                </>
              )}
            </View>
          </TouchableOpacity>
        )}

        <View style={styles.whyCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <Ionicons name="information-circle-outline" size={16} color={COLORS.accent} />
            <Text style={styles.whyTitle}>Why this plan?</Text>
          </View>
          <Text style={styles.whyText}>
            {isAIGenerated
              ? 'This routine was generated by AI based on your fitness goal, body metrics, and activity level. Regenerate anytime to get a fresh plan.'
              : 'This routine was automatically selected based on your fitness goal, activity level, and BMI. Update your profile anytime to get a different recommendation.'}
          </Text>
        </View>

        <Text style={styles.sectionTitle}>EXERCISES — TAP WATCH FOR TUTORIAL</Text>
        {routine.exercises.map((ex, i) => (
          <ExerciseCard
            key={ex.name}
            exercise={ex}
            index={i}
            isPlaying={activeId === ex.name}
            onPlay={() => handlePlay(ex)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  centered:           { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12, padding: 32 },
  loadingText:        { color: COLORS.textMuted, fontSize: 13 },
  errorText:          { color: COLORS.textMuted, fontSize: 15, textAlign: 'center', lineHeight: 24 },

  scroll:             { padding: 20, paddingTop: SAFE_TOP, paddingBottom: 48, gap: 14 },
  pageTitle:          { fontSize: 26, fontWeight: '900', color: COLORS.textPrimary },

  bannerCard:         { borderRadius: RADIUS.xl, overflow: 'hidden', borderWidth: 1, backgroundColor: COLORS.bgSecondary },
  bannerGradient:     { padding: 20, gap: 10 },
  bannerTop:          { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  goalBadge:          { borderWidth: 1, borderRadius: RADIUS.full, paddingHorizontal: 12, paddingVertical: 4 },
  goalBadgeText:      { fontSize: 12, fontWeight: '800' },
  aiBadge:            { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: RADIUS.full, paddingHorizontal: 10, paddingVertical: 4, borderColor: COLORS.accent, backgroundColor: COLORS.accentBg },
  aiBadgeText:        { fontSize: 11, fontWeight: '800', color: COLORS.accent },
  routineName:        { fontSize: 22, fontWeight: '900', color: COLORS.textPrimary },
  routineDesc:        { color: COLORS.textSecondary, fontSize: 13, lineHeight: 20 },
  routineMeta:        { flexDirection: 'row', gap: 18, marginTop: 4 },
  metaItem:           { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText:           { color: COLORS.textPrimary, fontSize: 13, fontWeight: '700' },

  generateBtn:         { borderRadius: RADIUS.md, overflow: 'hidden' },
  generateBtnDisabled: { opacity: 0.6 },
  generateBtnGradient: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  generateBtnText:     { color: '#fff', fontSize: 15, fontWeight: '800' },

  whyCard:            { backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.md, padding: 14, borderWidth: 1, borderColor: COLORS.border },
  whyTitle:           { color: COLORS.accent, fontSize: 13, fontWeight: '800' },
  whyText:            { color: COLORS.textMuted, fontSize: 13, lineHeight: 20 },

  sectionTitle:       { color: COLORS.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1, marginTop: 4 },

  exerciseCard:       { backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg, padding: 16, borderWidth: 1, borderColor: COLORS.border, gap: 12 },
  exerciseCardActive: { borderColor: COLORS.accent },
  exerciseHeader:     { flexDirection: 'row', alignItems: 'center', gap: 12 },
  exerciseIndex:      { width: 36, height: 36, borderRadius: RADIUS.sm, backgroundColor: COLORS.accentBg, justifyContent: 'center', alignItems: 'center' },
  exerciseIndexActive:{ backgroundColor: COLORS.accent },
  exerciseIndexText:  { color: COLORS.accent, fontWeight: '900', fontSize: 14 },
  exerciseName:       { color: COLORS.textPrimary, fontSize: 16, fontWeight: '800' },
  muscleGroup:        { color: COLORS.textMuted, fontSize: 12, marginTop: 2, textTransform: 'capitalize' },
  watchBtn:           { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: COLORS.accentBg, borderRadius: RADIUS.sm, paddingHorizontal: 12, minHeight: 38, borderWidth: 1, borderColor: COLORS.accent },
  watchBtnActive:     { backgroundColor: COLORS.bgElevated, borderColor: COLORS.border },
  watchBtnText:       { color: COLORS.accent, fontSize: 12, fontWeight: '800' },

  setsRow:            { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  badge:              { backgroundColor: COLORS.bgInner, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: COLORS.borderSubtle },
  badgeText:          { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },

  playerBox:          { borderRadius: RADIUS.md, overflow: 'hidden', marginTop: 4 },
});
