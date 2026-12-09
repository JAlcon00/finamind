import { Icon } from '@/components/icon';
import { toIconName } from '@/theme/icons';
import { useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';
import { Text } from '@/components/text';

import { Chips, Field, FormScreen, PrimaryButton, Segmented, TextField } from '@/components/form';
import { Card, CardTitle } from '@/components/screen';
import { SortableList } from '@/components/sortable-list';
import { bucketKeyFrom, bucketsDemand, CATEGORY_COLORS, FREE_LABEL, CATEGORY_ICONS, SUGGESTED_BUCKETS, type BucketConfig, type Category, type CategoryKind } from '@/domain';
import { FixedBucketFields } from '@/features/budget/fixed-bucket-fields';
import { Stepper } from '@/features/onboarding/shared';
import { useCurrentPeriod } from '@/hooks/use-period';
import { confirm } from '@/services/confirm';
import { useFinance } from '@/state/finance-store';
import { usePalette } from '@/theme/use-theme-sync';

const BASE = new Set(['fixed', 'savings']);

function BucketRow({
  b,
  onChange,
  onReplace,
  onRemove,
}: {
  b: BucketConfig;
  onChange: (p: Partial<BucketConfig>) => void;
  onReplace: (b: BucketConfig) => void;
  onRemove: () => void;
}) {
  const { budget, state } = useCurrentPeriod();
  return (
    <View className="mb-2 gap-2 rounded-2xl bg-canvas p-3 dark:bg-fill-dark">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <View className="h-6 min-w-6 items-center justify-center rounded-full bg-brand dark:bg-brand-dark px-1.5">
            <Text className="text-xs font-bold text-on-brand dark:text-on-brand-dark">{b.priority}</Text>
          </View>
          <Text className="text-base font-medium text-ink dark:text-ink-dark">{b.label}</Text>
        </View>
        {b.key !== 'fixed' ? <Switch value={b.enabled} onValueChange={(enabled) => onChange({ enabled })} accessibilityLabel={`${b.label} encendido`} /> : null}
      </View>
      {b.key === 'fixed' ? (
        <FixedBucketFields bucket={b} onChange={onReplace} incomeCents={budget.incomeCents} commitmentsCents={budget.fixedCommitmentsCents} period={state.settings.period} />
      ) : b.enabled ? (
        <Stepper value={b.pct} onChange={(pct) => onChange({ pct })} min={0} max={100} step={5} suffix="%" label={`Porcentaje de ${b.label}`} />
      ) : null}
      {!BASE.has(b.key) ? (
        <Pressable onPress={onRemove} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Quitar el apartado ${b.label}`}>
          <Text className="text-sm text-danger dark:text-danger-dark">Quitar apartado</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function renumber(list: BucketConfig[]): BucketConfig[] {
  return list.map((b, i) => ({ ...b, priority: i + 1 }));
}

/** RF-32: apartados (cubetas) con %, orden y extras sugeridos. "Para gastar" siempre es el residual. */
function BucketsEditor() {
  const budget = useFinance((f) => f.state.budget);
  const mutate = useFinance((f) => f.mutate);
  const [list, setList] = useState(() => renumber([...budget.buckets].sort((a, b) => a.priority - b.priority)));
  const [custom, setCustom] = useState('');
  const income = useCurrentPeriod().budget.incomeCents;
  const demand = bucketsDemand(list, income);
  const total = Math.round(demand.pct);
  const missing = SUGGESTED_BUCKETS.filter((s) => !list.some((b) => b.key === s.key));

  const change = (key: string, p: Partial<BucketConfig>) => setList((l) => l.map((b) => (b.key === key ? { ...b, ...p } : b)));
  const replace = (next: BucketConfig) => setList((l) => l.map((b) => (b.key === next.key ? { ...next, priority: b.priority } : b)));
  const reorder = (keys: string[]) => setList((l) => renumber(keys.map((k) => l.find((b) => b.key === k)!).filter(Boolean)));
  const add = (key: string, label: string) =>
    key && setList((l) => (l.some((b) => b.key === key) ? l : renumber([...l, { key, label, pct: 5, priority: l.length + 1, enabled: true }])));
  const remove = async (key: string) => {
    const label = list.find((b) => b.key === key)?.label ?? key;
    const ok = await confirm({
      title: `¿Quitar el apartado ${label}?`,
      message: `Su porcentaje pasa a “${FREE_LABEL}”. Sus categorías vuelven a donde estaban y tus movimientos se conservan.`,
      confirmLabel: 'Quitar',
      destructive: true,
    });
    if (!ok) return;
    setList((l) => renumber(l.filter((b) => b.key !== key)));
    await mutate((r) => r.removeBucket(key));
  };

  return (
    <Card className="gap-3">
      <CardTitle>
        Cómo divides tu dinero · “{FREE_LABEL}” recibe el {Math.max(0, 100 - total)}% que sobra
      </CardTitle>
      <Text className="-mt-2 text-[13px] text-ink2 dark:text-ink2-dark">
        Cada vez que te pagan, el dinero llena primero el apartado de arriba y luego los de abajo. Mantén presionado uno y arrástralo para cambiar el orden.
      </Text>
      <SortableList
        data={list}
        keyOf={(b) => b.key}
        labelOf={(b) => b.label}
        onReorder={reorder}
        renderItem={(b) => <BucketRow b={b} onChange={(p) => change(b.key, p)} onReplace={replace} onRemove={() => remove(b.key)} />}
      />
      {missing.length ? (
        <Chips options={missing.map((m) => ({ value: m.key, label: `+ ${m.label}` }))} value={undefined} onChange={(k) => add(k, missing.find((m) => m.key === k)!.label)} />
      ) : null}
      <View className="flex-row gap-2">
        <View className="flex-1">
          <TextField value={custom} onChangeText={setCustom} placeholder="Otro apartado" label="Nombre del apartado nuevo" />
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
      {demand.over ? <Text className="text-sm text-danger dark:text-danger-dark">Tus apartados suman {total}% de lo que ganas: bájalos a 100% o menos.</Text> : null}
      <PrimaryButton
        label="Guardar apartados"
        disabled={demand.over}
        onPress={async () => {
          const ok = await confirm({ title: '¿Guardar apartados?', message: 'Tu dinero se dividirá así desde ahora.', confirmLabel: 'Guardar' });
          if (!ok) return;
          await mutate((r) => r.saveBuckets(list, budget.fixedCoversCommitments));
          Alert.alert('Listo', 'Apartados guardados.');
        }}
      />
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
    if (!(await confirm({ title: `¿Crear la categoría ${name.trim()}?`, message: 'Aparecerá al capturar movimientos.', confirmLabel: 'Crear' }))) return;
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
          { value: 'variable', label: 'Del día a día' },
          { value: 'fixed', label: 'Pago fijo' },
        ]}
        value={kind}
        onChange={setKind}
      />
      <View className="flex-row flex-wrap gap-2">
        {CATEGORY_ICONS.map((i) => (
          <Pressable
            key={i}
            onPress={() => setIcon(i)}
            accessibilityRole="radio"
            accessibilityState={{ selected: i === icon }}
            accessibilityLabel={`Ícono ${i.split('.')[0]}`}
            className={`h-10 w-10 items-center justify-center rounded-full ${i === icon ? 'bg-brand dark:bg-brand-dark' : 'bg-fill dark:bg-fill-dark'}`}>
            <Icon name={toIconName(i)} color={i === icon ? colors.onBrand : colors.text} size={18} />
          </Pressable>
        ))}
      </View>
      <View className="flex-row flex-wrap gap-2">
        {CATEGORY_COLORS.map((c) => (
          <Pressable
            key={c}
            onPress={() => setColor(c)}
            accessibilityRole="radio"
            accessibilityState={{ selected: c === color }}
            accessibilityLabel={`Color ${c}`}
            className={`h-8 w-8 rounded-full ${c === color ? 'border-4 border-line dark:border-line-dark' : ''}`}
            style={{ backgroundColor: c }}
          />
        ))}
      </View>
      {buckets.length ? (
        <Chips options={[{ value: 'auto', label: 'Apartado automático' }, ...buckets.map((b) => ({ value: b.key, label: b.label }))]} value={bucketKey} onChange={setBucketKey} />
      ) : null}
      <PrimaryButton label="Crear categoría" tone="plain" disabled={!name.trim()} onPress={save} />
    </Card>
  );
}

function categoryMenu(c: Category, toggle: () => void) {
  Alert.alert(
    c.name,
    c.hidden ? 'Está oculta: no aparece al capturar, pero su historial se conserva.' : 'Si la ocultas, deja de aparecer al capturar y su historial se conserva.',
    [
      { text: c.hidden ? 'Mostrar' : 'Ocultar', onPress: toggle },
      { text: 'Cancelar', style: 'cancel' },
    ],
  );
}

/** FM-20: categorías propias y apartados extra. */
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
        <Text className="-mt-2 text-[13px] text-ink2 dark:text-ink2-dark">Este orden es el que ves al capturar. Mantén presionada una para moverla.</Text>
        <SortableList
          data={categories}
          keyOf={(c) => c.id}
          labelOf={(c) => c.name}
          onReorder={(ids) => mutate((r) => r.reorderCategories(ids))}
          renderItem={(c) => (
            <Pressable
              onPress={() => categoryMenu(c, () => mutate((r) => r.updateCategory(c.id, { hidden: !c.hidden })))}
              accessibilityRole="button"
              accessibilityLabel={`${c.name}${c.hidden ? ', oculta' : ''}`}
              className={`min-h-12 flex-row items-center gap-3 bg-card py-1.5 dark:bg-card-dark ${c.hidden ? 'opacity-40' : ''}`}>
              <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: c.color }}>
                <Icon name={toIconName(c.icon)} color="#fff" size={16} />
              </View>
              <Text className="flex-1 text-base text-ink dark:text-ink-dark">{c.name}</Text>
              <Text className="text-xs text-ink2 dark:text-ink2-dark">
                {c.hidden ? 'Oculta' : (buckets.find((b) => b.key === c.bucketKey)?.label ?? (c.kind === 'fixed' ? 'Pagos fijos' : FREE_LABEL))}
              </Text>
              <Icon name="chevron.right" color={colors.muted} size={12} />
            </Pressable>
          )}
        />
      </Card>
    </FormScreen>
  );
}
