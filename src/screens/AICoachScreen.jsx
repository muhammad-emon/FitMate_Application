import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, StatusBar, ActivityIndicator, KeyboardAvoidingView,
  Platform, FlatList, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { auth } from '../config/firebase';
import { askAICoach } from '../services/api';
import { saveChatMessage, getChatHistory, getUserProfile, clearChatHistory } from '../services/firestoreService';
import { checkAndIncrementUsage, getUsageStatus } from '../services/subscriptionService';
import { COLORS, RADIUS, SAFE_TOP } from '../theme/colors';

function ChatBubble({ role, message, timestamp }) {
  const isUser = role === 'user';
  return (
    <View style={[styles.bubbleRow, isUser && styles.bubbleRowUser]}>
      {!isUser && (
        <View style={styles.avatar}>
          <Ionicons name="sparkles" size={14} color={COLORS.accent} />
        </View>
      )}
      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleZenith]}>
        {isUser ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.accentDark }]} />
        ) : null}
        <Text style={[styles.bubbleText, isUser && styles.bubbleTextUser]}>{message}</Text>
        {timestamp && (
          <Text style={[styles.bubbleTime, isUser && styles.bubbleTimeUser]}>
            {typeof timestamp === 'string'
              ? new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : ''}
          </Text>
        )}
      </View>
    </View>
  );
}

