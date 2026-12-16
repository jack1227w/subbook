import { useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatAmount, type Subscription } from '@subbook/core';
import { categoryName, formatDate, t } from '@subbook/i18n';
import {
  markDuplicates,
  parseCsv,
  parseJson,
  parseReceipt,
  type ImportCandidate,
  type ImportResult
} from '@subbook/importers';
import { pickImportFile } from './import-files';
import { colors, radius } from './theme';

interface Props {
  subscriptions: readonly Subscription[];
  onImport: (candidates: ImportCandidate[]) => void;
  onClose: () => void;
}

const SAMPLE_RECEIPT = `Your receipt from Netflix
Receipt date: December 5, 2026
Total: $15.49
Billing period: monthly`;

export default function ImportSheet({ subscriptions, onImport, onClose }: Props) {
  const [mode, setMode] = useState<'receipt' | 'file'>('receipt');
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [candidates, setCandidates] = useState<ImportCandidate[] | null>(null);
  const [selected, setSelected] = useState<boolean[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const accept = (result: ImportResult) => {
    const marked = markDuplicates(result.candidates, subscriptions);
    setCandidates(marked);
    setSelected(marked.map((candidate) => !candidate.duplicate));
    setWarnings(result.warnings);
    setError('');
    Keyboard.dismiss();
  };

  const parseText = () => {
    try {
      accept(parseReceipt(text));
    } catch (parseError) {
      setError(parseError instanceof Error ? t(parseError.message) : t('解析失败'));
    }
  };

  const chooseFile = async () => {
    setBusy(true);
    setError('');
    try {
      const file = await pickImportFile();
      if (!file) return;
      setFileName(file.name);
      const lower = file.name.toLowerCase();
      let result: ImportResult;
      if (lower.endsWith('.json')) {
        result = parseJson(file.text);
      } else if (lower.endsWith('.csv')) {
        result = parseCsv(file.text);
      } else {
        try {
          result = parseJson(file.text);
        } catch {
          result = parseCsv(file.text);
        }
      }
      accept(result);
    } catch (pickError) {
      setError(pickError instanceof Error ? t(pickError.message) : t('文件读取失败'));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (index: number) => {
    setSelected((current) => current.map((value, position) => (position === index ? !value : value)));
  };

  const importSelected = () => {
    if (!candidates) return;
    const chosen = candidates.filter((_candidate, index) => selected[index]);
    if (!chosen.length) {
      setError(t('至少勾选一条订阅'));
      return;
    }
    const invalid = chosen.find(
      (candidate) => !candidate.name.trim() || !(candidate.price > 0) || !candidate.nextDate
    );
    if (invalid) {
      setError(t('「{name}」缺少名称、价格或日期', { name: invalid.name || t('未命名') }));
      return;
    }
    onImport(chosen);
  };

  const selectedCount = selected.filter(Boolean).length;

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={8}>
            <Text style={styles.cancel}>{t('取消')}</Text>
          </Pressable>
          <Text style={styles.title}>{t('导入订阅')}</Text>
          {candidates ? (
            <Pressable onPress={importSelected} hitSlop={8} disabled={!selectedCount}>
              <Text style={[styles.action, !selectedCount && styles.actionDisabled]}>
                {t('导入 {count}', { count: selectedCount })}
              </Text>
            </Pressable>
          ) : mode === 'receipt' ? (
            <Pressable onPress={parseText} hitSlop={8} disabled={!text.trim()}>
              <Text style={[styles.action, !text.trim() && styles.actionDisabled]}>{t('解析')}</Text>
            </Pressable>
          ) : (
            <View style={styles.actionSpacer} />
          )}
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {!candidates ? (
            <>
              <View style={styles.tabs}>
                <Pressable
                  style={[styles.tab, mode === 'receipt' && styles.tabActive]}
                  onPress={() => setMode('receipt')}
                >
                  <Text style={[styles.tabText, mode === 'receipt' && styles.tabTextActive]}>
                    {t('粘贴收据')}
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.tab, mode === 'file' && styles.tabActive]}
                  onPress={() => setMode('file')}
                >
                  <Text style={[styles.tabText, mode === 'file' && styles.tabTextActive]}>
                    {t('上传文件')}
                  </Text>
                </Pressable>
              </View>

              {mode === 'receipt' ? (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>{t('粘贴收据邮件或账单文字')}</Text>
                  <TextInput
                    style={styles.textarea}
                    value={text}
                    onChangeText={setText}
                    multiline
                    textAlignVertical="top"
                    placeholder={t('例如：\nYour receipt from Netflix\nTotal: $15.49\nDecember 5, 2026')}
                    placeholderTextColor={colors.faint}
                  />
                  <Pressable onPress={() => setText(SAMPLE_RECEIPT)}>
                    <Text style={styles.link}>{t('填入示例收据')}</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>{t('选择 CSV / JSON 文件')}</Text>
                  <Text style={styles.bodyText}>
                    {t('支持 SubBook 导出的 JSON、CSV 表格；文件在手机本地读取，不会上传。')}
                  </Text>
                  <Pressable
                    style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                    onPress={() => void chooseFile()}
                    disabled={busy}
                  >
                    <Text style={styles.primaryButtonText}>{busy ? t('读取中…') : t('选择文件')}</Text>
                  </Pressable>
                  {fileName ? <Text style={styles.fileName}>{fileName}</Text> : null}
                </View>
              )}

              {warnings.length > 0 && (
                <View style={styles.warningBox}>
                  {warnings.slice(0, 4).map((warning) => (
                    <Text style={styles.warningText} key={warning}>
                      {t(warning)}
                    </Text>
                  ))}
                </View>
              )}
            </>
          ) : (
            <>
              <View style={styles.previewHead}>
                <Text style={styles.sectionTitle}>
                  {t('解析出 {count} 条', { count: candidates.length })}
                </Text>
                <Pressable
                  onPress={() => setSelected(candidates.map(() => selectedCount !== candidates.length))}
                >
                  <Text style={styles.link}>
                    {selectedCount === candidates.length ? t('全不选') : t('全选')}
                  </Text>
                </Pressable>
              </View>

              {warnings.length > 0 && (
                <View style={styles.warningBox}>
                  {warnings.slice(0, 4).map((warning) => (
                    <Text style={styles.warningText} key={warning}>
                      {t(warning)}
                    </Text>
                  ))}
                </View>
              )}

              <View style={styles.list}>
                {candidates.map((candidate, index) => {
                  return (
                    <Pressable
                      key={`${candidate.name}-${index}`}
                      style={[styles.candidate, candidate.duplicate && styles.candidateDuplicate]}
                      onPress={() => toggle(index)}
                    >
                      <View style={[styles.checkbox, selected[index] && styles.checkboxActive]}>
                        {selected[index] ? <Text style={styles.checkboxText}>✓</Text> : null}
                      </View>
                      <View style={styles.candidateMain}>
                        <Text style={styles.candidateName} numberOfLines={1}>
                          {candidate.name}
                        </Text>
                        <Text style={styles.candidateMeta} numberOfLines={1}>
                          {formatAmount(candidate.price, candidate.currency)} ·{' '}
                          {formatDate(candidate.nextDate)} · {categoryName(candidate.category)}
                        </Text>
                        {candidate.duplicate ? (
                          <Text style={styles.duplicateText}>
                            {t('可能重复：{reason}', {
                              reason: t(candidate.duplicateReason ?? '')
                            })}
                          </Text>
                        ) : candidate.warnings.length > 0 ? (
                          <Text style={styles.candidateWarning}>{t(candidate.warnings[0]!)}</Text>
                        ) : null}
                      </View>
                      <Text style={styles.confidence}>{Math.round(candidate.confidence * 100)}%</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable onPress={() => setCandidates(null)}>
                <Text style={styles.link}>{t('返回重新解析')}</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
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
  action: { color: colors.accent, fontSize: 12, fontWeight: '600' },
  actionDisabled: { color: colors.faint },
  actionSpacer: { width: 30 },
  content: { padding: 18, paddingBottom: 32 },
  tabs: {
    flexDirection: 'row',
    gap: 4,
    padding: 3,
    borderRadius: 10,
    backgroundColor: '#F1EDE5',
    marginBottom: 12
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8 },
  tabActive: { backgroundColor: colors.card },
  tabText: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  tabTextActive: { color: colors.ink },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    padding: 14
  },
  sectionTitle: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  textarea: {
    minHeight: 180,
    marginTop: 10,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.soft,
    borderRadius: 9,
    color: colors.ink,
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 11,
    paddingTop: 10,
    paddingBottom: 10
  },
  link: { color: colors.accent, fontSize: 10.5, fontWeight: '600', marginTop: 10 },
  bodyText: { color: colors.muted, fontSize: 11, lineHeight: 17, marginTop: 6 },
  primaryButton: {
    backgroundColor: colors.accent,
    borderRadius: 9,
    alignItems: 'center',
    paddingVertical: 10,
    marginTop: 12
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  pressed: { opacity: 0.72 },
  fileName: { color: colors.faint, fontSize: 9.5, marginTop: 8 },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderRadius: 9,
    padding: 10,
    marginBottom: 10
  },
  errorText: { color: colors.danger, fontSize: 10.5, lineHeight: 16 },
  warningBox: {
    backgroundColor: colors.amberSoft,
    borderRadius: 9,
    padding: 10,
    marginTop: 10
  },
  warningText: { color: colors.amber, fontSize: 10, lineHeight: 15 },
  previewHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8
  },
  list: { gap: 7, marginTop: 8 },
  candidate: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 11
  },
  candidateDuplicate: { backgroundColor: '#FFF9EE', borderColor: '#E8D4B3' },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1
  },
  checkboxActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  checkboxText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  candidateMain: { flex: 1, minWidth: 0 },
  candidateName: { color: colors.ink, fontSize: 12.5, fontWeight: '600' },
  candidateMeta: { color: colors.muted, fontSize: 9.5, marginTop: 2 },
  duplicateText: { color: colors.amber, fontSize: 9, marginTop: 3 },
  candidateWarning: { color: colors.faint, fontSize: 9, marginTop: 3 },
  confidence: { color: colors.muted, fontSize: 9.5, marginTop: 1 }
});
