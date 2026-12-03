import React from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Image, StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SAFE_TOP } from '../theme/colors';

const FEATURES = [
  { icon: 'restaurant-outline', label: 'AI Diet Plans', color: COLORS.accent },
  { icon: 'sparkles-outline',   label: 'Zenith Coach',  color: COLORS.secondary },
  { icon: 'barbell-outline',    label: 'Workouts',      color: COLORS.info },
];

export default function LandingScreen({ navigation }) {
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bgPrimary} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />

      {/* Subtle top athletic glow */}
      <View style={styles.heroGlow} pointerEvents="none" />

      {/* Logo & App Title */}
      <View style={styles.heroSection}>
        <View style={styles.logoRing}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.logoImage}
            resizeMode="cover"
          />
        </View>
        <View style={styles.badge}>
          <Ionicons name="flash" size={12} color={COLORS.secondary} />
          <Text style={styles.badgeText}>AI FITNESS &amp; NUTRITION</Text>
        </View>
        <Text style={styles.appName}>FitMate</Text>
        <Text style={styles.tagline}>
          Personalized workouts, Bangladeshi diet plans, and smart health analytics in one app.
        </Text>
      </View>

      {/* Feature highlight cards */}
      <View style={styles.featureGrid}>
        {FEATURES.map((f) => (
          <View key={f.label} style={styles.featureCard}>
            <View style={[styles.featureIconBox, { backgroundColor: f.color + '20' }]}>
              <Ionicons name={f.icon} size={20} color={f.color} />
            </View>
            <Text style={styles.featureLabel}>{f.label}</Text>
          </View>
        ))}
      </View>

      {/* Primary & Secondary CTAs */}
      <View style={styles.buttonsSection}>
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => navigation.navigate('Login')}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Login"
        >
          <View style={[styles.btnGradient, { backgroundColor: COLORS.accentDark }]}>
            <Text style={styles.primaryBtnText}>Login</Text>
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() => navigation.navigate('Signup')}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Create Account"
        >
          <Text style={styles.secondaryBtnText}>Create Account</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.footerText}>Train smarter every day with FitMate</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: SAFE_TOP + 16,
    paddingBottom: 36,
    paddingHorizontal: 24,
  },
  heroGlow: {
    position: 'absolute',
    top: -60,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: '#10B98114',
  },
  heroSection: { alignItems: 'center', marginTop: 12 },
  logoRing: {
    padding: 5,
    borderRadius: 64,
    borderWidth: 2,
    borderColor: '#10B98155',
    backgroundColor: COLORS.bgSecondary,
    marginBottom: 18,
  },
  logoImage: {
    width: 104,
    height: 104,
    borderRadius: 52,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.secondaryBg,
    borderWidth: 1,
    borderColor: '#F9731644',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    marginBottom: 12,
  },
  badgeText: {
    color: COLORS.secondaryLight,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  appName: {
    fontSize: 42,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.5,
  },
  tagline: {
    fontSize: 15,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 22,
    maxWidth: 300,
  },
  featureGrid: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  featureCard: {
    flex: 1,
    backgroundColor: COLORS.bgSecondary,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 8,
  },
  featureIconBox: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  buttonsSection: { width: '100%', gap: 12 },
  primaryBtn: { borderRadius: RADIUS.md, overflow: 'hidden' },
  btnGradient: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADIUS.md,
  },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  secondaryBtn: {
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1.5,
    borderColor: COLORS.accent,
  },
  secondaryBtnText: { color: COLORS.accent, fontSize: 16, fontWeight: '700' },
  footerText: { color: COLORS.textDim, fontSize: 12, fontWeight: '500' },
});
