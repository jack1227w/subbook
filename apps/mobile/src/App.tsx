import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState as NativeAppState,
  Keyboard,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ScrollViewInstance
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  CATEGORIES,
  CYCLES,
  addMonthsISO,
  categoryBreakdown,
  categoryById,
  cycleLabel,
  filterSubs,
  formatAmount,
  formatCNY,
  formatCompactCNY,
  formatDateCN,
  monthlyCNY,
  newSubscription,
  parseISO,
  projectMonths,
  renewalState,
  sortSubs,
  todayISO,
  totals,
  validateSubscription,
  type AppState,
  type Subscription
} from '@subbook/core';
import ImportSheet from './ImportSheet';
import SyncSheet, { SyncConflictSheet } from './SyncSheet';
import { clearLocalState, getSetting, loadState, saveState, setSetting } from './db';
import { useMobileSync } from './useMobileSync';
import {
  cancelRenewalReminders,
  getNotificationPermission,
  requestNotificationPermission,
  scheduleRenewalReminders,
  sendTestNotification,
  type NotificationPermissionState
} from './notifications';
import { colors, radius } from './theme';

type Tab = 'subscriptions' | 'stats' | 'settings';

interface FormValues {
  name: string;
  price: string;
  currency: string;
  cycle: string;
  customDays: string;
  nextDate: string;
  category: string;
  notes: string;
  paused: boolean;
}

function defaultForm(): FormValues {
  return {
    name: '',
    price: '',
    currency: 'CNY',
    cycle: 'monthly',
    customDays: '',
    nextDate: addMonthsISO(todayISO(), 1) ?? todayISO(),
    category: 'other',
    notes: '',
    paused: false
  };
}

function formFrom(subscription: Subscription): FormValues {
  return {
    name: subscription.name,
    price: String(subscription.price),
    currency: subscription.currency,
    cycle: subscription.cycle,
    customDays: subscription.customDays ? String(subscription.customDays) : '',
    nextDate: subscription.nextDate,
    category: subscription.category,
    notes: subscription.notes,
    paused: subscription.status === 'paused'
  };
}

function percentWidth(value: number): `${number}%` {
  return `${Math.max(1, Math.min(100, Math.round(value)))}%`;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Main />
    </SafeAreaProvider>
  );
}

