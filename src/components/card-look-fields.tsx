import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';
import { Text } from '@/components/text';

import { CARD_DESIGNS, CARD_NETWORKS, LABEL_MAX, LABEL_SUGGESTIONS, cleanLast4, type CardKind, type CardLook, type CardNetwork } from '@/domain';
import { haptic } from '@/services/haptics';
import { usePalette } from '@/theme/use-theme-sync';

import { Chips, Field, TextField } from './form';
import { Icon } from './icon';
import { PaymentCard } from './payment-card';
import { PressableScale } from './pressable-scale';

/** Lo que se edita en el formulario: textos crudos para que el usuario escriba libre. */
export interface CardLookDraft {
  name: string;
  label: string;
  last4: string;
  network?: CardNetwork;
  design: string;
}

export const emptyLookDraft = (design = CARD_DESIGNS[0].key): CardLookDraft => ({ name: '', label: '', last4: '', design });

export const lookDraftFrom = (c: CardLook & { name: string }, fallbackDesign: string): CardLookDraft => ({
  name: c.name,
  label: c.label ?? '',
  last4: c.last4 ?? '',
  network: c.network,
  design: c.design ?? fallbackDesign,
});

/** Selector de diseño: muestras con el degradado real, una por color. */
function DesignPicker({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  const colors = usePalette();
  return (
    <View className="flex-row flex-wrap gap-3" accessibilityRole="radiogroup">
      {CARD_DESIGNS.map((d) => {
        const selected = d.key === value;
        return (
          <PressableScale
            key={d.key}
            scaleTo={0.9}
            onPress={() => {
              if (!selected) haptic.select();
              onChange(d.key);
            }}
            accessibilityRole="radio"
            accessibilityLabel={d.name}
            accessibilityState={{ selected }}
            hitSlop={4}
            style={{ borderRadius: 12, padding: 3, borderWidth: 2, borderColor: selected ? colors.brand : 'transparent' }}>
            <LinearGradient
              colors={d.gradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ width: 52, height: 33, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}>
              {selected ? <Icon name="checkmark.circle.fill" size={18} color={d.ink} /> : null}
            </LinearGradient>
          </PressableScale>
        );
      })}
    </View>
  );
}

/**
 * Campos para que una tarjeta (crédito o débito) se vea como la física, con vista previa en vivo:
 * nombre, etiqueta, últimos 4, red y diseño.
 */
export function CardLookFields({
  previewId,
  kind,
  value,
  onChange,
  namePlaceholder = 'BBVA Azul',
}: {
  previewId: string;
  kind: CardKind;
  value: CardLookDraft;
  onChange: (v: CardLookDraft) => void;
  namePlaceholder?: string;
}) {
  const set = (patch: Partial<CardLookDraft>) => onChange({ ...value, ...patch });
  const label = value.label.trim();
  return (
    <View className="gap-4">
      <View className="px-2 pb-1 pt-1">
        <PaymentCard
          id={previewId}
          kind={kind}
          name={value.name.trim() || namePlaceholder}
          label={label || undefined}
          last4={value.last4.length === 4 ? value.last4 : undefined}
          network={value.network}
          design={value.design}
        />
        <Text className="mt-2 text-center text-xs text-ink2 dark:text-ink2-dark" accessibilityElementsHidden importantForAccessibility="no">
          Vista previa
        </Text>
      </View>
      <Field label="Nombre">
        <TextField value={value.name} onChangeText={(name) => set({ name })} placeholder={namePlaceholder} label="Nombre de la tarjeta" maxLength={30} />
      </Field>
      <Field label="Etiqueta (opcional)" hint="Para qué la usas. Se ve en la tarjeta.">
        <TextField value={value.label} onChangeText={(t) => set({ label: t })} placeholder="Nómina" label="Etiqueta de la tarjeta, opcional" maxLength={LABEL_MAX} />
        <Chips
          options={LABEL_SUGGESTIONS.map((s) => ({ value: s, label: s }))}
          value={LABEL_SUGGESTIONS.includes(label) ? label : undefined}
          onChange={(s) => set({ label: s === label ? '' : s })}
        />
      </Field>
      <Field label="Últimos 4 dígitos (opcional)" hint="Nunca pedimos el número completo.">
        <TextField
          value={value.last4}
          onChangeText={(t) => set({ last4: cleanLast4(t) })}
          placeholder="1234"
          keyboardType="number-pad"
          label="Últimos 4 dígitos, opcional"
          maxLength={4}
        />
      </Field>
      <Field label="Red (opcional)">
        <Chips options={CARD_NETWORKS} value={value.network} onChange={(n) => set({ network: n === value.network ? undefined : n })} />
      </Field>
      <Field label="Color">
        <DesignPicker value={value.design} onChange={(design) => set({ design })} />
      </Field>
    </View>
  );
}
