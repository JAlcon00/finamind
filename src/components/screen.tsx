import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function Screen({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-[#f2f2f7] dark:bg-black">
      <ScrollView contentContainerClassName="px-4 pb-32 gap-4" contentInsetAdjustmentBehavior="automatic">
        <View className="flex-row items-start justify-between pt-2">
          <View className="flex-1">
            <Text accessibilityRole="header" className="text-3xl font-bold text-slate-900 dark:text-slate-50">{title}</Text>
            {subtitle ? <Text className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</Text> : null}
          </View>
          {action}
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <View className={`rounded-2xl bg-white p-4 dark:bg-[#1c1c1e] ${className}`}>{children}</View>;
}

export function CardTitle({ children }: { children: ReactNode }) {
  return <Text accessibilityRole="header" className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{children}</Text>;
}

export function EmptyState({ icon, title, detail }: { icon: ReactNode; title: string; detail: string }) {
  return (
    <Card className="items-center gap-2 py-10">
      {icon}
      <Text className="text-base font-semibold text-slate-900 dark:text-slate-50">{title}</Text>
      <Text className="text-center text-sm text-slate-500 dark:text-slate-400">{detail}</Text>
    </Card>
  );
}