function Main() {
  const [state, setState] = useState<AppState>(loadState);
  const [tab, setTab] = useState<Tab>('subscriptions');
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [form, setForm] = useState<FormValues>(defaultForm);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    () => getSetting('notifications.enabled') === '1'
  );
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermissionState>('undetermined');
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [scheduledCount, setScheduledCount] = useState<number | null>(null);
  const sync = useMobileSync(state, setState);
  const { width } = useWindowDimensions();
  const wide = width >= 720;
  const scrollRef = useRef<ScrollViewInstance>(null);
  const sectionCardY = useRef({ basic: 0, billing: 0, category: 0 });
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const today = useMemo(() => todayISO(), []);
  const summary = useMemo(() => totals(state.subscriptions, state.currencies, today), [state, today]);
  const categories = useMemo(() => categoryBreakdown(state.subscriptions, state.currencies), [state]);
  const months = useMemo(
    () => projectMonths(state.subscriptions, state.currencies, 6, today),
    [state, today]
  );
  const filtered = useMemo(
    () =>
      sortSubs(
        filterSubs(state.subscriptions, { type: 'all' }, query, today),
        'renewal',
        today,
        state.currencies
      ),
    [state, query, today]
  );
  const monthMax = Math.max(1, ...months.map((month) => month.amount));

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 2800);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    void getNotificationPermission().then(setNotificationPermission);
    const subscription = NativeAppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void getNotificationPermission().then(setNotificationPermission);
      }
    });
    return () => subscription.remove();
  }, []);

  const openSystemNotificationSettings = () => {
    Linking.openSettings().catch(() => {
      Alert.alert('打不开系统设置', '请手动到系统设置里找到 Expo Go，打开通知权限。');
    });
  };

  useEffect(() => {
    if (!notificationsEnabled) return;
    const timer = setTimeout(() => {
      void (async () => {
        const permission = await getNotificationPermission();
        setNotificationPermission(permission);
        if (permission === 'denied' || permission === 'unsupported') {
          setNotificationsEnabled(false);
          setSetting('notifications.enabled', null);
          return;
        }
        const count = await scheduleRenewalReminders(state.subscriptions);
        setScheduledCount(count);
      })();
    }, 900);
    return () => clearTimeout(timer);
  }, [notificationsEnabled, state.subscriptions]);

  const toggleNotifications = async (next: boolean) => {
    if (notificationBusy) return;
    setNotificationBusy(true);
    try {
      if (!next) {
        setNotificationsEnabled(false);
        setSetting('notifications.enabled', null);
        setScheduledCount(null);
        await cancelRenewalReminders();
        setNotice('已关闭续费提醒');
        return;
      }
      const granted = await requestNotificationPermission();
      const permission = await getNotificationPermission();
      setNotificationPermission(permission);
      if (!granted) {
        setNotificationsEnabled(false);
        setSetting('notifications.enabled', null);
        Alert.alert(
          '通知权限没有开启',
          '开发预览阶段通知由 Expo Go 发送。请到系统设置里允许 Expo Go 的通知，再回来打开开关。',
          [
            { text: '取消', style: 'cancel' },
            { text: '去设置', onPress: openSystemNotificationSettings }
          ]
        );
        return;
      }
      setNotificationsEnabled(true);
      setSetting('notifications.enabled', '1');
      const count = await scheduleRenewalReminders(state.subscriptions);
      setScheduledCount(count);
      setNotice(`续费提醒已开启，排了 ${count} 条`);
    } catch (error) {
      Alert.alert(
        '开启失败',
        error instanceof Error ? error.message : '通知排程失败，请把这条提示截图发我。'
      );
    } finally {
      setNotificationBusy(false);
    }
  };

  const sendTest = async () => {
    if (notificationBusy) return;
    setNotificationBusy(true);
    try {
      const granted = await requestNotificationPermission();
      if (!granted) {
        Alert.alert('通知权限没有开启', '请到系统设置里允许 Expo Go 发送通知。', [
          { text: '取消', style: 'cancel' },
          { text: '去设置', onPress: openSystemNotificationSettings }
        ]);
        return;
      }
      await sendTestNotification();
      setNotice('测试通知会在 3 秒后出现');
    } catch {
      Alert.alert('测试通知发送失败', '请检查系统通知权限后再试。');
    } finally {
      setNotificationBusy(false);
    }
  };

  const revealSection = (section: 'basic' | 'billing' | 'category') => {
    // Scroll to the top of the card that contains the focused input, so the
    // whole section is visible above the keyboard — not just the field.
    setTimeout(() => {
      const y = sectionCardY.current[section];
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 10), animated: true });
    }, 320);
  };

  const dateShortcuts = [
    { label: '今天', value: today },
    { label: '下个月', value: addMonthsISO(today, 1) ?? today },
    { label: '3 个月后', value: addMonthsISO(today, 3) ?? today },
    { label: '明年', value: addMonthsISO(today, 12) ?? today }
  ];

  const openAdd = () => {
    setEditing(null);
    setForm(defaultForm());
    setErrors([]);
    setModalOpen(true);
  };

  const openEdit = (subscription: Subscription) => {
    setEditing(subscription);
    setForm(formFrom(subscription));
    setErrors([]);
    setModalOpen(true);
  };

  const closeForm = () => {
    setModalOpen(false);
    setEditing(null);
  };

  const setField = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const saveForm = () => {
    const result = validateSubscription(
      { ...form, status: form.paused ? 'paused' : 'active' },
      { currencies: state.currencies, today }
    );
    if (!result.ok || !result.value) {
      setErrors(Object.values(result.errors));
      return;
    }
    const value = result.value;
    if (editing) {
      const dateChanged = editing.nextDate !== value.nextDate;
      const next: Subscription = {
        ...editing,
        ...value,
        anchorDay: dateChanged
          ? (parseISO(value.nextDate)?.getDate() ?? editing.anchorDay)
          : editing.anchorDay,
        updatedAt: new Date().toISOString(),
        history: editing.history ?? []
      };
      setState((current) => ({
        ...current,
        subscriptions: current.subscriptions.map((item) => (item.id === next.id ? next : item))
      }));
      setNotice('已更新订阅');
    } else {
      setState((current) => ({
        ...current,
        subscriptions: [...current.subscriptions, newSubscription(value)]
      }));
      setNotice('已添加订阅');
    }
    closeForm();
  };

  const togglePause = (subscription: Subscription) => {
    const paused = subscription.status === 'paused';
    setState((current) => ({
      ...current,
      subscriptions: current.subscriptions.map((item) =>
        item.id === subscription.id
          ? { ...item, status: paused ? 'active' : 'paused', updatedAt: new Date().toISOString() }
          : item
      )
    }));
    setNotice(paused ? '已恢复订阅' : '已暂停订阅');
  };

  const removeSubscription = (subscription: Subscription) => {
    Alert.alert('删除订阅', `确定删除「${subscription.name}」？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          setState((current) => ({
            ...current,
            subscriptions: current.subscriptions.filter((item) => item.id !== subscription.id)
          }));
          setNotice('已删除订阅');
        }
      }
    ]);
  };

  const importCandidates = (candidates: Parameters<typeof newSubscription>[0][]) => {
    const created = candidates.map((candidate) => newSubscription(candidate));
    setState((current) => ({ ...current, subscriptions: [...current.subscriptions, ...created] }));
    setImportOpen(false);
    setNotice(`已导入 ${created.length} 个订阅`);
  };

  const resetData = () => {
    Alert.alert('清空本机数据', '所有订阅会从这台手机删除，这个操作不可撤销。', [
      { text: '取消', style: 'cancel' },
      {
        text: '清空',
        style: 'destructive',
        onPress: () => {
          clearLocalState();
          setState((current) => ({ ...current, subscriptions: [] }));
          setNotice('已清空本机数据');
        }
      }
    ]);
  };

  const exportBackup = async () => {
    try {
      await Share.share({
        title: 'SubBook JSON 备份',
        message: JSON.stringify(state, null, 2)
      });
    } catch {
      Alert.alert('导出失败', '系统分享面板没有打开，请再试一次。');
    }
  };

  const syncLabel = !sync.session
    ? '仅本机'
    : sync.status === 'conflict'
      ? '同步冲突'
      : sync.status === 'syncing'
        ? '同步中'
        : sync.status === 'error'
          ? '同步异常'
          : sync.pending
            ? '待同步'
            : `已同步 v${sync.session.version}`;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.shell}>
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>¥</Text>
            </View>
            <View>
              <Text style={styles.brand}>SubBook</Text>
              <Text style={styles.tagline}>本地优先 · 订阅管理</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <Pressable style={styles.localChip} onPress={() => setSyncOpen(true)}>
              <View style={styles.localDot} />
              <Text style={styles.localChipText}>{syncLabel}</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
              onPress={openAdd}
            >
              <Text style={styles.addButtonText}>＋ 新增</Text>
            </Pressable>
          </View>
        </View>

        <View style={[styles.body, wide && styles.bodyWide]}>
          {tab === 'subscriptions' && (
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
              <Text style={styles.eyebrow}>YOUR SUBSCRIPTIONS</Text>
              <Text style={styles.h1}>订阅清单</Text>
              <Text style={styles.subheading}>
                共 {summary.totalCount} 个 · 活跃 {summary.activeCount} 个 · 每月 {formatCNY(summary.monthly)}
              </Text>

              <View style={styles.heroCard}>
                <Text style={styles.heroLabel}>每月支出</Text>
                <Text style={styles.heroValue}>{formatCNY(summary.monthly)}</Text>
                <Text style={styles.heroNote}>按 {summary.activeCount} 个活跃订阅折算</Text>
              </View>

              <View style={styles.statRow}>
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>每年支出</Text>
                  <Text style={styles.statValue}>{formatCNY(summary.yearly)}</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>7 天内续费</Text>
                  <Text style={[styles.statValue, summary.overdue > 0 && styles.dangerText]}>
                    {summary.dueSoon}
                  </Text>
                </View>
              </View>

              <View style={styles.searchBox}>
                <Text style={styles.searchIcon}>⌕</Text>
                <TextInput
                  style={styles.searchInput}
                  value={query}
                  onChangeText={setQuery}
                  placeholder="搜索名称、分类、备注…"
                  placeholderTextColor={colors.faint}
                  returnKeyType="search"
                />
              </View>

              {filtered.length === 0 ? (
                <View style={styles.emptyState}>
                  <View style={styles.emptyArt}>
                    <Text style={styles.emptyArtText}>¥</Text>
                  </View>
                  <Text style={styles.emptyTitle}>
                    {state.subscriptions.length === 0 ? '从第一笔订阅开始' : '没有匹配的订阅'}
                  </Text>
                  <Text style={styles.emptyText}>
                    {state.subscriptions.length === 0
                      ? '先手动记一笔。数据只存在这台手机里，离线也能看。'
                      : '换个关键词试试。'}
                  </Text>
                  {state.subscriptions.length === 0 && (
                    <Pressable
                      style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                      onPress={openAdd}
                    >
                      <Text style={styles.primaryButtonText}>＋ 新增订阅</Text>
                    </Pressable>
                  )}
                </View>
              ) : (
                <View style={styles.list}>
                  {filtered.map((subscription) => {
                    const category = categoryById(subscription.category);
                    const renewal = renewalState(subscription, today);
                    const paused = subscription.status === 'paused';
                    return (
                      <View key={subscription.id} style={[styles.card, paused && styles.cardPaused]}>
                        <Pressable
                          style={({ pressed }) => [styles.cardMain, pressed && styles.cardMainPressed]}
                          onPress={() => openEdit(subscription)}
                        >
                          <View style={[styles.avatar, { backgroundColor: `${category.color}20` }]}>
                            <Text style={[styles.avatarText, { color: category.color }]}>
                              {category.name.slice(0, 1)}
                            </Text>
                          </View>
                          <View style={styles.cardInfo}>
                            <View style={styles.nameRow}>
                              <Text style={styles.name} numberOfLines={1}>
                                {subscription.name}
                              </Text>
                              {paused && <Text style={styles.pausedBadge}>已暂停</Text>}
                            </View>
                            <Text style={styles.meta} numberOfLines={1}>
                              {category.name} · {cycleLabel(subscription)}
                              {subscription.notes ? ` · ${subscription.notes}` : ''}
                            </Text>
                          </View>
                          <View style={styles.priceBlock}>
                            <Text style={styles.price}>
                              {formatAmount(subscription.price, subscription.currency)}
                            </Text>
                            <Text style={styles.priceAlt}>
                              ≈ {formatCNY(monthlyCNY(subscription, state.currencies))}/月
                            </Text>
                          </View>
                        </Pressable>
                        <View style={styles.cardFoot}>
                          <Text style={styles.renewDate}>{formatDateCN(subscription.nextDate, today)}</Text>
                          <Text
                            style={[
                              styles.renewBadge,
                              renewal.tone === 'danger' && styles.renewBadgeDanger,
                              renewal.tone === 'warn' && styles.renewBadgeWarn
                            ]}
                          >
                            {renewal.text}
                          </Text>
                          <View style={styles.cardActions}>
                            <Pressable
                              hitSlop={8}
                              onPress={() => togglePause(subscription)}
                              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
                            >
                              <Text style={styles.iconButtonText}>{paused ? '▶' : 'Ⅱ'}</Text>
                            </Pressable>
                            <Pressable
                              hitSlop={8}
                              onPress={() => removeSubscription(subscription)}
                              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
                            >
                              <Text style={[styles.iconButtonText, styles.deleteText]}>×</Text>
                            </Pressable>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </ScrollView>
          )}

          {tab === 'stats' && (
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
              <Text style={styles.eyebrow}>OVERVIEW</Text>
              <Text style={styles.h1}>统计</Text>
              <Text style={styles.subheading}>按当前活跃订阅估算</Text>

              <View style={styles.heroCard}>
                <Text style={styles.heroLabel}>每月合计</Text>
                <Text style={styles.heroValue}>{formatCNY(summary.monthly)}</Text>
                <Text style={styles.heroNote}>每年 {formatCNY(summary.yearly)}</Text>
              </View>

              <View style={styles.panel}>
                <View style={styles.panelHead}>
                  <Text style={styles.panelTitle}>分类占比</Text>
                  <Text style={styles.panelHint}>按每月折算</Text>
                </View>
                {categories.list.length === 0 ? (
                  <Text style={styles.panelEmpty}>还没有活跃订阅</Text>
                ) : (
                  categories.list.map((category) => (
                    <View style={styles.categoryRow} key={category.id}>
                      <View style={styles.categoryTop}>
                        <View style={[styles.categoryDot, { backgroundColor: category.color }]} />
                        <Text style={styles.categoryName}>{category.name}</Text>
                        <Text style={styles.categoryAmount}>{formatCNY(category.monthly)}</Text>
                        <Text style={styles.categoryPct}>{category.pct.toFixed(0)}%</Text>
                      </View>
                      <View style={styles.categoryTrack}>
                        <View
                          style={[
                            styles.categoryFill,
                            { width: percentWidth(category.pct), backgroundColor: category.color }
                          ]}
                        />
                      </View>
                    </View>
                  ))
                )}
              </View>

              <View style={styles.panel}>
                <View style={styles.panelHead}>
                  <Text style={styles.panelTitle}>未来 6 个月</Text>
                  <Text style={styles.panelHint}>按续费日估算</Text>
                </View>
                <View style={styles.months}>
                  {months.map((month, index) => (
                    <View style={styles.month} key={month.key}>
                      <Text style={styles.monthValue}>
                        {month.amount > 0 ? formatCompactCNY(month.amount) : ''}
                      </Text>
                      <View style={styles.monthTrack}>
                        <View
                          style={[
                            styles.monthFill,
                            {
                              height: Math.max(4, Math.round((month.amount / monthMax) * 72)),
                              backgroundColor: index === 0 ? colors.accent : '#57A99A'
                            }
                          ]}
                        />
                      </View>
                      <Text style={[styles.monthLabel, index === 0 && styles.monthLabelNow]}>
                        {month.label}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            </ScrollView>
          )}

          {tab === 'settings' && (
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
              <Text style={styles.eyebrow}>SETTINGS</Text>
              <Text style={styles.h1}>设置</Text>
              <Text style={styles.subheading}>本地优先，数据在这台手机里</Text>

              <View style={styles.panel}>
                <Text style={styles.panelTitle}>本机数据</Text>
                <Text style={styles.settingsText}>
                  当前有 {state.subscriptions.length} 个订阅，保存在本机 SQLite 数据库。离线也能打开。
                </Text>
                <View style={styles.settingsActions}>
                  <Pressable
                    style={({ pressed }) => [styles.ghostButton, pressed && styles.pressed]}
                    onPress={exportBackup}
                  >
                    <Text style={styles.ghostButtonText}>导出 JSON 备份</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [styles.ghostButton, pressed && styles.pressed]}
                    onPress={resetData}
                  >
                    <Text style={[styles.ghostButtonText, styles.deleteText]}>清空本机数据</Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.panel}>
                <View style={styles.settingsHead}>
                  <View style={styles.settingsHeadText}>
                    <Text style={styles.panelTitle}>续费提醒</Text>
                    <Text style={styles.settingsText}>
                      续费前 7 / 3 / 1 / 0 天的早上 9:00 提醒；只在这台手机上本地发送。
                    </Text>
                  </View>
                  <Switch
                    value={notificationsEnabled}
                    onValueChange={(value) => void toggleNotifications(value)}
                    disabled={notificationBusy}
                    trackColor={{ false: colors.lineStrong, true: colors.accent }}
                    thumbColor="#FFFFFF"
                  />
                </View>
                <Text style={styles.notificationMeta}>
                  系统权限：
                  {notificationPermission === 'granted'
                    ? '已允许'
                    : notificationPermission === 'denied'
                      ? '已拒绝'
                      : notificationPermission === 'unsupported'
                        ? '当前环境不支持'
                        : '未决定'}
                  {scheduledCount !== null ? ` · 已排 ${scheduledCount} 条` : ''}
                </Text>
                {Platform.OS !== 'web' && notificationPermission !== 'granted' ? (
                  <Pressable
                    style={({ pressed }) => [styles.testButton, pressed && styles.pressed]}
                    onPress={openSystemNotificationSettings}
                  >
                    <Text style={styles.ghostButtonText}>打开系统通知设置</Text>
                  </Pressable>
                ) : null}
                {Platform.OS !== 'web' ? (
                  <Pressable
                    style={({ pressed }) => [styles.testButton, pressed && styles.pressed]}
                    onPress={() => void sendTest()}
                    disabled={notificationBusy}
                  >
                    <Text style={styles.ghostButtonText}>
                      {notificationBusy ? '处理中…' : '发送测试通知（3 秒后）'}
                    </Text>
                  </Pressable>
                ) : (
                  <Text style={styles.notificationMeta}>网页预览不支持通知，请用 Expo Go 扫码打开。</Text>
                )}
              </View>

              <View style={styles.panel}>
                <Text style={styles.panelTitle}>导入订阅</Text>
                <Text style={styles.settingsText}>
                  粘贴收据邮件，或导入 CSV/JSON 备份。解析和去重都在手机本地完成。
                </Text>
                <View style={styles.settingsActions}>
                  <Pressable
                    style={({ pressed }) => [styles.ghostButton, pressed && styles.pressed]}
                    onPress={() => setImportOpen(true)}
                  >
                    <Text style={styles.ghostButtonText}>打开导入</Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.panel}>
                <Text style={styles.panelTitle}>账号与同步</Text>
                <Text style={styles.settingsText}>
                  {sync.session
                    ? `已登录 ${sync.session.email} · ${syncLabel}`
                    : '可选：登录自托管服务端，在多台设备之间手动同步。现在不登录也能一直用。'}
                </Text>
                <View style={styles.settingsActions}>
                  <Pressable
                    style={({ pressed }) => [styles.ghostButton, pressed && styles.pressed]}
                    onPress={() => setSyncOpen(true)}
                  >
                    <Text style={styles.ghostButtonText}>
                      {sync.session ? '打开账号与同步' : '登录 / 注册'}
                    </Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.panel}>
                <Text style={styles.panelTitle}>关于</Text>
                <Text style={styles.settingsText}>SubBook 0.1.0 · MIT License</Text>
                <Text style={styles.settingsText}>开源、可自托管、无广告、无追踪。</Text>
              </View>
            </ScrollView>
          )}
        </View>

        <View style={styles.tabBar}>
          {(
            [
              { id: 'subscriptions', glyph: '≡', label: '订阅' },
              { id: 'stats', glyph: '◔', label: '统计' },
              { id: 'settings', glyph: '◇', label: '设置' }
            ] as const
          ).map((item) => (
            <Pressable
              key={item.id}
              style={styles.tab}
              onPress={() => setTab(item.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === item.id }}
            >
              <Text style={[styles.tabGlyph, tab === item.id && styles.tabActive]}>{item.glyph}</Text>
              <Text style={[styles.tabLabel, tab === item.id && styles.tabActive]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>

        {notice ? (
          <View style={styles.notice} pointerEvents="none">
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}

        <Modal
          visible={modalOpen}
          animationType="slide"
          presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
          onRequestClose={closeForm}
        >
          <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
            <View style={styles.modalFlex}>
              <View style={styles.modalHeader}>
                <Pressable onPress={closeForm} hitSlop={8}>
                  <Text style={styles.modalCancel}>取消</Text>
                </Pressable>
                <Text style={styles.modalTitle}>{editing ? '编辑订阅' : '新增订阅'}</Text>
                <Pressable onPress={saveForm} hitSlop={8}>
                  <Text style={styles.modalSave}>保存</Text>
                </Pressable>
              </View>

              <ScrollView
                ref={scrollRef}
                contentContainerStyle={[
                  styles.modalScroll,
                  keyboardHeight > 0 && { paddingBottom: keyboardHeight + 24 }
                ]}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              >
                {errors.length > 0 && (
                  <View style={styles.errorBox}>
                    {errors.map((error) => (
                      <Text style={styles.errorText} key={error}>
                        {error}
                      </Text>
                    ))}
                  </View>
                )}

                <View
                  style={styles.formCard}
                  onLayout={(event) => {
                    sectionCardY.current.basic = event.nativeEvent.layout.y;
                  }}
                >
                  <Text style={styles.formSectionTitle}>基本信息</Text>

                  <Text style={[styles.fieldLabel, styles.fieldLabelFirst]}>名称</Text>
                  <TextInput
                    style={styles.input}
                    value={form.name}
                    onChangeText={(value) => setField('name', value)}
                    onFocus={() => revealSection('basic')}
                    placeholder="比如 Netflix、iCloud+"
                    placeholderTextColor={colors.faint}
                    maxLength={40}
                  />

                  <Text style={styles.fieldLabel}>价格</Text>
                  <TextInput
                    style={styles.input}
                    value={form.price}
                    onChangeText={(value) => setField('price', value)}
                    onFocus={() => revealSection('basic')}
                    placeholder="0.00"
                    placeholderTextColor={colors.faint}
                    keyboardType="decimal-pad"
                  />

                  <Text style={styles.fieldLabel}>币种</Text>
                  <View style={[styles.wrap, styles.optionGrid]}>
                    {state.currencies.map((currency) => (
                      <Pressable
                        key={currency.code}
                        style={[
                          styles.chip,
                          styles.gridChip,
                          form.currency === currency.code && styles.chipActive
                        ]}
                        onPress={() => setField('currency', currency.code)}
                      >
                        <Text
                          style={[styles.chipText, form.currency === currency.code && styles.chipTextActive]}
                        >
                          {currency.code}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <View
                  style={styles.formCard}
                  onLayout={(event) => {
                    sectionCardY.current.billing = event.nativeEvent.layout.y;
                  }}
                >
                  <Text style={styles.formSectionTitle}>计费方式</Text>

                  <Text style={[styles.fieldLabel, styles.fieldLabelFirst]}>续费周期</Text>
                  <View style={styles.wrap}>
                    {CYCLES.map((cycle) => (
                      <Pressable
                        key={cycle.id}
                        style={[styles.chip, form.cycle === cycle.id && styles.chipActive]}
                        onPress={() => setField('cycle', cycle.id)}
                      >
                        <Text style={[styles.chipText, form.cycle === cycle.id && styles.chipTextActive]}>
                          {cycle.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  {form.cycle === 'custom' && (
                    <>
                      <Text style={styles.fieldLabel}>每隔多少天</Text>
                      <TextInput
                        style={styles.input}
                        value={form.customDays}
                        onChangeText={(value) => setField('customDays', value)}
                        onFocus={() => revealSection('billing')}
                        placeholder="30"
                        placeholderTextColor={colors.faint}
                        keyboardType="number-pad"
                      />
                    </>
                  )}

                  <Text style={styles.fieldLabel}>下次续费日</Text>
                  <TextInput
                    style={styles.input}
                    value={form.nextDate}
                    onChangeText={(value) => setField('nextDate', value)}
                    onFocus={() => revealSection('billing')}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={colors.faint}
                  />
                  <View style={styles.quickRow}>
                    {dateShortcuts.map((shortcut) => {
                      const selected = form.nextDate === shortcut.value;
                      return (
                        <Pressable
                          key={shortcut.label}
                          style={[styles.chip, styles.quickChip, selected && styles.chipActive]}
                          onPress={() => setField('nextDate', shortcut.value)}
                        >
                          <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                            {shortcut.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View
                  style={styles.formCard}
                  onLayout={(event) => {
                    sectionCardY.current.category = event.nativeEvent.layout.y;
                  }}
                >
                  <Text style={styles.formSectionTitle}>分类与备注</Text>

                  <Text style={[styles.fieldLabel, styles.fieldLabelFirst]}>分类</Text>
                  <View style={[styles.wrap, styles.optionGrid]}>
                    {CATEGORIES.map((category) => (
                      <Pressable
                        key={category.id}
                        style={[
                          styles.chip,
                          styles.gridChip,
                          form.category === category.id && styles.chipActive
                        ]}
                        onPress={() => setField('category', category.id)}
                      >
                        <Text
                          style={[styles.chipText, form.category === category.id && styles.chipTextActive]}
                        >
                          {category.name}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  <Text style={styles.fieldLabel}>备注（可选）</Text>
                  <TextInput
                    style={styles.input}
                    value={form.notes}
                    onChangeText={(value) => setField('notes', value)}
                    onFocus={() => revealSection('category')}
                    placeholder="套餐名、账号、取消方式…"
                    placeholderTextColor={colors.faint}
                    maxLength={500}
                  />

                  <View style={styles.switchRowInCard}>
                    <View style={styles.switchRow}>
                      <Switch
                        value={form.paused}
                        onValueChange={(value) => setField('paused', value)}
                        trackColor={{ false: colors.lineStrong, true: colors.accent }}
                        thumbColor="#FFFFFF"
                      />
                      <Text style={styles.switchLabel}>暂停这个订阅（不计入支出）</Text>
                    </View>
                  </View>
                </View>

                <Text style={styles.saveHint}>改完点右上角「保存」</Text>
              </ScrollView>
            </View>
          </SafeAreaView>
        </Modal>

        {importOpen && (
          <ImportSheet
            subscriptions={state.subscriptions}
            onImport={importCandidates}
            onClose={() => setImportOpen(false)}
          />
        )}

        {syncOpen && (
          <SyncSheet
            sync={sync}
            subscriptionCount={state.subscriptions.length}
            onClose={() => setSyncOpen(false)}
          />
        )}

        {sync.conflict && (
          <SyncConflictSheet
            conflict={sync.conflict}
            localCount={state.subscriptions.length}
            busy={sync.busy}
            onChoose={(choice) => void sync.resolveConflict(choice)}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  shell: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 12
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1 },
  logo: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center'
  },
  logoText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  brand: { color: colors.ink, fontSize: 16, fontWeight: '700', letterSpacing: -0.2 },
  tagline: { color: colors.muted, fontSize: 8.5, letterSpacing: 0.4, marginTop: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  localChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 5
  },
  localDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#4F9D68' },
  localChipText: { color: colors.muted, fontSize: 9.5 },
  addButton: {
    backgroundColor: colors.accent,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  addButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '600' },
  pressed: { opacity: 0.72 },
  body: { flex: 1 },
  bodyWide: { width: '100%', maxWidth: 760, alignSelf: 'center' },
  scroll: { paddingHorizontal: 18, paddingBottom: 28 },
  eyebrow: { color: colors.accent, fontSize: 9, fontWeight: '700', letterSpacing: 1.2, marginTop: 2 },
  h1: { color: colors.ink, fontSize: 29, fontWeight: '700', letterSpacing: -0.8, marginTop: 4 },
  subheading: { color: colors.muted, fontSize: 11.5, marginTop: 5, lineHeight: 17 },
  heroCard: {
    marginTop: 14,
    borderRadius: radius.card,
    padding: 16,
    backgroundColor: colors.accent,
    shadowColor: colors.accent,
    shadowOpacity: 0.2,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5
  },
  heroLabel: { color: 'rgba(255,255,255,0.68)', fontSize: 10, fontWeight: '600' },
  heroValue: { color: '#FFFFFF', fontSize: 30, fontWeight: '700', letterSpacing: -0.8, marginTop: 4 },
  heroNote: { color: 'rgba(255,255,255,0.6)', fontSize: 9.5, marginTop: 4 },
  statRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  statCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12
  },
  statLabel: { color: colors.muted, fontSize: 9.5, fontWeight: '600' },
  statValue: { color: colors.ink, fontSize: 18, fontWeight: '700', marginTop: 4, letterSpacing: -0.3 },
  dangerText: { color: colors.danger },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 11,
    height: 38,
    marginTop: 14
  },
  searchIcon: { color: colors.faint, fontSize: 17, marginTop: -2 },
  searchInput: {
    flex: 1,
    color: colors.ink,
    fontSize: 12,
    height: 36,
    paddingVertical: 0,
    textAlignVertical: 'center'
  },
  list: { marginTop: 10, gap: 8 },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    overflow: 'hidden',
    shadowColor: '#1F242C',
    shadowOpacity: 0.035,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1
  },
  cardPaused: { opacity: 0.66 },
  cardMain: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, paddingBottom: 9 },
  cardMainPressed: { backgroundColor: colors.soft },
  avatar: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 14, fontWeight: '600' },
  cardInfo: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { color: colors.ink, fontSize: 13.5, fontWeight: '600', flexShrink: 1 },
  pausedBadge: {
    color: colors.muted,
    backgroundColor: '#F2EEE6',
    fontSize: 8.5,
    borderRadius: 5,
    overflow: 'hidden',
    paddingHorizontal: 5,
    paddingVertical: 1
  },
  meta: { color: colors.muted, fontSize: 9.5, marginTop: 2 },
  priceBlock: { alignItems: 'flex-end' },
  price: { color: colors.ink, fontSize: 12, fontWeight: '600' },
  priceAlt: { color: colors.faint, fontSize: 8.5, marginTop: 2 },
  cardFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 6
  },
  renewDate: { color: colors.ink2, fontSize: 9.5, flex: 1 },
  renewBadge: {
    color: colors.muted,
    backgroundColor: '#F2EEE6',
    fontSize: 8.5,
    borderRadius: 99,
    overflow: 'hidden',
    paddingHorizontal: 6,
    paddingVertical: 2
  },
  renewBadgeDanger: { color: colors.danger, backgroundColor: colors.dangerSoft },
  renewBadgeWarn: { color: colors.amber, backgroundColor: colors.amberSoft },
  cardActions: { flexDirection: 'row', gap: 2, marginLeft: 4 },
  iconButton: { width: 26, height: 24, alignItems: 'center', justifyContent: 'center' },
  iconButtonText: { color: colors.muted, fontSize: 13 },
  deleteText: { color: colors.danger },
  emptyState: { alignItems: 'center', paddingVertical: 44, paddingHorizontal: 20 },
  emptyArt: {
    width: 58,
    height: 58,
    borderRadius: 17,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10
  },
  emptyArtText: { color: colors.accent, fontSize: 24, fontWeight: '700' },
  emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: '600' },
  emptyText: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
    marginTop: 5,
    maxWidth: 300
  },
  primaryButton: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 14
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  panel: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    padding: 15,
    marginTop: 12
  },
  panelHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 6
  },
  panelTitle: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  panelHint: { color: colors.faint, fontSize: 9 },
  panelEmpty: { color: colors.faint, fontSize: 11, textAlign: 'center', paddingVertical: 18 },
  categoryRow: { paddingVertical: 5 },
  categoryTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  categoryDot: { width: 8, height: 8, borderRadius: 4 },
  categoryName: { color: colors.ink2, fontSize: 11, flex: 1 },
  categoryAmount: { color: colors.ink, fontSize: 11, fontWeight: '600' },
  categoryPct: { color: colors.faint, fontSize: 9, width: 30, textAlign: 'right' },
  categoryTrack: {
    height: 4,
    backgroundColor: '#F2EEE6',
    borderRadius: 99,
    overflow: 'hidden',
    marginLeft: 14,
    marginTop: 4
  },
  categoryFill: { height: '100%', borderRadius: 99 },
  months: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 120, marginTop: 4 },
  month: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  monthValue: { color: colors.faint, fontSize: 7.5, height: 11 },
  monthTrack: { height: 76, width: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  monthFill: { width: '100%', maxWidth: 26, borderRadius: 5 },
  monthLabel: { color: colors.muted, fontSize: 8.5, marginTop: 5 },
  monthLabelNow: { color: colors.accent, fontWeight: '700' },
  settingsText: { color: colors.muted, fontSize: 11, lineHeight: 17, marginTop: 5 },
  settingsHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  settingsHeadText: { flex: 1 },
  notificationMeta: { color: colors.faint, fontSize: 9.5, marginTop: 9 },
  testButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 8,
    marginTop: 10
  },
  settingsActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  ghostButton: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 8
  },
  ghostButtonText: { color: colors.ink2, fontSize: 10.5, fontWeight: '600' },
  comingSoon: { backgroundColor: colors.accentSoft, borderRadius: 8, padding: 9, marginTop: 10 },
  comingSoonText: { color: colors.accent, fontSize: 10, fontWeight: '600' },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 12,
    paddingTop: 5,
    paddingBottom: 3
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  tabGlyph: { color: colors.faint, fontSize: 16, lineHeight: 19 },
  tabLabel: { color: colors.faint, fontSize: 8.5, fontWeight: '600', marginTop: 1 },
  tabActive: { color: colors.accent },
  notice: {
    position: 'absolute',
    bottom: 70,
    left: 24,
    right: 24,
    alignItems: 'center'
  },
  noticeText: {
    color: '#F7F5EF',
    backgroundColor: '#232830',
    borderRadius: 9,
    overflow: 'hidden',
    paddingHorizontal: 13,
    paddingVertical: 8,
    fontSize: 10.5
  },
  modalSafe: { flex: 1, backgroundColor: colors.bg },
  modalFlex: { flex: 1 },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line
  },
  modalCancel: { color: colors.muted, fontSize: 12 },
  modalTitle: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  modalSave: { color: colors.accent, fontSize: 12, fontWeight: '600' },
  modalScroll: { padding: 16, paddingBottom: 32 },
  errorBox: { backgroundColor: colors.dangerSoft, borderRadius: 9, padding: 10, marginBottom: 10 },
  errorText: { color: colors.danger, fontSize: 10.5, lineHeight: 16 },
  fieldLabel: { color: colors.ink2, fontSize: 10.5, fontWeight: '600', marginTop: 11, marginBottom: 4 },
  fieldLabelFirst: { marginTop: 6 },
  formCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingTop: 12,
    paddingBottom: 10,
    marginTop: 10
  },
  formSectionTitle: { color: colors.ink, fontSize: 11.5, fontWeight: '700', letterSpacing: 0.1 },
  input: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.soft,
    borderRadius: 9,
    color: colors.ink,
    fontSize: 13,
    minHeight: 46,
    paddingHorizontal: 11,
    // Android's EditText adds its own vertical padding; clear it and center the
    // text so tall Chinese glyphs are not clipped at the top.
    paddingTop: 0,
    paddingBottom: 0,
    textAlignVertical: 'center'
  },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  currencyWrap: { marginTop: 7 },
  dateInput: { flex: 1 },
  chipRow: { gap: 5, alignItems: 'center' },
  chip: {
    borderRadius: radius.chip,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.soft,
    paddingHorizontal: 9,
    paddingVertical: 6,
    marginRight: 5,
    marginBottom: 5
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.muted, fontSize: 10.5 },
  chipTextActive: { color: '#FFFFFF', fontWeight: '600' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  optionGrid: { gap: 6 },
  gridChip: {
    flexBasis: '23%',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 0,
    marginBottom: 0
  },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 7 },
  quickChip: { marginRight: 0, marginBottom: 0 },
  switchRowInCard: { borderTopWidth: 1, borderTopColor: colors.line, marginTop: 12, paddingTop: 10 },
  quickDate: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 9,
    paddingHorizontal: 10,
    height: 38,
    justifyContent: 'center'
  },
  quickDateText: { color: colors.accent, fontSize: 10.5, fontWeight: '600' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 0, paddingVertical: 2 },
  switchLabel: { color: colors.ink2, fontSize: 11, flex: 1 },
  saveHint: { color: colors.faint, fontSize: 9.5, textAlign: 'center', marginTop: 18 }
});
