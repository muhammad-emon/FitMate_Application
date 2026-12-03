import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, StatusBar, KeyboardAvoidingView,
  Platform, ActivityIndicator, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { sendPasswordReset } from '../services/authService';
import { COLORS, RADIUS, SAFE_TOP } from '../theme/colors';

export default function ForgotPasswordScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleReset() {
    if (!email) {
      Alert.alert('Missing Email', 'Please enter your email address.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      const msg =
        err.code === 'auth/user-not-found' ? 'No account found with this email.' :
        err.code === 'auth/invalid-email' ? 'Invalid email address.' :
        'Something went wrong. Please try again.';
      Alert.alert('Error', msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bgPrimary} />

      <View style={styles.container}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={20} color={COLORS.accent} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>

        {!sent ? (
          <View style={styles.card}>
            <View style={styles.header}>
              <View style={styles.iconBox}>
                <Ionicons name="key-outline" size={32} color={COLORS.secondary} />
              </View>
              <Text style={styles.title}>Forgot Password?</Text>
              <Text style={styles.subtitle}>
                Enter your email and we&apos;ll send you a link to reset your password.
              </Text>
            </View>

            <Text style={styles.label}>Email Address</Text>
            <View style={styles.inputRow}>
              <Ionicons name="mail-outline" size={18} color={COLORS.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="you@example.com"
                placeholderTextColor={COLORS.textDim}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <TouchableOpacity
              style={styles.btn}
              onPress={handleReset}
              disabled={loading}
              activeOpacity={0.85}
            >
              <View style={[styles.btnGradient, { backgroundColor: COLORS.accentDark }]}>
                {loading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={styles.btnText}>Send Reset Link</Text>
                }
              </View>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.successContainer}>
            <View style={styles.successIconBox}>
              <Ionicons name="checkmark-circle" size={56} color={COLORS.accent} />
            </View>
            <Text style={styles.successTitle}>Email Sent</Text>
            <Text style={styles.successMsg}>
              Check your inbox at{'\n'}
              <Text style={styles.emailHighlight}>{email}</Text>
              {'\n'}for the password reset link.
            </Text>
            <TouchableOpacity
              style={[styles.btn, { width: '100%' }]}
              onPress={() => navigation.navigate('Login')}
              activeOpacity={0.85}
            >
              <View style={[styles.btnGradient, { backgroundColor: COLORS.accentDark }]}>
                <Text style={styles.btnText}>Back to Login</Text>
              </View>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 24, paddingTop: SAFE_TOP },
  backBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    alignSelf: 'flex-start', minHeight: 44, marginBottom: 24,
  },
  backText: { color: COLORS.accent, fontSize: 15, fontWeight: '700' },
  card: {
    backgroundColor: COLORS.bgSecondary,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 24,
  },
  header: { alignItems: 'center', marginBottom: 28 },
  iconBox: {
    width: 64, height: 64, borderRadius: 20,
    backgroundColor: COLORS.secondaryBg,
    borderWidth: 1, borderColor: '#F9731644',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 16,
  },
  title: { fontSize: 26, fontWeight: '900', color: COLORS.textPrimary, marginBottom: 8 },
  subtitle: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center', lineHeight: 22 },
  label: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '700', marginBottom: 8 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.bgInner, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: COLORS.border,
    paddingHorizontal: 14, minHeight: 52, marginBottom: 20,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: COLORS.textPrimary, fontSize: 15, paddingVertical: 12 },
  btn: { borderRadius: RADIUS.md, overflow: 'hidden' },
  btnGradient: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  successContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingBottom: 60 },
  successIconBox: {
    width: 88, height: 88, borderRadius: 44,
    backgroundColor: COLORS.accentBg,
    alignItems: 'center', justifyContent: 'center',
  },
  successTitle: { fontSize: 28, fontWeight: '900', color: COLORS.textPrimary },
  successMsg: { fontSize: 15, color: COLORS.textMuted, textAlign: 'center', lineHeight: 24 },
  emailHighlight: { color: COLORS.accent, fontWeight: '700' },
});
