import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, StatusBar, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { auth } from '../config/firebase';
import { getUserProfile, getDietPlan, saveDietPlan } from '../services/firestoreService';
import { analyzeHealthMetrics } from '../services/api';
import { calculateAllMetrics } from '../utils/metricsCalculator';
import { COLORS, RADIUS, SAFE_TOP } from '../theme/colors';

const BMI_COLORS = {
  Underweight: COLORS.info,
  Normal:      COLORS.success,
  Overweight:  COLORS.warning,
  Obese:       COLORS.error,
};

function MetricCard({ icon, label, value, unit, color, description }) {
  return (
    <View style={[styles.card, { borderColor: color + '38' }]}>
      <View style={[styles.cardIcon, { backgroundColor: color + '1E' }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.cardLabel}>{label}</Text>
        <Text style={[styles.cardValue, { color }]}>
          {value} <Text style={styles.cardUnit}>{unit}</Text>
        </Text>
        {description && <Text style={styles.cardDesc}>{description}</Text>}
      </View>
    </View>
  );
}

function RangeRow({ label, min, ideal, max, unit, color }) {
  return (
    <View style={[styles.rangeCard, { borderColor: color + '38' }]}>
      <View style={styles.rangeHeader}>
        <Ionicons name="body-outline" size={16} color={color} />
        <Text style={[styles.rangeLabel, { color }]}>{label}</Text>
      </View>
      <View style={styles.rangeRow}>
        <View style={styles.rangeCol}>
          <Text style={styles.rangeCaption}>Min</Text>
          <Text style={[styles.rangeVal, { color: COLORS.textSecondary }]}>{min}</Text>
          <Text style={styles.rangeUnit}>{unit}</Text>
        </View>
        <View style={[styles.rangeCol, styles.rangeColIdeal]}>
          <Text style={styles.rangeCaption}>Ideal</Text>
          <Text style={[styles.rangeValIdeal, { color }]}>{ideal}</Text>
          <Text style={styles.rangeUnit}>{unit}</Text>
        </View>
        <View style={styles.rangeCol}>
          <Text style={styles.rangeCaption}>Max</Text>
          <Text style={[styles.rangeVal, { color: COLORS.textSecondary }]}>{max}</Text>
          <Text style={styles.rangeUnit}>{unit}</Text>
        </View>
      </View>
    </View>
  );
}

function MacroBar({ macros, calorieTarget }) {
  if (!macros) return null;
  const total = macros.protein * 4 + macros.carbs * 4 + macros.fat * 9;
  const pPct  = ((macros.protein * 4) / total) * 100;
  const cPct  = ((macros.carbs * 4)   / total) * 100;
  const fPct  = ((macros.fat * 9)     / total) * 100;

  return (
    <View style={styles.macroCard}>
      <View style={styles.macroHeaderRow}>
        <Text style={styles.macroTitle}>Daily Macro Split</Text>
        <Text style={styles.macroSub}>{calorieTarget} kcal</Text>
      </View>

      <View style={styles.macroBarTrack}>
        <View style={[styles.macroBarSeg, { flex: pPct, backgroundColor: COLORS.secondary }]} />
        <View style={[styles.macroBarSeg, { flex: cPct, backgroundColor: COLORS.info }]} />
        <View style={[styles.macroBarSeg, { flex: fPct, backgroundColor: COLORS.purple }]} />
      </View>

      <View style={styles.macroLegend}>
        <View style={styles.macroItem}>
          <View style={[styles.macroDot, { backgroundColor: COLORS.secondary }]} />
          <View>
            <Text style={styles.macroGrams}>{macros.protein}g</Text>
            <Text style={styles.macroName}>Protein</Text>
          </View>
        </View>
        <View style={styles.macroItem}>
          <View style={[styles.macroDot, { backgroundColor: COLORS.info }]} />
          <View>
            <Text style={styles.macroGrams}>{macros.carbs}g</Text>
            <Text style={styles.macroName}>Carbs</Text>
          </View>
        </View>
        <View style={styles.macroItem}>
          <View style={[styles.macroDot, { backgroundColor: COLORS.purple }]} />
          <View>
            <Text style={styles.macroGrams}>{macros.fat}g</Text>
            <Text style={styles.macroName}>Fat</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

export default function HealthMetricsScreen({ navigation }) {
  const uid = auth.currentUser?.uid;

  const [metrics,    setMetrics]    = useState(null);
  const [category,   setCategory]   = useState('');
  const [profile,    setProfile]    = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [noProfile,  setNoProfile]  = useState(false);
  const [analysis,   setAnalysis]   = useState(null);
  const [analysing,  setAnalysing]  = useState(false);
  const [analyseErr, setAnalyseErr] = useState('');

  useEffect(() => { calcMetrics(); }, []);

  async function calcMetrics() {
    try {
      const dietDoc = await getDietPlan(uid);
      const p = await getUserProfile(uid);
      if (!p?.weight || !p?.height || !p?.age) { setNoProfile(true); return; }
      setProfile(p);

      const result = calculateAllMetrics(
        parseFloat(p.weight),
        parseFloat(p.height),
        parseFloat(p.age),
        p.gender        || 'male',
        p.activityLevel || 'moderate',
        p.goal          || 'maintain',
      );

      setMetrics(result);
      setCategory(result.category);

      await saveDietPlan(uid, {
        ...(dietDoc || {}),
        metrics: {
          bmi:  result.bmi,
          bmr:  result.bmr,
          tdee: result.tdee,
          bfp:  result.bfp,
        },
      });
    } catch (e) {
      console.error('calcMetrics error:', e);
      setNoProfile(true);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
        <ActivityIndicator size="large" color={COLORS.accent} />
        <Text style={styles.loadingText}>Calculating your metrics...</Text>
      </View>
    );
  }

  if (noProfile) {
    return (
      <View style={styles.centered}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
        <View style={styles.emptyIconBox}>
          <Ionicons name="clipboard-outline" size={40} color={COLORS.secondary} />
        </View>
        <Text style={styles.noProfileTitle}>Profile Incomplete</Text>
        <Text style={styles.noProfileMsg}>
          Please fill in your height, weight, age, and gender in your profile first.
        </Text>
        <TouchableOpacity style={[styles.updateBtn, { width: '100%' }]} onPress={() => navigation.navigate('Profile')}>
          <View style={[styles.updateBtnGradient, { backgroundColor: COLORS.accentDark }]}>
            <Text style={styles.updateBtnText}>Update Profile</Text>
          </View>
        </TouchableOpacity>
      </View>
    );
  }

  const bmiColor = BMI_COLORS[category] || COLORS.accent;
  const deficit  = metrics.deficit;
  const isGain   = deficit < 0;
  const targetColor = isGain ? COLORS.purple : deficit === 0 ? COLORS.accent : COLORS.error;

  return (
    <View style={{ flex: 1 }}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bgPrimary} />

      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.pageTitle}>Health Metrics</Text>
        <Text style={styles.pageSubtitle}>Calculated live from your profile data</Text>

        {/* BMI Hero Banner */}
        <View style={[styles.bmiBanner, { borderColor: bmiColor + '55' }]}>
          <View style={[styles.bmiBannerGradient, { backgroundColor: COLORS.bgSecondary }]}>
            <Text style={styles.bmiTitle}>Body Mass Index (BMI)</Text>
            <Text style={[styles.bmiValue, { color: bmiColor }]}>
              {metrics.bmi.toFixed(1)}
            </Text>
            <View style={[styles.categoryBadge, { backgroundColor: bmiColor + '28', borderColor: bmiColor + '66' }]}>
              <Text style={[styles.categoryText, { color: bmiColor }]}>{category}</Text>
            </View>
            <Text style={styles.formulaNote}>weight (kg) ÷ height (m)²</Text>
          </View>
        </View>

        {/* Energy Metabolism */}
        <Text style={styles.sectionHeader}>ENERGY METABOLISM</Text>

        <MetricCard
          icon="flame-outline"
          label="Basal Metabolic Rate (BMR)"
          value={Math.round(metrics.bmr)}
          unit="kcal/day"
          color={COLORS.secondary}
          description="Mifflin-St Jeor: calories burned at complete rest"
        />
        <MetricCard
          icon="flash-outline"
          label="Total Daily Energy Expenditure (TDEE)"
          value={Math.round(metrics.tdee)}
          unit="kcal/day"
          color={COLORS.accent}
          description="BMR × activity multiplier — your true daily burn"
        />
        <MetricCard
          icon={isGain ? 'trending-up' : deficit === 0 ? 'swap-horizontal' : 'trending-down'}
          label="Daily Calorie Target"
          value={metrics.calorieTarget}
          unit="kcal/day"
          color={targetColor}
          description={
            isGain
              ? `+${Math.abs(deficit)} kcal surplus — optimised for muscle gain`
              : deficit === 0
                ? 'Maintenance calories — no surplus or deficit'
                : `-${deficit} kcal deficit — optimised for fat loss`
          }
        />

        {/* Body Composition */}
        <Text style={styles.sectionHeader}>BODY COMPOSITION</Text>

        <MetricCard
          icon="water-outline"
          label="Body Fat Percentage (BFP)"
          value={metrics.bfp.toFixed(1)}
          unit="%"
          color={COLORS.info}
          description="Deurenberg: (1.2 × BMI) + (0.23 × age) − (10.8 × sex) − 5.4"
        />

        <RangeRow
          label="Ideal Body Weight (Devine)"
          min={metrics.idealWeight.min}
          ideal={metrics.idealWeight.ideal}
          max={metrics.idealWeight.max}
          unit="kg"
          color={COLORS.warning}
        />

        {/* Daily Targets */}
        <Text style={styles.sectionHeader}>DAILY TARGETS</Text>

        <MetricCard
          icon="beaker-outline"
          label="Daily Water Intake"
          value={metrics.waterLiters}
          unit="L / day"
          color={COLORS.info}
          description="35 ml/kg × activity boost — stays hydrated at your burn rate"
        />

        <MacroBar macros={metrics.macros} calorieTarget={metrics.calorieTarget} />

        {/* Formula reference */}
        <View style={styles.infoNote}>
          <Text style={styles.infoTitle}>Formulas Used</Text>
          <Text style={styles.infoText}>
            BMI — Quetelet (1832){'\n'}
            BMR — Mifflin-St Jeor (1990){'\n'}
            TDEE — Harris-Benedict activity scale{'\n'}
            BFP — Deurenberg (1991){'\n'}
            Ideal Weight — Devine (1974){'\n'}
            Water — 35 ml/kg with activity adjustment{'\n'}
            Macros — 30% protein · 40% carbs · 30% fat
          </Text>
        </View>

        {/* AI Analytics Section */}
        <View style={styles.analyticsCard}>
          <View style={styles.analyticsHeader}>
            <View style={styles.analyticsIconBox}>
              <Ionicons name="sparkles" size={18} color={COLORS.accent} />
            </View>
            <View>
              <Text style={styles.analyticsTitle}>AI Health Analysis</Text>
              <Text style={styles.analyticsSubtitle}>Powered by OpenAI</Text>
            </View>
          </View>

          {!analysis && !analysing && (
            <TouchableOpacity
              style={styles.analyseBtn}
              onPress={async () => {
                setAnalysing(true);
                setAnalyseErr('');
                try {
                  const result = await analyzeHealthMetrics(profile, metrics, category);
                  setAnalysis(result);
                } catch {
                  setAnalyseErr('Could not generate analysis. Please try again.');
                } finally {
                  setAnalysing(false);
                }
              }}
              activeOpacity={0.85}
            >
              <View style={[styles.analyseBtnGradient, { backgroundColor: COLORS.accentDark }]}>
                <Ionicons name="sparkles-outline" size={18} color="#fff" />
                <Text style={styles.analyseBtnText}>Analyse My Health</Text>
              </View>
            </TouchableOpacity>
          )}

          {analysing && (
            <View style={styles.analysingBox}>
              <ActivityIndicator color={COLORS.accent} size="small" />
              <Text style={styles.analysingText}>Zenith is analysing your metrics…</Text>
            </View>
          )}

          {analyseErr !== '' && (
            <Text style={styles.analyseErr}>{analyseErr}</Text>
          )}

          {analysis && (
            <View style={{ gap: 14 }}>
              <View style={styles.scoreRow}>
                <View style={styles.scoreCircle}>
                  <Text style={styles.scoreNumber}>{analysis.overallScore}</Text>
                  <Text style={styles.scoreMax}>/100</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.scoreLabel}>{analysis.scoreLabel}</Text>
                  <Text style={styles.scoreSummary}>{analysis.summary}</Text>
                </View>
              </View>

              <Text style={styles.analyticsSection}>METRIC INSIGHTS</Text>
              {analysis.insights?.map((ins, i) => {
                const statusColor = ins.status === 'Good' ? COLORS.accent : ins.status === 'Warning' ? COLORS.secondary : COLORS.error;
                return (
                  <View key={i} style={styles.insightRow}>
                    <View style={[styles.insightDot, { backgroundColor: statusColor }]} />
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <Text style={styles.insightMetric}>{ins.metric}</Text>
                        <View style={[styles.statusBadge, { backgroundColor: statusColor + '22', borderColor: statusColor }]}>
                          <Text style={[styles.statusText, { color: statusColor }]}>{ins.status}</Text>
                        </View>
                      </View>
                      <Text style={styles.insightText}>{ins.insight}</Text>
                    </View>
                  </View>
                );
              })}

              <Text style={styles.analyticsSection}>RECOMMENDATIONS</Text>
              {analysis.recommendations?.map((rec, i) => (
                <View key={i} style={styles.recRow}>
                  <Text style={styles.recBullet}>{i + 1}</Text>
                  <Text style={styles.recText}>{rec}</Text>
                </View>
              ))}

              <View style={styles.goalAdviceCard}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <Ionicons name="flag-outline" size={14} color={COLORS.accent} />
                  <Text style={styles.goalAdviceLabel}>Goal Advice</Text>
                </View>
                <Text style={styles.goalAdviceText}>{analysis.goalAdvice}</Text>
              </View>

              <TouchableOpacity onPress={() => setAnalysis(null)} style={styles.reAnalyseBtn}>
                <Ionicons name="refresh-outline" size={15} color={COLORS.textMuted} />
                <Text style={styles.reAnalyseBtnText}>Re-analyse</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <TouchableOpacity style={styles.updateBtn} onPress={() => navigation.navigate('Profile')} activeOpacity={0.85}>
          <View style={[styles.updateBtnGradient, { backgroundColor: COLORS.accentDark }]}>
            <Text style={styles.updateBtnText}>Update Profile to Recalculate</Text>
          </View>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  centered:        { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 14 },
  loadingText:     { color: COLORS.textMuted, fontSize: 13 },
  scroll:          { padding: 20, paddingTop: SAFE_TOP, paddingBottom: 48, gap: 14 },
  pageTitle:       { fontSize: 26, fontWeight: '900', color: COLORS.textPrimary },
  pageSubtitle:    { color: COLORS.textMuted, fontSize: 13, marginTop: -8 },

  sectionHeader:   { color: COLORS.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1, marginTop: 6 },

  bmiBanner:         { borderRadius: RADIUS.xl, overflow: 'hidden', borderWidth: 1 },
  bmiBannerGradient: { padding: 24, alignItems: 'center', gap: 8 },
  bmiTitle:          { color: COLORS.textSecondary, fontSize: 13, fontWeight: '700' },
  bmiValue:          { fontSize: 54, fontWeight: '900' },
  categoryBadge:     { paddingHorizontal: 16, paddingVertical: 6, borderRadius: RADIUS.full, borderWidth: 1 },
  categoryText:      { fontSize: 13, fontWeight: '800' },
  formulaNote:       { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },

  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg, padding: 16, borderWidth: 1,
  },
  cardIcon:  { width: 48, height: 48, borderRadius: RADIUS.md, justifyContent: 'center', alignItems: 'center' },
  cardLabel: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 2 },
  cardValue: { fontSize: 22, fontWeight: '900' },
  cardUnit:  { fontSize: 13, fontWeight: '500', color: COLORS.textMuted },
  cardDesc:  { color: COLORS.textMuted, fontSize: 12, marginTop: 4, lineHeight: 17 },

  rangeCard:     { backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg, padding: 16, borderWidth: 1, gap: 12 },
  rangeHeader:   { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rangeLabel:    { fontSize: 13, fontWeight: '800' },
  rangeRow:      { flexDirection: 'row' },
  rangeCol:      { flex: 1, alignItems: 'center', gap: 2 },
  rangeColIdeal: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: COLORS.border },
  rangeCaption:  { color: COLORS.textMuted, fontSize: 11, fontWeight: '700' },
  rangeVal:      { fontSize: 18, fontWeight: '800' },
  rangeValIdeal: { fontSize: 22, fontWeight: '900' },
  rangeUnit:     { color: COLORS.textDim, fontSize: 11 },

  macroCard:      { backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg, padding: 16, borderWidth: 1, borderColor: COLORS.border, gap: 12 },
  macroHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  macroTitle:     { color: COLORS.textPrimary, fontSize: 14, fontWeight: '800' },
  macroSub:       { color: COLORS.accent, fontSize: 13, fontWeight: '700' },
  macroBarTrack:  { flexDirection: 'row', height: 10, borderRadius: 6, overflow: 'hidden', backgroundColor: COLORS.bgInner },
  macroBarSeg:    { height: 10 },
  macroLegend:    { flexDirection: 'row', justifyContent: 'space-around' },
  macroItem:      { flexDirection: 'row', alignItems: 'center', gap: 8 },
  macroDot:       { width: 10, height: 10, borderRadius: 5 },
  macroGrams:     { color: COLORS.textPrimary, fontSize: 15, fontWeight: '800' },
  macroName:      { color: COLORS.textMuted, fontSize: 11 },

  infoNote:  { backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.md, padding: 14, borderWidth: 1, borderColor: COLORS.border, gap: 6 },
  infoTitle: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '800' },
  infoText:  { color: COLORS.textMuted, fontSize: 12, lineHeight: 20 },

  emptyIconBox: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: COLORS.secondaryBg,
    alignItems: 'center', justifyContent: 'center',
  },
  noProfileTitle: { fontSize: 22, fontWeight: '900', color: COLORS.textPrimary },
  noProfileMsg:   { color: COLORS.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 22 },

  updateBtn:         { borderRadius: RADIUS.md, overflow: 'hidden' },
  updateBtnGradient: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  updateBtnText:     { color: '#fff', fontSize: 15, fontWeight: '800' },

  analyticsCard: {
    backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.xl, padding: 18,
    borderWidth: 1, borderColor: COLORS.border, gap: 14,
  },
  analyticsHeader:  { flexDirection: 'row', alignItems: 'center', gap: 12 },
  analyticsIconBox: {
    width: 38, height: 38, borderRadius: RADIUS.sm,
    backgroundColor: COLORS.accentBg, alignItems: 'center', justifyContent: 'center',
  },
  analyticsTitle:    { color: COLORS.textPrimary, fontSize: 16, fontWeight: '800' },
  analyticsSubtitle: { color: COLORS.textMuted, fontSize: 11 },
  analyseBtn:        { borderRadius: RADIUS.md, overflow: 'hidden' },
  analyseBtnGradient:{ minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  analyseBtnText:    { color: '#fff', fontSize: 15, fontWeight: '800' },
  analysingBox:      { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  analysingText:     { color: COLORS.textSecondary, fontSize: 13 },
  analyseErr:        { color: COLORS.error, fontSize: 13, textAlign: 'center' },

  scoreRow:    { flexDirection: 'row', alignItems: 'center', gap: 16 },
  scoreCircle: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: COLORS.accentBg,
    borderWidth: 2, borderColor: COLORS.accent, justifyContent: 'center', alignItems: 'center',
  },
  scoreNumber:  { color: COLORS.accent, fontSize: 24, fontWeight: '900' },
  scoreMax:     { color: COLORS.textMuted, fontSize: 10 },
  scoreLabel:   { color: COLORS.textPrimary, fontSize: 16, fontWeight: '800', marginBottom: 4 },
  scoreSummary: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 18 },

  analyticsSection: { color: COLORS.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  insightRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: COLORS.bgInner, borderRadius: RADIUS.md, padding: 12,
    borderWidth: 1, borderColor: COLORS.border,
  },
  insightDot:    { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  insightMetric: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '800' },
  insightText:   { color: COLORS.textSecondary, fontSize: 12, lineHeight: 18 },
  statusBadge:   { borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  statusText:    { fontSize: 10, fontWeight: '800' },

  recRow:    { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  recBullet: {
    width: 22, height: 22, borderRadius: 11, backgroundColor: COLORS.accentBg,
    color: COLORS.accent, fontSize: 11, fontWeight: '800', textAlign: 'center', lineHeight: 22,
  },
  recText: { flex: 1, color: COLORS.textSecondary, fontSize: 13, lineHeight: 20 },

  goalAdviceCard: {
    backgroundColor: COLORS.accentBg, borderRadius: RADIUS.md, padding: 14,
    borderWidth: 1, borderColor: '#10B98155',
  },
  goalAdviceLabel: { color: COLORS.accent, fontSize: 12, fontWeight: '800' },
  goalAdviceText:  { color: COLORS.textPrimary, fontSize: 13, lineHeight: 20 },

  reAnalyseBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8 },
  reAnalyseBtnText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '700' },
});
