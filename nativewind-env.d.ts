/// <reference types="nativewind/types" />

// Hojas de estilo que procesa NativeWind.
declare module '*.css';

// Documentos de docs/ empaquetados como texto (babel inline-import): Términos y Aviso de privacidad.
declare module '*.md' {
  const text: string;
  export default text;
}
