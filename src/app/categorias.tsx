import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useState } from 'react';
import { Alert, Pressable, Switch, Text, View } from 'react-native';

import { Chips, Field, FormScreen, PrimaryButton, Segmented, TextField } from '@/components/form';
import { Card, CardTitle } from '@/components/screen';
import { bucketKeyFrom, CATEGORY_COLORS, CATEGORY_ICONS, SUGGESTED_BUCKETS, type BucketConfig, type Category, type CategoryKind } from '@/domain';
import { Stepper } from '@/features/onboarding/shared';
import { useFinance } from '@/state/finance-store';
import { usePalette } from '@/theme/use-theme-sync';

const BASE = new Set(['fixed', 'savings']);

function BucketRow({ b, onChange, onMove, onRemove }: { b: BucketConfig; onChange: (p: Partial<BucketConfig>) => void; onMove: (d: -1 | 1) => void; onRemove: () => void }) {
  return (
    <View className="gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
      <View className="flex-row items-center justify-between">
        <Text className="text-base font-medium text-slate-900 dark:text-slate-50">
          {b.priority}. {b.label}
        </Text>
        <View className="flex-row items-center gap-3">
          <Pressable onPress={() => onMove(-1)} accessibilityLabel={`Subir prioridad de ${b.label}`} hitSlop={6}>
            <Text className="text-lg text-brand dark:text-brand-dark">↑</Text>
          </Pressable>
          <Pressable onPress={() => onMove(1)} accessibilityLabel={`Bajar prioridad de ${b.label}`} hitSlop={6}>
            <Text className="text-lg text-brand dark:text-brand-dark">↓</Text>
          </Pressable>
          {b.key !== 'fixed' ? <Switch value={b.enabled} onValueChange={(enabled) => onChange({ enabled })} accessibilityLabel={`${b.label} activada`} /> : null}
        </View>
      </View>
      {b.enabled ? <Stepper value={b.pct} onChange={(pct) => onChange({ pct })} min={0} max={100} step={5} suffix="%" label={`Porcentaje de ${b.label}`} /> : null}
      {!BASE.has(b.key) ? (
        <Pressable onPress={onRemove} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Quitar cubeta ${b.label}`}>
          <Text className="text-sm text-red-700 dark:text-red-400">Quitar cubeta</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function renumber(list: BucketConfig[]): BucketConfig[] {
  return list.map((b, i) => ({ ...b, priority: i + 1 }));
}

/** RF-32: cubetas con %, prioridad y extras sugeridas. Libre siempre es el residual. */
function BucketsEditor() {
  const budget = useFinance((f) => f.state.budget);
  const mutate = useFinance((f) => f.mutate);
  const [list, setList] = useState(() => renumber([...budget.buckets].sort((a, b) => a.priority - b.priority)));
  const [custom, setCustom] = useState('');
  const total = list.filter((b) => b.enabled).reduce((a, b) => a + b.pct, 0);
  const missing = SUGGESTED_BUCKETS.filter((s) => !list.some((b) => b.key === s.key));

  const change = (key: string, p: Partial<BucketConfig>) => setList((l) => l.map((b) => (b.key === key ? { ...b, ...p } : b)));
  const move = (i: number, d: -1 | 1) =>
    setList((l) => {
      const j = i + d;
      if (j < 0 || j >= l.length) return l;
      const next = [...l];
      [next[i], next[j]] = [next[j], next[i]];
      return renumber(next);
    });
  const add = (key: string, label: string) => key && setList((l) => (l.some((b) => b.key === key) ? l : renumber([...l, { key, label, pct: 5, priority: l.length + 1, enabled: true }])));
  const remove = async (key: string) => {
    setList((l) => renumber(l.filter((b) => b.key !== key)));
    await mutate((r) => r.removeBucket(key));
  };

  return (
    <Card className="gap-3">
      <CardTitle>Cubetas · Libre recibe el {Math.max(0, 100 - total)}% restante</CardTitle>
      {list.map((b, i) => (
        <BucketRow key={b.key} b={b} onChange={(p) => change(b.key, p)} onMove={(d) => move(i, d)} onRemove={() => remove(b.key)} />
      ))}
      {missing.length ? <Chips options={missing.map((m) => ({ value: m.key, label: `+ ${m.label}` }))} value={undefined} onChange={(k) => add(k, missing.find((m) => m.key === k)!.label)} /> : null}
      <View className="flex-row gap-2">
        <View className="flex-1">
          <TextField value={custom} onChangeText={setCustom} placeholder="Otra cubeta" label="Nombre de la cubeta nueva" />
        </View>
        <PrimaryButton
          label="Agregar"
          tone="plain"
          disabled={!custom.trim()}
          onPress={() => {
            add(bucketKeyFrom(custom), custom.trim());
            setCustom('');
          }}
        />
      </View>
      {total > 100 ? <Text className="text-sm text-red-700 dark:text-red-400">Los porcentajes suman {total}%: bájalos a 100% o menos.</Text> : null}
      <PrimaryButton label="Guardar cubetas" disabled={total > 100} onPress={() => mutate((r) => r.saveBuckets(list, budget.fixedCoversCommitments)).then(() => Alert.alert('Listo', 'Cubetas guardadas.'))} />
    </Card>
  );
}

/** RF-22: categoría nueva con ícono, color y cubeta opcional. */
function NewCategory() {
  const buckets = useFinance((f) => f.state.budget.buckets).filter((b) => !BASE.has(b.key));
  const mutate = useFinance((f) => f.mutate);
  const colors = usePalette();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CategoryKind>('variable');
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [icon, setIcon] = useState(CATEGORY_ICONS[0]);
  const [bucketKey, setBucketKey] = useState('auto');

  const save = async () => {
    if (!name.trim()) return;
    await mutate((r) => r.addCategory({ name: name.trim(), kind, color, icon, bucketKey: bucketKey === 'auto' ? undefined : bucketKey }));
    setName('');
  };

  return (
    <Card className="gap-3">
      <CardTitle>Nueva categoría</CardTitle>
      <Field label="Nombre">
        <TextField value={name} onChangeText={setName} placeholder="Mascotas" label="Nombre de la categoría" />
      </Field>
      <Segmented
        options={[
          { value: 'variable', label: 'Variable (Libre)' },
          { value: 'fixed', label: 'Fija' },
        ]}
        value={kind}
        onChange={setKind}
      />
      <View className="flex-row flex-wrap gap-2">
        {CATEGORY_ICONS.map((i) => (
          <Pressable key={i} onPress={() => setIcon(i)} accessibilityRole="radio" accessibilityState={{ selected: i === icon }} accessibilityLabel={`Ícono ${i.split('.')[0]}`} className={`h-10 w-10 items-center justify-center rounded-full ${i === icon ? 'bg-brand' : 'bg-slate-100 dark:bg-slate-800'}`}>
            <SymbolView name={i as SFSymbol} tintColor={i === icon ? '#fff' : colors.text} size={18} />
          </Pressable>
        ))}
      </View>
      <View className="flex-row flex-wrap gap-2">
        {CATEGORY_COLORS.map((c) => (
          <Pressable key={c} onPress={() => setColor(c)} accessibilityRole="radio" accessibilityState={{ selected: c === color }} accessibilityLabel={`Color ${c}`} className={`h-8 w-8 rounded-full ${c === color ? 'border-4 border-slate-300' : ''}`} style={{ backgroundColor: c }} />
        ))}
      </View>
      {buckets.length ? <Chips options={[{ value: 'auto', label: 'Cubeta automática' }, ...buckets.map((b) => ({ value: b.key, label: b.label }))]} value={bucketKey} onChange={setBucketKey} /> : null}
      <PrimaryButton label="Crear categoría" tone="plain" disabled={!name.trim()} onPress={save} />
    </Card>
  );
}

function categoryMenu(c: Category, toggle: () => void) {
  Alert.alert(c.name, c.hidden ? 'Está oculta: no aparece al capturar, pero su historial se conserva.' : 'Si la ocultas, deja de aparecer al capturar y su historial se conserva.', [
    { text: c.hidden ? 'Mostrar' : 'Ocultar', onPress: toggle },
    { text: 'Cancelar', style: 'cancel' },
  ]);
}

/** FM-20: categorías propias y cubetas extra. */
export default function CategoriesScreen() {
  const categories = useFinance((f) => f.state.categories);
  const buckets = useFinance((f) => f.state.budget.buckets);
  const mutate = useFinance((f) => f.mutate);
  const colors = usePalette();
  return (
    <FormScreen>
      <BucketsEditor />
      <NewCategory />
      <Card className="gap-2">
        <CardTitle>Categorías</CardTitle>
        {categories.map((c) => (
          <Pressable key={c.id} onPress={() => categoryMenu(c, () => mutate((r) => r.updateCategory(c.id, { hidden: !c.hidden })))} accessibilityRole="button"
            accessibilityLabel={`${c.name}${c.hidden ? ', oculta' : ''}`}
            className={`flex-row items-center gap-3 py-1 ${c.hidden ? 'opacity-40' : ''}`}>
            <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: c.color }}>
              <SymbolView name={c.icon as SFSymbol} tintColor="#fff" size={16} fallback={<Text className="text-xs text-white">•</Text>} />
            </View>
            <Text className="flex-1 text-base text-slate-900 dark:text-slate-50">{c.name}</Text>
            <Text className="text-xs text-slate-500 dark:text-slate-400">
              {c.hidden ? 'Oculta' : (buckets.find((b) => b.key === c.bucketKey)?.label ?? (c.kind === 'fixed' ? 'Fijos' : 'Libre'))}
            </Text>
            <SymbolView name="chevron.right" tintColor={colors.muted} size={12} />
          </Pressable>
        ))}
      </Card>
    </FormScreen>
  );
}
