const { defineConfig, globalIgnores } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
module.exports = defineConfig([globalIgnores(['dist/**', 'supabase/functions/**', 'ios/**', 'android/**']), expo, { rules: {
  // Used on purpose where a screen follows a link, a sheet opening or saved data.
  'react-hooks/set-state-in-effect': 'off', 'react/no-unescaped-entities': 'off' } }]);
