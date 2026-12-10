import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { usePalette } from '@/theme/use-theme-sync';

import { parseMarkdown, plainText, toLegalDocument, type Block, type Span } from './markdown';

function Spans({ spans }: { spans: Span[] }) {
  return spans.map((s, i) =>
    s.bold ? (
      <Text key={i} className="font-semibold text-ink dark:text-ink-dark">
        {s.text}
      </Text>
    ) : (
      s.text
    ),
  );
}

const BODY = 'text-base leading-6 text-ink2 dark:text-ink2-dark';

function LegalBlock({ block }: { block: Block }) {
  switch (block.kind) {
    case 'bullet':
      return (
        <View className="flex-row gap-3" accessible accessibilityLabel={plainText(block.spans)}>
          {/* Punto alineado con la primera línea (leading-6 = 24). */}
          <View className="h-6 justify-center">
            <View className="h-1.5 w-1.5 rounded-full bg-lime-text dark:bg-lime-text-dark" />
          </View>
          <Text className={`flex-1 ${BODY}`}>
            <Spans spans={block.spans} />
          </Text>
        </View>
      );
    case 'number':
      return (
        <View className="flex-row gap-3" accessible accessibilityLabel={`${block.n}. ${plainText(block.spans)}`}>
          <View className="mt-0.5 h-5 w-5 items-center justify-center rounded-full bg-brand-soft dark:bg-brand-soft-dark">
            <Text className="text-xs font-bold text-lime-text dark:text-lime-text-dark">{block.n}</Text>
          </View>
          <Text className={`flex-1 ${BODY}`}>
            <Spans spans={block.spans} />
          </Text>
        </View>
      );
    default:
      return (
        <Text className={BODY}>
          <Spans spans={block.spans} />
        </Text>
      );
  }
}

/**
 * Muestra un documento de docs/ (Términos o Aviso de privacidad) con la identidad de la app:
 * encabezado con la fecha, introducción y una tarjeta por sección, numerada.
 */
export function LegalText({ source }: { source: string }) {
  const colors = usePalette();
  const doc = toLegalDocument(parseMarkdown(source));
  return (
    <View className="gap-4">
      <View className="gap-3 px-1 pt-1">
        <View className="h-12 w-12 items-center justify-center rounded-[14px] bg-brand">
          <Icon name="doc.text.fill" size={24} color={colors.onBrand} />
        </View>
        <Text accessibilityRole="header" className="text-[28px] font-bold leading-9 text-ink dark:text-ink-dark">
          <Spans spans={doc.title} />
        </Text>
        {doc.updated ? (
          <View className="self-start rounded-full bg-brand-soft px-3 py-1 dark:bg-brand-soft-dark">
            <Text className="text-[13px] font-medium text-lime-text dark:text-lime-text-dark">Actualizado el {doc.updated}</Text>
          </View>
        ) : null}
        {doc.intro.map((b, i) => (
          <LegalBlock key={i} block={b} />
        ))}
      </View>
      {doc.sections.map((sec, i) => (
        <View key={i} className="gap-3 rounded-2xl bg-card p-4 dark:bg-card-dark">
          <View className="flex-row items-center gap-3">
            <View className="h-7 w-7 items-center justify-center rounded-full bg-brand">
              <Text className="text-sm font-bold text-on-brand dark:text-on-brand-dark">{i + 1}</Text>
            </View>
            <Text accessibilityRole="header" className="flex-1 text-lg font-semibold leading-6 text-ink dark:text-ink-dark">
              <Spans spans={sec.heading} />
            </Text>
          </View>
          <View className="gap-2.5">
            {sec.blocks.map((b, j) => (
              <LegalBlock key={j} block={b} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}
