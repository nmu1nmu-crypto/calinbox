const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
module.exports = defineConfig([expo, { ignores: ['dist/*', 'supabase/functions/*'], rules: { // Used on purpose where a screen follows a link, a sheet opening or saved data.
    'react-hooks/set-state-in-effect': 'off', 'react/no-unescaped-entities': 'off' } }]);
