import { View } from 'react-native';

import { Text } from '@/components/text';

import { parseMarkdown, plainText, type Block, type Span } from './markdown';

function Spans({ spans }: { spans: Span[] }) {
  return spans.map((s, i) =>
    s.bold ? (
      <Text key={i} className="font-semibold">
        {s.text}
      </Text>
    ) : (
      s.text
    ),
  );
}

function LegalBlock({ block }: { block: Block }) {
  switch (block.kind) {
    case 'title':
      return (
        <Text accessibilityRole="header" className="text-2xl font-bold text-ink dark:text-ink-dark">
          <Spans spans={block.spans} />
        </Text>
      );
    case 'heading':
      return (
        <Text accessibilityRole="header" className="mt-3 text-lg font-semibold text-ink dark:text-ink-dark">
          <Spans spans={block.spans} />
        </Text>
      );
    case 'bullet':
    case 'number':
      return (
        <View className="flex-row gap-2 pl-1" accessible accessibilityLabel={plainText(block.spans)}>
          <Text className="w-5 text-base text-ink2 dark:text-ink2-dark">{block.kind === 'number' ? `${block.n}.` : '•'}</Text>
          <Text className="flex-1 text-base leading-6 text-ink dark:text-ink-dark">
            <Spans spans={block.spans} />
          </Text>
        </View>
      );
    default:
      return (
        <Text className="text-base leading-6 text-ink dark:text-ink-dark">
          <Spans spans={block.spans} />
        </Text>
      );
  }
}

/** Muestra un documento de docs/ (Términos o Aviso de privacidad) con la tipografía de la app. */
export function LegalText({ source }: { source: string }) {
  return (
    <View className="gap-2">
      {parseMarkdown(source).map((b, i) => (
        <LegalBlock key={i} block={b} />
      ))}
    </View>
  );
}
