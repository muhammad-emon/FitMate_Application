import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, ICON_SIZE } from '../theme/colors';

// Vector-only icons (filled when active, outline when inactive) — no structural emojis
const TABS_BASE = [
  { name: 'Home',     icon: 'home-outline',               activeIcon: 'home',               label: 'Home'     },
  { name: 'Profile',  icon: 'person-outline',             activeIcon: 'person',             label: 'Profile'  },
  { name: 'Health',   icon: 'stats-chart-outline',        activeIcon: 'stats-chart',        label: 'Health'   },
  { name: 'Diet',     icon: 'restaurant-outline',         activeIcon: 'restaurant',         label: 'Diet'     },
  { name: 'Workout',  icon: 'barbell-outline',            activeIcon: 'barbell',            label: 'Workout'  },
  { name: 'AI Coach', icon: 'sparkles-outline',           activeIcon: 'sparkles',           label: 'AI'       },
  { name: 'Feedback', icon: 'chatbubble-ellipses-outline', activeIcon: 'chatbubble-ellipses', label: 'Feedback' },
];

const TAB_ADMIN = {
  name: 'Admin',
  icon: 'shield-checkmark-outline',
  activeIcon: 'shield-checkmark',
  label: 'Admin',
};

export default function CustomTabBar({ activeTab, onTabPress, isAdmin = false }) {
  const TABS = isAdmin ? [...TABS_BASE, TAB_ADMIN] : TABS_BASE;
  const insets = useSafeAreaInsets();

  // Keep the bar clear of Android navigation bar / iOS home indicator
  const bottomPad = insets.bottom > 0 ? insets.bottom : (Platform.OS === 'ios' ? 20 : 10);

  return (
    <View style={[styles.container, { paddingBottom: bottomPad }]}>
      {TABS.map((tab) => {
        const isActive = activeTab === tab.name;
        return (
          <TouchableOpacity
            key={tab.name}
            style={styles.tab}
            onPress={() => onTabPress(tab.name)}
            activeOpacity={0.75}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: isActive }}
          >
            {isActive && <View style={styles.indicator} />}
            <View style={[styles.iconWrap, isActive && styles.iconWrapActive]}>
              <Ionicons
                name={isActive ? tab.activeIcon : tab.icon}
                size={ICON_SIZE.md}
                color={isActive ? COLORS.accent : COLORS.textMuted}
              />
            </View>
            <Text style={[styles.label, isActive && styles.labelActive]} numberOfLines={1}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: COLORS.bgSecondary,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    paddingHorizontal: 4,
  },
  tab: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 2,
    position: 'relative',
  },
  iconWrap: {
    width: 34,
    height: 28,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: COLORS.accentBg,
  },
  label: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  labelActive: {
    color: COLORS.accent,
    fontWeight: '700',
  },
  indicator: {
    position: 'absolute',
    top: -8,
    width: 24,
    height: 3,
    borderRadius: 2,
    backgroundColor: COLORS.accent,
  },
});
