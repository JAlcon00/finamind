import { AccessibilityInfo } from 'react-native';

/** FM-25 (WCAG 4.1.3): avisa a VoiceOver el resultado de una acción que no cambia de pantalla por sí sola. */
export function announce(message: string): void {
  AccessibilityInfo.announceForAccessibility(message);
}
