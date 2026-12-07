import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, StatusBar, Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { auth } from '../config/firebase';
import { saveFeedback } from '../services/firestoreService';
import { COLORS, RADIUS, SAFE_TOP } from '../theme/colors';

const RATING_LABELS = ['', 'Terrible', 'Poor', 'Okay', 'Good', 'Excellent'];

export default function FeedbackScreen() {
  const uid = auth.currentUser?.uid;
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit() {
    if (rating === 0) {
      Alert.alert('Rating required', 'Please select a star rating before submitting.');
      return;
    }
    if (message.trim().length < 5) {
      Alert.alert('Message too short', 'Please write at least a few words about your experience.');
      return;
    }

    setSubmitting(true);
    try {
      await saveFeedback(uid, rating, message.trim());
      setSubmitted(true);
    } catch (e) {
      console.error('Feedback error:', e.message);
      Alert.alert('Error', 'Could not submit feedback. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setRating(0);
    setMessage('');
    setSubmitted(false);
  }

  if (submitted) {
    return (
      <View style={styles.centered}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
        <StatusBar barStyle="light-content" backgroundColor={COLORS.bgPrimary} />
        <View style={styles.successIconBox}>
          <Ionicons name="checkmark-circle" size={56} color={COLORS.accent} />
        </View>
        <Text style={styles.successTitle}>Thank you!</Text>
        <Text style={styles.successMsg}>
          Your feedback has been saved. It helps us make FitMate better for everyone.
        </Text>
        <TouchableOpacity style={styles.resetBtn} onPress={handleReset} activeOpacity={0.85}>
          <View style={[styles.resetBtnGrad, { backgroundColor: COLORS.accentDark }]}>
            <Text style={styles.resetBtnText}>Submit Another</Text>
          </View>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={{ flex: 1 }}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
        <StatusBar barStyle="light-content" backgroundColor={COLORS.bgPrimary} />

        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.title}>Send Feedback</Text>
          <Text style={styles.subtitle}>Help us improve FitMate for you</Text>

          {/* Star Rating Card */}
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>How would you rate the app?</Text>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => {
                const active = rating >= star;
                return (
                  <TouchableOpacity
                    key={star}
                    onPress={() => setRating(star)}
                    activeOpacity={0.75}
                    style={styles.starBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Rate ${star} stars`}
                  >
                    <Ionicons
                      name={active ? 'star' : 'star-outline'}
                      size={38}
                      color={active ? COLORS.warning : COLORS.border}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
            {rating > 0 && (
              <View style={styles.ratingBadge}>
                <Text style={styles.ratingLabel}>{RATING_LABELS[rating]}</Text>
              </View>
            )}
          </View>

          {/* Message Card */}
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Tell us more</Text>
            <TextInput
              style={styles.messageInput}
              placeholder="What did you like? What can we improve? Any bugs you found?"
              placeholderTextColor={COLORS.textDim}
              value={message}
              onChangeText={setMessage}
              multiline
              numberOfLines={6}
              maxLength={500}
              textAlignVertical="top"
            />
            <Text style={styles.charCount}>{message.length}/500</Text>
          </View>

          {/* Category Chips */}
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Topic tags (optional)</Text>
            <View style={styles.chipsRow}>
              {['UI Design', 'Diet Plan', 'Workout', 'AI Coach', 'Health Metrics', 'Performance', 'Bug Report'].map((chip) => (
                <TouchableOpacity
                  key={chip}
                  style={styles.chip}
                  onPress={() => setMessage((prev) => prev ? `${prev} [${chip}]` : `[${chip}] `)}
                >
                  <Text style={styles.chipText}>{chip}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Submit */}
          <TouchableOpacity
            style={[styles.submitBtn, (rating === 0 || submitting) && styles.submitBtnDisabled]}
            onPress={handleSubmit}
            disabled={rating === 0 || submitting}
            activeOpacity={0.85}
          >
            <View style={[styles.submitBtnGrad, { backgroundColor: rating > 0 ? COLORS.accentDark : COLORS.bgElevated }]}>
              {submitting
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={styles.submitBtnText}>Submit Feedback</Text>
              }
            </View>
          </TouchableOpacity>

          <View style={styles.privacyRow}>
            <Ionicons name="lock-closed-outline" size={14} color={COLORS.textDim} />
            <Text style={styles.privacyNote}>
              Saved securely and reviewed by the FitMate team.
            </Text>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 16 },
  scroll: { padding: 20, paddingTop: SAFE_TOP, paddingBottom: 48, gap: 16 },
  title: { color: COLORS.textPrimary, fontSize: 26, fontWeight: '900' },
  subtitle: { color: COLORS.textMuted, fontSize: 14, marginTop: -10 },

  card: {
    backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg,
    padding: 18, borderWidth: 1, borderColor: COLORS.border, gap: 10,
  },
  sectionLabel: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '800' },
  starsRow: { flexDirection: 'row', gap: 6, justifyContent: 'space-between', paddingHorizontal: 4 },
  starBtn: { padding: 6 },
  ratingBadge: {
    alignSelf: 'flex-start', backgroundColor: '#F59E0B22',
    borderColor: '#F59E0B55', borderWidth: 1,
    paddingHorizontal: 12, paddingVertical: 4, borderRadius: RADIUS.full,
  },
  ratingLabel: { color: COLORS.warning, fontSize: 13, fontWeight: '800' },

  messageInput: {
    backgroundColor: COLORS.bgInner, borderRadius: RADIUS.md, padding: 14,
    color: COLORS.textPrimary, fontSize: 14, lineHeight: 22, minHeight: 130,
    borderWidth: 1, borderColor: COLORS.border,
  },
  charCount: { color: COLORS.textDim, fontSize: 12, textAlign: 'right' },

  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: COLORS.bgInner, paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: RADIUS.full, borderWidth: 1, borderColor: COLORS.border,
  },
  chipText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600' },

  submitBtn: { borderRadius: RADIUS.md, overflow: 'hidden' },
  submitBtnDisabled: { opacity: 0.55 },
  submitBtnGrad: { minHeight: 54, alignItems: 'center', justifyContent: 'center' },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  privacyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  privacyNote: { color: COLORS.textDim, fontSize: 12 },

  successIconBox: {
    width: 88, height: 88, borderRadius: 44, backgroundColor: COLORS.accentBg,
    alignItems: 'center', justifyContent: 'center',
  },
  successTitle: { color: COLORS.textPrimary, fontSize: 28, fontWeight: '900' },
  successMsg: { color: COLORS.textMuted, fontSize: 15, textAlign: 'center', lineHeight: 24 },
  resetBtn: { borderRadius: RADIUS.md, overflow: 'hidden', width: '100%' },
  resetBtnGrad: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  resetBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
});
