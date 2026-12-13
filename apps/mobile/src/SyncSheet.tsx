import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { MobileSync, MobileSyncConflict, MobileSyncStatus } from './useMobileSync';
import { colors, radius } from './theme';

interface Props {
  sync: MobileSync;
  subscriptionCount: number;
  onClose: () => void;
}

const STATUS_LABEL: Record<MobileSyncStatus, string> = {
  local: '仅本机',
  synced: '已同步',
  syncing: '同步中…',
  pending: '有修改待同步',
  conflict: '有冲突待处理',
  error: '同步异常'
};

function formatTime(value: string | null): string {
  if (!value) return '还没同步过';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export default function SyncSheet({ sync, subscriptionCount, onClose }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [serverUrl, setServerUrl] = useState(sync.serverUrl);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showHistory, setShowHistory] = useState(false);

  const submit = async () => {
    const action = mode === 'login' ? sync.login : sync.register;
    const ok = await action(email, password, serverUrl);
    if (ok) setPassword('');
  };

  const openHistory = async () => {
    if (showHistory) {
      setShowHistory(false);
      return;
    }
    setShowHistory(true);
    await sync.loadHistory();
  };

  const restore = (version: number) => {
    Alert.alert('恢复历史版本', `恢复 v${version}？服务器会把它保存成新版本，当前版本不会丢。`, [
      { text: '取消', style: 'cancel' },
      { text: '恢复', onPress: () => void sync.restore(version) }
    ]);
  };

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={8}>
            <Text style={styles.cancel}>关闭</Text>
          </Pressable>
          <Text style={styles.title}>账号与同步</Text>
          <View style={styles.headerSpacer} />
        </View>

        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {sync.error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{sync.error}</Text>
              </View>
            ) : null}

            {!sync.session ? (
              <>
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>同步服务器</Text>
                  <TextInput
                    style={styles.input}
                    value={serverUrl}
                    onChangeText={setServerUrl}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    placeholder="http://192.168.1.5:8787"
                    placeholderTextColor={colors.faint}
                  />
                  <Text style={styles.hint}>
                    手机和 Mac 要在同一 Wi-Fi。电脑运行 <Text style={styles.code}>pnpm dev:server:lan</Text>，
                    手机用电脑的局域网 IP。
                  </Text>
                </View>

                <View style={styles.card}>
                  <View style={styles.tabs}>
                    <Pressable
                      style={[styles.tab, mode === 'login' && styles.tabActive]}
                      onPress={() => setMode('login')}
                    >
                      <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>登录</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.tab, mode === 'register' && styles.tabActive]}
                      onPress={() => setMode('register')}
                    >
                      <Text style={[styles.tabText, mode === 'register' && styles.tabTextActive]}>注册</Text>
                    </Pressable>
                  </View>

                  <Text style={styles.label}>邮箱</Text>
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    placeholder="you@example.com"
                    placeholderTextColor={colors.faint}
                  />
                  <Text style={styles.label}>密码</Text>
                  <TextInput
                    style={styles.input}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    placeholder={mode === 'register' ? '至少 8 位' : '密码'}
                    placeholderTextColor={colors.faint}
                  />
                  <Pressable
                    style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                    onPress={() => void submit()}
                    disabled={sync.busy || !email.trim() || password.length < 8}
                  >
                    <Text style={styles.primaryButtonText}>
                      {sync.busy ? '连接中…' : mode === 'login' ? '登录并同步' : '注册并同步'}
                    </Text>
                  </Pressable>
                  <Text style={styles.hint}>
                    本机现在有 {subscriptionCount} 个订阅。云端为空时会上传本机；两边都有不同数据时，
                    会让你选择保留哪一边。
                  </Text>
                </View>
              </>
            ) : (
              <>
                <View style={styles.accountCard}>
                  <Text style={styles.email}>{sync.session.email}</Text>
                  <Text style={styles.accountMeta}>
                    {STATUS_LABEL[sync.status]} · v{sync.session.version} · 上次{' '}
                    {formatTime(sync.session.lastSyncedAt)}
                  </Text>
                  <Text style={styles.serverMeta}>{sync.serverUrl}</Text>
                </View>

                {sync.pending && sync.status !== 'conflict' ? (
                  <Text style={styles.pendingText}>本机有改动还没上传，点「立即同步」。</Text>
                ) : null}

                <View style={styles.actions}>
                  <Pressable
                    style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                    onPress={() => void sync.syncNow()}
                    disabled={sync.busy || sync.status === 'conflict'}
                  >
                    <Text style={styles.primaryButtonText}>{sync.busy ? '同步中…' : '立即同步'}</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [styles.ghostButton, pressed && styles.pressed]}
                    onPress={() => void openHistory()}
                  >
                    <Text style={styles.ghostButtonText}>{showHistory ? '收起历史' : '历史版本'}</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [styles.ghostButton, pressed && styles.pressed]}
                    onPress={() => void sync.logout()}
                  >
                    <Text style={[styles.ghostButtonText, styles.danger]}>退出登录</Text>
                  </Pressable>
                </View>

                {showHistory ? (
                  <View style={styles.historyList}>
                    {sync.history.length === 0 ? (
                      <Text style={styles.emptyText}>还没有历史版本。每次同步成功后，上一版会存进这里。</Text>
                    ) : (
                      sync.history.map((item) => (
                        <View style={styles.historyRow} key={item.id}>
                          <Text style={styles.historyVersion}>v{item.version}</Text>
                          <Text style={styles.historyMeta}>{formatTime(item.updatedAt)}</Text>
                          <Pressable onPress={() => restore(item.version)} disabled={sync.busy}>
                            <Text style={styles.link}>恢复</Text>
                          </Pressable>
                        </View>
                      ))
                    )}
                  </View>
                ) : null}

                <Text style={styles.hint}>同步是手动的；改完订阅要点「立即同步」。冲突不会自动合并。</Text>
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

