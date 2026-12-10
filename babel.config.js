module.exports = function (api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
    // Permite importar las migraciones .sql que genera drizzle-kit y los textos legales de docs/ (.md).
    plugins: [['inline-import', { extensions: ['.sql', '.md'] }]],
  };
};
