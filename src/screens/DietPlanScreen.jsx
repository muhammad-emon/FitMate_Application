import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, StyleSheet, StatusBar, ActivityIndicator, Alert, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { auth } from '../config/firebase';
import { generateDietPlan, getNutritionForFood } from '../services/api';
import { saveDietPlan, getDietPlan, getUserProfile } from '../services/firestoreService';
import { checkAndIncrementUsage, getUsageStatus } from '../services/subscriptionService';
import { COLORS, RADIUS, SAFE_TOP } from '../theme/colors';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MEALS = ['breakfast', 'lunch', 'snacks', 'dinner'];
const MEAL_ICONS = {
  breakfast: 'sunny-outline',
  lunch:     'partly-sunny-outline',
  snacks:    'nutrition-outline',
  dinner:    'moon-outline',
};
const MEAL_COLORS = {
  breakfast: COLORS.warning,
  lunch:     COLORS.secondary,
  snacks:    COLORS.accent,
  dinner:    COLORS.purple,
};
const DIET_TYPES = ['Balanced', 'Keto', 'Vegan', 'Vegetarian', 'High-Protein'];

export default function DietPlanScreen({ navigation }) {
  const [plan, setPlan] = useState(null);
  const [activeDay, setActiveDay] = useState(0);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [dietType, setDietType] = useState('Balanced');
  const [allergies, setAllergies] = useState('');
  const [conditions, setConditions] = useState('');
  const [subscription, setSubscription] = useState({ tier: 'free', diet: { used: 0, limit: 0 } });
  const [editingMeal, setEditingMeal] = useState(null);
  const [editItems, setEditItems] = useState([]);
  const [newItemName, setNewItemName] = useState('');
  const [newItemQty, setNewItemQty] = useState('');
  const [lookingUpNutrition, setLookingUpNutrition] = useState(false);
  const [savingEdits, setSavingEdits] = useState(false);
  const [targetCal, setTargetCal] = useState(null);
  const [userGoal, setUserGoal] = useState('maintain');
  // sprint 2 ui: collapsible macros per food item
  const [expandedMacros, setExpandedMacros] = useState(new Set());

  const uid = auth.currentUser?.uid;

  function toggleMacros(key) {
    setExpandedMacros(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  const loadPlan = useCallback(async () => {
    if (!uid) return;
    setLoading(true);

    // Load subscription FIRST in its own try-catch
    // so a plan error never resets tier back to 'free'
    try {
      const usageStatus = await getUsageStatus(uid);
      setSubscription(usageStatus || { tier: 'free', diet: { used: 0, limit: 0 } });
    } catch (e) {
      console.error('Error loading subscription:', e);
    }

    // Load saved plan separately
    try {
      const saved = await getDietPlan(uid);
      const profile = await getUserProfile(uid);
      if (profile?.goal) setUserGoal(String(profile.goal).toLowerCase());
      // Normalize: getDietPlan may return { plan: {...} } or the raw day map
      const dayMap = saved?.plan || saved;
      if (dayMap && typeof dayMap === 'object' &&
          Object.keys(dayMap).some(k => DAYS.includes(k.toLowerCase()))) {
        const normalized = {};
        Object.keys(dayMap).forEach(k => {
          if (DAYS.includes(k.toLowerCase())) normalized[k.toLowerCase()] = dayMap[k];
        });
        setPlan(normalized);
        setShowForm(false);
      } else {
        setShowForm(true);
      }
    } catch (e) {
      console.error('Error loading diet plan:', e);
      setShowForm(true);
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  const handleGenerate = async () => {
    if (!uid) return;
    try {
      setGenerating(true);
      const usageResult = await checkAndIncrementUsage(uid, 'diet');

      if (!usageResult.allowed) {
        if (usageResult.reason === 'locked') {
           Alert.alert('Upgrade Required', 'AI Diet Planning is a Pro feature.');
        } else if (usageResult.reason === 'limit') {
           Alert.alert('Limit Reached', 'Monthly limit reached for diet plan generation.');
        }
        setGenerating(false);
        return;
      }

      const profile = await getUserProfile(uid);

      // Guard: profile must be complete before generating
      if (!profile?.height || !profile?.weight || !profile?.age) {
        Alert.alert(
          'Profile Incomplete',
          'Please complete your profile (height, weight, age) before generating a diet plan.',
          [
            { text: 'Go to Profile', onPress: () => navigation.navigate('Profile') },
            { text: 'Cancel', style: 'cancel' },
          ]
        );
        setGenerating(false);
        return;
      }

      const metrics = {
        bmi: profile?.bmi, bmr: profile?.bmr,
        tdee: profile?.tdee, bfp: profile?.bfp,
      };
      const prefs = {
        dietType,
        allergies: allergies.trim() || 'none',
        medicalConditions: conditions.trim() || 'none',
      };
      const result = await generateDietPlan(uid, profile, metrics, prefs);
      const dayMap = result?.plan || result;
      if (result?.targetCal) setTargetCal(result.targetCal);
      await saveDietPlan(uid, { plan: dayMap });
      setPlan(dayMap);
      setShowForm(false);

      const updatedUsage = await getUsageStatus(uid);
      if (updatedUsage) setSubscription(updatedUsage);

    } catch (error) {
      console.error('Error generating plan:', error);
      Alert.alert('Error', 'Failed to generate diet plan. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  const getEmptyPlan = () => {
    const p = {};
    DAYS.forEach(day => {
      p[day] = { totals: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 } };
      MEALS.forEach(meal => { p[day][meal] = []; });
    });
    return p;
  };

  const handlePlanManually = () => {
    setPlan(getEmptyPlan());
    setShowForm(false);
  };

  const startEditMeal = (mealKey) => {
    setEditingMeal(mealKey);
    const dayKey = DAYS[activeDay];
    const items = plan[dayKey]?.[mealKey] || [];
    setEditItems(JSON.parse(JSON.stringify(items))); // deep copy
  };

  const handleDeleteItem = (index) => {
    setEditItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleLookupAndAdd = async () => {
    if (!newItemName.trim() || !newItemQty.trim()) {
      Alert.alert('Input Required', 'Please enter both food name and quantity.');
      return;
    }
    try {
      setLookingUpNutrition(true);
      const nutritionData = await getNutritionForFood(newItemName.trim(), newItemQty.trim());
      if (!nutritionData) {
        Alert.alert('Error', 'Could not fetch nutrition data for this item.');
        return;
      }
      setEditItems(prev => [...prev, {
        name: newItemName.trim(),
        quantity: newItemQty.trim(),
        calories: nutritionData.calories,
        protein: nutritionData.protein,
        carbs: nutritionData.carbs,
        fat: nutritionData.fat,
        fiber: nutritionData.fiber || 0,
      }]);
      setNewItemName('');
      setNewItemQty('');
    } catch (error) {
      console.error('Nutrition lookup error:', error);
      Alert.alert('Lookup Failed', 'Error fetching nutrition details.');
    } finally {
      setLookingUpNutrition(false);
    }
  };

  const recalcTotals = (dayPlan) => {
    const totals = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    MEALS.forEach(meal => {
      const items = dayPlan[meal] || [];
      items.forEach(item => {
        totals.calories += item.calories || 0;
        totals.protein += item.protein || 0;
        totals.carbs += item.carbs || 0;
        totals.fat += item.fat || 0;
        totals.fiber += item.fiber || 0;
      });
    });
    return totals;
  };

  // Strip undefined values — Firestore rejects them
  const sanitizeItem = (item) => ({
    name:     item.name     ?? '',
    quantity: item.quantity ?? '',
    calories: item.calories ?? 0,
    protein:  item.protein  ?? 0,
    carbs:    item.carbs    ?? 0,
    fat:      item.fat      ?? 0,
    fiber:    item.fiber    ?? 0,
  });

  const handleSaveEdits = async () => {
    setSavingEdits(true);
    try {
      // Recalculate nutrition for every item via API
      const recalculated = await Promise.all(
        editItems.map(async (item) => {
          if (!item.name?.trim()) return item;
          try {
            const nutrition = await getNutritionForFood(
              item.name.trim(),
              item.quantity?.trim() || '1 serving'
            );
            return sanitizeItem({ ...item, ...nutrition, quantity: item.quantity });
          } catch {
            return sanitizeItem(item); // keep old values if lookup fails
          }
        })
      );

      const dayKey = DAYS[activeDay];
      const updatedPlan = JSON.parse(JSON.stringify(plan || {}));
      if (!updatedPlan[dayKey]) updatedPlan[dayKey] = {};
      updatedPlan[dayKey][editingMeal] = recalculated;
      updatedPlan[dayKey].totals = recalcTotals(updatedPlan[dayKey]);

      setPlan(updatedPlan);
      setEditingMeal(null);
      await saveDietPlan(uid, { plan: updatedPlan });
    } catch (error) {
      console.error('Failed to save edited plan:', error);
      Alert.alert('Save Error', 'Failed to save changes.');
    } finally {
      setSavingEdits(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
        <ActivityIndicator size="large" color={COLORS.accent} />
      </View>
    );
  }

  // Locked State — always show for free tier, even if a plan exists
  if (subscription.tier === 'free') {
    return (
      <View style={styles.lockedContainer}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
        <StatusBar barStyle="light-content" backgroundColor={COLORS.bgPrimary} />
        <View style={styles.lockIconBox}>
          <Ionicons name="lock-closed" size={38} color={COLORS.accent} />
        </View>
        <Text style={styles.lockedTitle}>AI Diet Planning</Text>
        <Text style={styles.lockedSubtitle}>Upgrade to Pro to unlock AI-generated weekly Bangladeshi diet plans</Text>
        <View style={styles.featureList}>
          {[
            'Personalized AI macros and meals',
            'Adjusts to your fitness goals',
            'Full 7-day plan with manual editor',
          ].map((feat) => (
            <View key={feat} style={styles.featureRow}>
              <Ionicons name="checkmark-circle" size={18} color={COLORS.accent} />
              <Text style={styles.featureItem}>{feat}</Text>
            </View>
          ))}
        </View>
        <TouchableOpacity style={styles.upgradeButton} onPress={() => navigation.navigate('Subscription')} activeOpacity={0.85}>
          <View style={[styles.upgradeGradient, { backgroundColor: COLORS.accentDark }]}>
            <Text style={styles.upgradeButtonText}>Upgrade to Pro</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.manualButton} onPress={handlePlanManually} activeOpacity={0.8}>
          <Text style={styles.manualButtonText}>Plan Manually</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Form State
  if (showForm) {
    return (
      <View style={styles.container}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
        <StatusBar barStyle="light-content" backgroundColor={COLORS.bgPrimary} />
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.formHeader}>
            <Text style={styles.formTitle}>Generate Diet Plan</Text>
            <View style={styles.usageBadge}>
              <Text style={styles.usageText}>{subscription.diet?.used} / {subscription.diet?.limit} left</Text>
            </View>
          </View>

          {targetCal ? (
            <View style={styles.targetCalBanner}>
              <View style={styles.targetCalIconBox}>
                <Ionicons name="flame-outline" size={20} color={COLORS.accent} />
              </View>
              <View>
                <Text style={styles.targetCalText}>Targeting {targetCal} kcal/day</Text>
                <Text style={styles.targetCalSub}>Based on your profile · {userGoal.toUpperCase()}</Text>
              </View>
            </View>
          ) : null}

          <View style={styles.formCard}>
            <Text style={styles.label}>Diet Type</Text>
            <View style={styles.chipContainer}>
              {DIET_TYPES.map(type => (
                <TouchableOpacity
                  key={type}
                  style={[styles.chip, dietType === type && styles.chipActive]}
                  onPress={() => setDietType(type)}
                >
                  <Text style={[styles.chipText, dietType === type && styles.chipTextActive]}>{type}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Allergies (Optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Peanuts, Shellfish"
              placeholderTextColor={COLORS.textDim}
              value={allergies}
              onChangeText={setAllergies}
            />

            <Text style={styles.label}>Medical Conditions (Optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Diabetes, Hypertension"
              placeholderTextColor={COLORS.textDim}
              value={conditions}
              onChangeText={setConditions}
            />
          </View>

          <TouchableOpacity style={styles.generateBtn} onPress={handleGenerate} disabled={generating} activeOpacity={0.85}>
            <View style={[styles.generateBtnGradient, { backgroundColor: COLORS.accentDark }]}>
              {generating ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="sparkles-outline" size={18} color="#fff" />
                  <Text style={styles.generateBtnText}>Generate My Plan</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.editManuallyBtn} onPress={handlePlanManually} disabled={generating} activeOpacity={0.8}>
            <Text style={styles.editManuallyBtnText}>Edit Manually</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // Plan View
  const currentDayKey = DAYS[activeDay];
  const currentDayPlan = plan?.[currentDayKey] || getEmptyPlan()[currentDayKey];
  const dayTotals = currentDayPlan.totals || { calories: 0, protein: 0, carbs: 0, fat: 0 };

  return (
    <View style={styles.container}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bgPrimary} />

      {/* Header */}
      <View style={styles.planHeader}>
        <Text style={styles.planHeaderTitle}>Diet Plan</Text>
        {subscription.tier !== 'free' && (
          <TouchableOpacity style={styles.regenBtn} onPress={() => setShowForm(true)} activeOpacity={0.85}>
            <View style={[styles.regenBtnGradient, { backgroundColor: COLORS.accentDark }]}>
              <Ionicons name="sparkles-outline" size={14} color="#fff" />
              <Text style={styles.regenBtnText}>Regenerate</Text>
            </View>
          </TouchableOpacity>
        )}
      </View>

      {/* Day selector */}
      <View style={styles.daysScrollerWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.daysScroller}>
          {DAY_SHORT.map((day, idx) => (
            <TouchableOpacity
              key={day}
              style={[styles.dayChip, activeDay === idx && styles.dayChipActive]}
              onPress={() => setActiveDay(idx)}
            >
              <Text style={[styles.dayChipText, activeDay === idx && styles.dayChipTextActive]}>{day}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView style={styles.planScroll} contentContainerStyle={styles.planContent}>
        {MEALS.map(meal => {
          const items = currentDayPlan[meal] || [];
          const mealColor = MEAL_COLORS[meal] || COLORS.accent;
          return (
            <View key={meal} style={styles.mealCard}>
              <View style={styles.mealHeader}>
                <View style={styles.mealTitleRow}>
                  <View style={[styles.mealIconBox, { backgroundColor: mealColor + '20' }]}>
                    <Ionicons name={MEAL_ICONS[meal]} size={16} color={mealColor} />
                  </View>
                  <Text style={styles.mealTitle}>{meal.charAt(0).toUpperCase() + meal.slice(1)}</Text>
                </View>
                <TouchableOpacity style={styles.editPill} onPress={() => startEditMeal(meal)}>
                  <Ionicons name="create-outline" size={14} color={COLORS.accent} />
                  <Text style={styles.editIcon}>Edit</Text>
                </TouchableOpacity>
              </View>

              {items.length === 0 ? (
                <Text style={styles.emptyMealText}>No items added yet.</Text>
              ) : (
                items.map((item, idx) => {
                  const macroKey = `${meal}-${idx}`;
                  const isExpanded = expandedMacros.has(macroKey);
                  return (
                    <View key={idx} style={styles.mealItemCard}>
                      <View style={styles.mealItemRow}>
                        <Text style={styles.mealItemName}>{item.name}</Text>
                        <TouchableOpacity style={styles.seeMacrosBtn} onPress={() => toggleMacros(macroKey)}>
                          <Text style={styles.seeMacrosBtnText}>{isExpanded ? 'Hide' : 'See Macros'}</Text>
                        </TouchableOpacity>
                      </View>
                      {item.quantity ? (
                        <Text style={styles.mealItemQty}>{item.quantity}</Text>
                      ) : null}
                      {isExpanded && (
                        <Text style={styles.mealItemMacros}>
                          {Math.round(item.calories)} kcal  |  {Math.round(item.protein)}g protein  |  {Math.round(item.carbs)}g carbs  |  {Math.round(item.fat)}g fat
                          {item.fiber ? `  |  ${Math.round(item.fiber)}g fiber` : ''}
                        </Text>
                      )}
                    </View>
                  );
                })
              )}
            </View>
          );
        })}

        <View style={styles.dayTotalsCard}>
          <Text style={styles.dayTotalsTitle}>Daily Totals</Text>
          <View style={styles.dayTotalsGrid}>
            <View style={styles.dayTotalBox}>
              <Text style={[styles.dayTotalValue, { color: COLORS.accent }]}>{Math.round(dayTotals.calories)}</Text>
              <Text style={styles.dayTotalLabel}>Calories</Text>
            </View>
            <View style={styles.dayTotalBox}>
              <Text style={[styles.dayTotalValue, { color: COLORS.secondary }]}>{Math.round(dayTotals.protein)}g</Text>
              <Text style={styles.dayTotalLabel}>Protein</Text>
            </View>
            <View style={styles.dayTotalBox}>
              <Text style={[styles.dayTotalValue, { color: COLORS.info }]}>{Math.round(dayTotals.carbs)}g</Text>
              <Text style={styles.dayTotalLabel}>Carbs</Text>
            </View>
            <View style={styles.dayTotalBox}>
              <Text style={[styles.dayTotalValue, { color: COLORS.purple }]}>{Math.round(dayTotals.fat)}g</Text>
              <Text style={styles.dayTotalLabel}>Fat</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Edit Modal */}
      <Modal visible={editingMeal !== null} animationType="slide" transparent={true}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                {editingMeal && (
                  <Ionicons
                    name={MEAL_ICONS[editingMeal]}
                    size={20}
                    color={MEAL_COLORS[editingMeal] || COLORS.accent}
                  />
                )}
                <Text style={styles.modalTitle}>{editingMeal ? editingMeal.charAt(0).toUpperCase() + editingMeal.slice(1) : ''}</Text>
              </View>
              <TouchableOpacity onPress={handleSaveEdits} style={styles.saveBtn} disabled={savingEdits}>
                {savingEdits
                  ? <ActivityIndicator color={COLORS.onAccent} size="small" />
                  : <Text style={styles.saveBtnText}>Save</Text>
                }
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll}>
              {editItems.map((item, idx) => (
                <View key={idx} style={styles.editItemRow}>
                  <View style={styles.editItemInputs}>
                    <TextInput
                      style={styles.editItemNameInput}
                      value={item.name}
                      onChangeText={(val) => {
                        const newItems = [...editItems];
                        newItems[idx].name = val;
                        setEditItems(newItems);
                      }}
                    />
                    <TextInput
                      style={styles.editItemQtyInput}
                      value={item.quantity}
                      placeholder="e.g. 100g"
                      placeholderTextColor={COLORS.textDim}
                      onChangeText={(val) => {
                        const newItems = [...editItems];
                        newItems[idx].quantity = val;
                        setEditItems(newItems);
                      }}
                    />
                  </View>
                  <View style={styles.editItemStats}>
                    <Text style={styles.editItemStatText}>{Math.round(item.calories)} kcal | {Math.round(item.protein)}P | {Math.round(item.carbs)}C | {Math.round(item.fat)}F</Text>
                    <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDeleteItem(idx)}>
                      <Ionicons name="trash-outline" size={18} color={COLORS.error} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              <View style={styles.addNewItemSection}>
                <Text style={styles.addNewItemTitle}>Add New Item</Text>
                <View style={styles.addNewItemRow}>
                  <TextInput
                    style={styles.newItemNameInput}
                    placeholder="Food name"
                    placeholderTextColor={COLORS.textDim}
                    value={newItemName}
                    onChangeText={setNewItemName}
                  />
                  <TextInput
                    style={styles.newItemQtyInput}
                    placeholder="e.g. 100g"
                    placeholderTextColor={COLORS.textDim}
                    value={newItemQty}
                    onChangeText={setNewItemQty}
                  />
                </View>
                <TouchableOpacity style={styles.addBtn} onPress={handleLookupAndAdd} disabled={lookingUpNutrition}>
                  {lookingUpNutrition ? (
                    <ActivityIndicator color={COLORS.accent} size="small" />
                  ) : (
                    <Text style={styles.addBtnText}>+ Add Item</Text>
                  )}
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditingMeal(null)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingContainer:   { flex: 1, backgroundColor: COLORS.bgPrimary, justifyContent: 'center', alignItems: 'center' },
  container:          { flex: 1, backgroundColor: COLORS.bgPrimary },
  planHeader:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: SAFE_TOP, paddingBottom: 14, paddingHorizontal: 20 },
  planHeaderTitle:    { color: COLORS.textPrimary, fontSize: 26, fontWeight: '900' },
  regenBtn:           { borderRadius: RADIUS.sm, overflow: 'hidden' },
  regenBtnGradient:   { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 38 },
  regenBtnText:       { color: '#fff', fontSize: 13, fontWeight: '800' },
  scrollContent:      { padding: 20, paddingTop: SAFE_TOP, paddingBottom: 48 },

  lockedContainer:    { flex: 1, backgroundColor: COLORS.bgPrimary, justifyContent: 'center', alignItems: 'center', padding: 28 },
  lockIconBox:        { width: 84, height: 84, borderRadius: 42, backgroundColor: COLORS.accentBg, borderWidth: 1, borderColor: '#10B98144', alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  lockedTitle:        { fontSize: 26, fontWeight: '900', color: COLORS.textPrimary, marginBottom: 8 },
  lockedSubtitle:     { fontSize: 15, color: COLORS.textMuted, textAlign: 'center', lineHeight: 22, marginBottom: 28 },
  featureList:        { width: '100%', gap: 12, marginBottom: 32, backgroundColor: COLORS.bgSecondary, padding: 18, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border },
  featureRow:         { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featureItem:        { fontSize: 14, color: COLORS.textSecondary, fontWeight: '600' },
  upgradeButton:      { width: '100%', borderRadius: RADIUS.md, overflow: 'hidden', marginBottom: 12 },
  upgradeGradient:    { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  upgradeButtonText:  { color: '#FFF', fontSize: 16, fontWeight: '800' },
  manualButton:       { minHeight: 52, width: '100%', alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, backgroundColor: COLORS.bgSecondary, borderWidth: 1, borderColor: COLORS.border },
  manualButtonText:   { color: COLORS.textSecondary, fontSize: 15, fontWeight: '700' },

  formHeader:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  formTitle:          { fontSize: 24, fontWeight: '900', color: COLORS.textPrimary },
  usageBadge:         { backgroundColor: COLORS.accentBg, paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.full, borderWidth: 1, borderColor: '#10B98144' },
  usageText:          { color: COLORS.accent, fontSize: 12, fontWeight: '800' },
  targetCalBanner:    { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.accentBg, borderRadius: RADIUS.lg, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: '#10B98144' },
  targetCalIconBox:   { width: 38, height: 38, borderRadius: RADIUS.sm, backgroundColor: '#10B98126', alignItems: 'center', justifyContent: 'center' },
  targetCalText:      { color: COLORS.accent, fontSize: 16, fontWeight: '800' },
  targetCalSub:       { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  formCard:           { backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg, padding: 18, borderWidth: 1, borderColor: COLORS.border, marginBottom: 18 },
  label:              { fontSize: 13, color: COLORS.textSecondary, marginBottom: 10, fontWeight: '700' },
  chipContainer:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 },
  chip:               { backgroundColor: COLORS.bgInner, paddingHorizontal: 14, paddingVertical: 9, borderRadius: RADIUS.full, borderWidth: 1, borderColor: COLORS.border },
  chipActive:         { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  chipText:           { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  chipTextActive:     { color: COLORS.onAccent, fontWeight: '800' },
  input:              { backgroundColor: COLORS.bgInner, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm, paddingHorizontal: 14, minHeight: 48, color: COLORS.textPrimary, marginBottom: 16, fontSize: 15 },
  generateBtn:        { borderRadius: RADIUS.md, overflow: 'hidden', marginBottom: 12 },
  generateBtnGradient:{ minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  generateBtnText:    { color: '#FFF', fontSize: 16, fontWeight: '800' },
  editManuallyBtn:    { minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, backgroundColor: COLORS.bgSecondary, borderWidth: 1, borderColor: COLORS.border },
  editManuallyBtnText:{ color: COLORS.textSecondary, fontSize: 15, fontWeight: '700' },

  daysScrollerWrapper:{ borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: COLORS.bgSecondary },
  daysScroller:       { paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  dayChip:            { backgroundColor: COLORS.bgInner, paddingHorizontal: 16, paddingVertical: 8, borderRadius: RADIUS.full, borderWidth: 1, borderColor: COLORS.border },
  dayChipActive:      { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  dayChipText:        { color: COLORS.textMuted, fontWeight: '700', fontSize: 13 },
  dayChipTextActive:  { color: COLORS.onAccent, fontWeight: '800' },

  planScroll:         { flex: 1 },
  planContent:        { padding: 16, paddingBottom: 40, gap: 12 },
  mealCard:           { backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg, padding: 16, borderWidth: 1, borderColor: COLORS.border, gap: 10 },
  mealHeader:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mealTitleRow:       { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mealIconBox:        { width: 32, height: 32, borderRadius: RADIUS.sm, alignItems: 'center', justifyContent: 'center' },
  mealTitle:          { color: COLORS.textPrimary, fontSize: 16, fontWeight: '800' },
  editPill:           { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.sm, backgroundColor: COLORS.accentBg },
  editIcon:           { color: COLORS.accent, fontSize: 12, fontWeight: '700' },
  emptyMealText:      { color: COLORS.textMuted, fontStyle: 'italic', textAlign: 'center', paddingVertical: 10, fontSize: 13 },
  mealItemCard:       { backgroundColor: COLORS.bgInner, borderRadius: RADIUS.md, padding: 12, borderWidth: 1, borderColor: COLORS.borderSubtle },
  mealItemRow:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mealItemName:       { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700', flex: 1, marginRight: 8 },
  mealItemQty:        { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
  mealItemMacros:     { color: COLORS.textSecondary, fontSize: 12, marginTop: 8, lineHeight: 18 },
  seeMacrosBtn:       { backgroundColor: COLORS.bgSecondary, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: COLORS.border },
  seeMacrosBtnText:   { color: COLORS.accent, fontSize: 11, fontWeight: '700' },

  dayTotalsCard:      { backgroundColor: COLORS.bgSecondary, borderRadius: RADIUS.lg, padding: 18, borderWidth: 1, borderColor: COLORS.border },
  dayTotalsTitle:     { color: COLORS.textPrimary, fontSize: 15, fontWeight: '800', marginBottom: 14, textAlign: 'center' },
  dayTotalsGrid:      { flexDirection: 'row', justifyContent: 'space-between' },
  dayTotalBox:        { alignItems: 'center', flex: 1 },
  dayTotalValue:      { fontSize: 20, fontWeight: '900' },
  dayTotalLabel:      { color: COLORS.textMuted, fontSize: 11, marginTop: 4, fontWeight: '600' },

  modalBackdrop:      { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'flex-end' },
  modalContainer:     { maxHeight: '85%', backgroundColor: COLORS.bgSecondary, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, borderColor: COLORS.border },
  modalHeader:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  modalTitleRow:      { flexDirection: 'row', alignItems: 'center', gap: 10 },
  modalTitle:         { color: COLORS.textPrimary, fontSize: 18, fontWeight: '800' },
  saveBtn:            { backgroundColor: COLORS.accent, paddingHorizontal: 16, paddingVertical: 8, borderRadius: RADIUS.sm },
  saveBtnText:        { color: COLORS.onAccent, fontWeight: '800', fontSize: 14 },
  modalScroll:        { padding: 20 },
  editItemRow:        { backgroundColor: COLORS.bgInner, borderRadius: RADIUS.md, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: COLORS.border, gap: 8 },
  editItemInputs:     { flexDirection: 'row', gap: 8 },
  editItemNameInput:  { flex: 2, backgroundColor: COLORS.bgSecondary, color: COLORS.textPrimary, borderRadius: 8, padding: 10, borderWidth: 1, borderColor: COLORS.border },
  editItemQtyInput:   { flex: 1, backgroundColor: COLORS.bgSecondary, color: COLORS.textPrimary, borderRadius: 8, padding: 10, borderWidth: 1, borderColor: COLORS.border },
  editItemStats:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  editItemStatText:   { color: COLORS.textMuted, fontSize: 12 },
  deleteBtn:          { padding: 6 },
  addNewItemSection:  { backgroundColor: COLORS.bgInner, borderRadius: RADIUS.md, padding: 14, borderWidth: 1, borderColor: COLORS.border, marginBottom: 12, gap: 10 },
  addNewItemTitle:    { color: COLORS.textSecondary, fontSize: 13, fontWeight: '700' },
  addNewItemRow:      { flexDirection: 'row', gap: 8 },
  newItemNameInput:   { flex: 2, backgroundColor: COLORS.bgSecondary, color: COLORS.textPrimary, borderRadius: 8, padding: 10, borderWidth: 1, borderColor: COLORS.border },
  newItemQtyInput:    { flex: 1, backgroundColor: COLORS.bgSecondary, color: COLORS.textPrimary, borderRadius: 8, padding: 10, borderWidth: 1, borderColor: COLORS.border },
  addBtn:             { backgroundColor: COLORS.accentBg, borderRadius: 8, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: COLORS.accent },
  addBtnText:         { color: COLORS.accent, fontWeight: '800' },
  cancelBtn:          { paddingVertical: 16, alignItems: 'center', marginBottom: 12 },
  cancelBtnText:      { color: COLORS.textMuted, fontSize: 14, fontWeight: '700' },
});