interface ConflictProps {
  conflict: MobileSyncConflict;
  localCount: number;
  busy: boolean;
  onChoose: (choice: 'local' | 'cloud') => void;
}

export function SyncConflictSheet({ conflict, localCount, busy, onChoose }: ConflictProps) {
  const cloudCount = conflict.snapshot.data?.subscriptions.length ?? 0;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => undefined}>
      <View style={styles.overlay}>
        <View style={styles.conflictSheet}>
          <Text style={styles.conflictTitle}>发现同步冲突</Text>
          <Text style={styles.conflictSubtitle}>云端和本机都有数据，而且内容不一样</Text>
          <View style={styles.conflictCounts}>
            <View style={styles.conflictCount}>
              <Text style={styles.conflictLabel}>云端</Text>
              <Text style={styles.conflictValue}>v{conflict.snapshot.version}</Text>
              <Text style={styles.conflictHint}>{cloudCount} 个订阅</Text>
            </View>
            <View style={styles.conflictCount}>
              <Text style={styles.conflictLabel}>本机</Text>
              <Text style={styles.conflictValue}>{localCount} 个订阅</Text>
              <Text style={styles.conflictHint}>选一边保留</Text>
            </View>
          </View>
          <Text style={styles.conflictHelp}>不会自动合并。旧版本会先归档，之后还能从历史版本恢复。</Text>
          <Pressable
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
            onPress={() => onChoose('cloud')}
            disabled={busy}
          >
            <Text style={styles.primaryButtonText}>用云端覆盖本机</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.dangerButton, pressed && styles.pressed]}
            onPress={() => onChoose('local')}
            disabled={busy}
          >
            <Text style={styles.dangerButtonText}>保留本机并上传</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line
  },
  cancel: { color: colors.muted, fontSize: 12 },
  title: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  headerSpacer: { width: 32 },
  content: { padding: 16, paddingBottom: 32 },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    padding: 14,
    marginTop: 10
  },
  sectionTitle: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  label: { color: colors.ink2, fontSize: 10.5, fontWeight: '600', marginTop: 12, marginBottom: 4 },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.soft,
    borderRadius: 9,
    color: colors.ink,
    fontSize: 13,
    paddingHorizontal: 11,
    paddingTop: 0,
    paddingBottom: 0,
    textAlignVertical: 'center'
  },
  hint: { color: colors.muted, fontSize: 10, lineHeight: 16, marginTop: 9 },
  code: { color: colors.ink2, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  tabs: {
    flexDirection: 'row',
    gap: 4,
    padding: 3,
    borderRadius: 10,
    backgroundColor: '#F1EDE5'
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8 },
  tabActive: { backgroundColor: colors.card },
  tabText: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  tabTextActive: { color: colors.ink },
  primaryButton: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 12
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  ghostButton: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 8
  },
  ghostButtonText: { color: colors.ink2, fontSize: 11, fontWeight: '600' },
  danger: { color: colors.danger },
  pressed: { opacity: 0.72 },
  errorBox: { backgroundColor: colors.dangerSoft, borderRadius: 9, padding: 10 },
  errorText: { color: colors.danger, fontSize: 10.5, lineHeight: 16 },
  accountCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    padding: 14,
    marginTop: 10
  },
  email: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  accountMeta: { color: colors.muted, fontSize: 10, marginTop: 4 },
  serverMeta: { color: colors.faint, fontSize: 9, marginTop: 3 },
  pendingText: { color: colors.amber, fontSize: 10.5, marginTop: 10 },
  actions: { marginTop: 4 },
  historyList: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    marginTop: 12,
    overflow: 'hidden'
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line
  },
  historyVersion: { color: colors.accent, fontSize: 10.5, fontWeight: '700' },
  historyMeta: { color: colors.muted, fontSize: 10, flex: 1 },
  link: { color: colors.accent, fontSize: 10.5, fontWeight: '600' },
  emptyText: { color: colors.faint, fontSize: 10, lineHeight: 16, padding: 12 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(22,26,32,0.45)',
    justifyContent: 'center',
    padding: 22
  },
  conflictSheet: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 18
  },
  conflictTitle: { color: colors.ink, fontSize: 17, fontWeight: '700' },
  conflictSubtitle: { color: colors.muted, fontSize: 11, marginTop: 4 },
  conflictCounts: { flexDirection: 'row', gap: 8, marginTop: 14 },
  conflictCount: {
    flex: 1,
    backgroundColor: colors.soft,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    padding: 11
  },
  conflictLabel: { color: colors.faint, fontSize: 9, fontWeight: '700', letterSpacing: 0.6 },
  conflictValue: { color: colors.ink, fontSize: 15, fontWeight: '700', marginTop: 3 },
  conflictHint: { color: colors.faint, fontSize: 9, marginTop: 2 },
  conflictHelp: { color: colors.muted, fontSize: 10.5, lineHeight: 16, marginTop: 12 },
  dangerButton: {
    borderWidth: 1,
    borderColor: '#E8C4BD',
    borderRadius: 10,
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 9
  },
  dangerButtonText: { color: colors.danger, fontSize: 12, fontWeight: '600' }
});