export default function AICoachScreen({ navigation }) {
  const uid = auth.currentUser?.uid;
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [subscription, setSubscription] = useState({ tier: 'free', chat: { used: 0, limit: 0 } });
  const flatListRef = useRef(null);
  const [userProfile, setUserProfile] = useState(null);

  useEffect(() => {
    loadHistory();
    getUserProfile(auth.currentUser?.uid).then(setUserProfile).catch(() => {});
    loadSubscription();
  }, []);

  async function loadSubscription() {
    try {
      const status = await getUsageStatus(uid);
      setSubscription(status);
    } catch {}
  }

  async function loadHistory() {
    try {
      const history = await getChatHistory(uid);
      if (history.length === 0) {
        setMessages([{
          id: 'welcome',
          role: 'assistant',
          message: "Hi! I'm Zenith, your AI fitness coach.\n\nAsk me anything about:\n• Diet & nutrition\n• Exercise & workouts\n• Your health metrics\n• Weight loss tips",
          timestamp: new Date().toISOString(),
        }]);
      } else {
        setMessages(history);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function handleClearChat() {
    Alert.alert(
      'Clear Chat',
      'This will permanently delete all your chat history. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear', style: 'destructive',
          onPress: async () => {
            try {
              await clearChatHistory(uid);
              setMessages([]);
            } catch (e) {
              Alert.alert('Error', 'Could not clear chat. Try again.');
            }
          },
        },
      ]
    );
  }

  async function handleSend() {
    const text = input.trim();
    if (!text || sending) return;

    const check = await checkAndIncrementUsage(uid, 'chat');
    if (!check.allowed) {
      if (check.reason === 'locked') return;
      if (check.reason === 'limit') {
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          role: 'assistant',
          message: `You've used all ${check.limit} messages for this month. Your limit resets next month. Upgrade to Ultra for 500 messages/month.`,
          timestamp: new Date().toISOString(),
        }]);
        return;
      }
    }

    getUsageStatus(uid).then(setSubscription).catch(() => {});

    const userMsg = {
      id: Date.now().toString(),
      role: 'user',
      message: text,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      await saveChatMessage(uid, 'user', text);
      const res = await askAICoach(text, userProfile);
      const reply = res.reply || res.message || 'Sorry, I could not process that.';

      const zenithMsg = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        message: reply,
        timestamp: new Date().toISOString(),
      };

      await saveChatMessage(uid, 'assistant', reply);
      setMessages((prev) => [...prev, zenithMsg]);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (err) {
      const errMsg = {
        id: (Date.now() + 2).toString(),
        role: 'assistant',
        message: 'Could not connect to Zenith. Please check your connection and try again.',
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setSending(false);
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

  if (subscription.tier === 'free') {
    return (
      <View style={{ flex: 1 }}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
        <StatusBar barStyle="light-content" backgroundColor={COLORS.bgPrimary} />
        <View style={styles.lockedContainer}>
          <View style={styles.lockIconBox}>
            <Ionicons name="lock-closed" size={38} color={COLORS.accent} />
          </View>
          <Text style={styles.lockedTitle}>AI Coach Zenith</Text>
          <Text style={styles.lockedSubtitle}>
            Upgrade to Pro or Ultra to unlock personalized conversations with your AI fitness coach.
          </Text>
          <View style={styles.lockedFeatures}>
            {['Personalized fitness advice', 'Nutrition & diet guidance', 'Workout recommendations', 'Goal tracking support'].map(f => (
              <View key={f} style={styles.featureRow}>
                <Ionicons name="checkmark-circle" size={18} color={COLORS.accent} />
                <Text style={styles.featureText}>{f}</Text>
              </View>
            ))}
          </View>
          <TouchableOpacity
            style={styles.upgradeBtn}
            onPress={() => navigation?.navigate('Subscription')}
            activeOpacity={0.85}
          >
            <View style={[styles.upgradeBtnInner, { backgroundColor: COLORS.accentDark }]}>
              <Text style={styles.upgradeBtnText}>Upgrade to Pro</Text>
            </View>
          </TouchableOpacity>
          <Text style={styles.lockedNote}>50 messages/month on Pro · 500/month on Ultra</Text>
        </View>
      </View>
    );
  }

  const usageLabel = subscription.chat?.limit > 0
    ? `${subscription.chat.used} / ${subscription.chat.limit}`
    : null;
  const usageWarning = subscription.chat?.limit > 0 &&
    subscription.chat.used >= subscription.chat.limit;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgPrimary }]} />
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bgPrimary} />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.headerAvatar}>
            <Ionicons name="sparkles" size={18} color={COLORS.accent} />
          </View>
          <View>
            <Text style={styles.headerName}>Zenith</Text>
            <View style={styles.statusRow}>
              <View style={styles.onlineDot} />
              <Text style={styles.headerStatus}>AI Coach · Online</Text>
            </View>
          </View>
        </View>
        <View style={styles.headerRight}>
          {usageLabel && (
            <View style={[styles.usageBadge, usageWarning && styles.usageBadgeWarn]}>
              <Text style={[styles.usageBadgeText, usageWarning && styles.usageBadgeTextWarn]}>
                {usageLabel}
              </Text>
            </View>
          )}
          <TouchableOpacity
            onPress={handleClearChat}
            style={styles.clearBtn}
            accessibilityRole="button"
            accessibilityLabel="Clear chat history"
          >
            <Ionicons name="trash-outline" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messagesList}
        renderItem={({ item }) => (
          <ChatBubble role={item.role} message={item.message} timestamp={item.timestamp} />
        )}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
      />

      {sending && (
        <View style={styles.typingRow}>
          <View style={styles.avatar}>
            <Ionicons name="sparkles" size={14} color={COLORS.accent} />
          </View>
          <View style={styles.typingBubble}>
            <ActivityIndicator size="small" color={COLORS.accent} />
            <Text style={styles.typingText}>Zenith is thinking...</Text>
          </View>
        </View>
      )}

      {usageWarning && (
        <View style={styles.limitBanner}>
          <Text style={styles.limitBannerText}>Monthly limit reached · Resets next month</Text>
          <TouchableOpacity onPress={() => navigation?.navigate('Subscription')}>
            <Text style={styles.limitBannerUpgrade}>Upgrade</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Input Bar */}
      <View style={styles.inputBar}>
        <TextInput
          style={[styles.input, usageWarning && styles.inputDisabled]}
          placeholder={usageWarning ? 'Monthly limit reached' : 'Ask Zenith anything...'}
          placeholderTextColor={COLORS.textDim}
          value={input}
          onChangeText={setInput}
          multiline
          maxLength={500}
          onSubmitEditing={handleSend}
          editable={!usageWarning}
        />
        <TouchableOpacity
          style={[styles.sendBtn, (!input.trim() || sending || usageWarning) && styles.sendBtnDisabled]}
          onPress={handleSend}
          disabled={!input.trim() || sending || usageWarning}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Send message"
        >
          <View style={[styles.sendBtnGradient, { backgroundColor: input.trim() && !usageWarning ? COLORS.accentDark : COLORS.bgElevated }]}>
            <Ionicons name="send" size={18} color={input.trim() && !usageWarning ? '#fff' : COLORS.textDim} />
          </View>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  lockedContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 28 },
  lockIconBox: {
    width: 84, height: 84, borderRadius: 42, backgroundColor: COLORS.accentBg,
    borderWidth: 1, borderColor: '#10B98144', justifyContent: 'center', alignItems: 'center', marginBottom: 20,
  },
  lockedTitle: { color: COLORS.textPrimary, fontSize: 26, fontWeight: '900', marginBottom: 8, textAlign: 'center' },
  lockedSubtitle: { color: COLORS.textMuted, fontSize: 15, textAlign: 'center', lineHeight: 22, marginBottom: 24 },
  lockedFeatures: {
    width: '100%', marginBottom: 28, gap: 12, backgroundColor: COLORS.bgSecondary,
    padding: 18, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border,
  },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featureText: { color: COLORS.textSecondary, fontSize: 14, fontWeight: '600' },
  upgradeBtn: { width: '100%', borderRadius: RADIUS.md, overflow: 'hidden', marginBottom: 14 },
  upgradeBtnInner: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  upgradeBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  lockedNote: { color: COLORS.textDim, fontSize: 12, textAlign: 'center' },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: SAFE_TOP, paddingBottom: 14,
    backgroundColor: COLORS.bgSecondary,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerAvatar: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: COLORS.accentBg, borderWidth: 1, borderColor: '#10B98144',
    justifyContent: 'center', alignItems: 'center',
  },
  headerName: { color: COLORS.textPrimary, fontSize: 17, fontWeight: '800' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  onlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.success },
  headerStatus: { color: COLORS.textMuted, fontSize: 12 },
  usageBadge: {
    backgroundColor: COLORS.accentBg, borderRadius: RADIUS.full, paddingHorizontal: 10, paddingVertical: 5,
    borderWidth: 1, borderColor: '#10B98144',
  },
  usageBadgeWarn: { borderColor: COLORS.secondary, backgroundColor: COLORS.secondaryBg },
  usageBadgeText: { color: COLORS.accent, fontSize: 11, fontWeight: '800' },
  usageBadgeTextWarn: { color: COLORS.secondary },
  clearBtn: {
    width: 40, height: 40, borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bgInner, borderWidth: 1, borderColor: COLORS.border,
    justifyContent: 'center', alignItems: 'center',
  },

  messagesList: { padding: 16, gap: 12, paddingBottom: 20 },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  bubbleRowUser: { justifyContent: 'flex-end' },
  avatar: {
    width: 30, height: 30, borderRadius: 15, backgroundColor: COLORS.accentBg,
    borderWidth: 1, borderColor: '#10B98144', justifyContent: 'center', alignItems: 'center',
  },
  bubble: { maxWidth: '78%', borderRadius: 18, padding: 14, overflow: 'hidden' },
  bubbleZenith: { backgroundColor: COLORS.bgSecondary, borderWidth: 1, borderColor: COLORS.border, borderBottomLeftRadius: 4 },
  bubbleUser: { borderBottomRightRadius: 4 },
  bubbleText: { color: COLORS.textPrimary, fontSize: 14, lineHeight: 21 },
  bubbleTextUser: { color: '#fff', fontWeight: '500' },
  bubbleTime: { color: COLORS.textDim, fontSize: 10, marginTop: 6 },
  bubbleTimeUser: { color: 'rgba(255,255,255,0.75)', textAlign: 'right' },

  typingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  typingBubble: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: COLORS.bgSecondary, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderColor: COLORS.border,
  },
  typingText: { color: COLORS.textMuted, fontSize: 13 },

  limitBanner: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: COLORS.secondaryBg, borderTopWidth: 1, borderColor: '#F9731644',
    paddingHorizontal: 16, paddingVertical: 10,
  },
  limitBannerText: { color: COLORS.secondaryLight, fontSize: 12, fontWeight: '600' },
  limitBannerUpgrade: { color: COLORS.accent, fontSize: 12, fontWeight: '800' },

  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 10,
    paddingHorizontal: 14, paddingVertical: 10,
    backgroundColor: COLORS.bgSecondary,
    borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  input: {
    flex: 1, backgroundColor: COLORS.bgInner, color: COLORS.textPrimary,
    borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12,
    fontSize: 14, maxHeight: 110, borderWidth: 1, borderColor: COLORS.border,
  },
  inputDisabled: { opacity: 0.5 },
  sendBtn: { borderRadius: 24, overflow: 'hidden' },
  sendBtnDisabled: { opacity: 0.6 },
  sendBtnGradient: { width: 48, height: 48, justifyContent: 'center', alignItems: 'center' },
});
