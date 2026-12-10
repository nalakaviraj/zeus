import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTypeScript from 'eslint-config-next/typescript'

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  globalIgnores([
    '.next/**',
    '.npm-cache/**',
    '.zeus-data/**',
    'node_modules/**',
    'coverage/**',
    'next-env.d.ts',
  ]),
  {
    files: ['src/app/**/*.{ts,tsx}', 'src/site/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/lib/db/**',
                '@/lib/zeus/data/**',
                '**/db/**',
                '@/lib/identity/db',
                '**/identity/db',
              ],
              message:
                'Entry points and UI must use a domain service, not database code.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/lib/zeus/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/site/**',
                '@/modules/**',
                '**/site/**',
                '**/modules/**',
              ],
              message:
                'Core CMS services must not depend on site or optional-module code.',
            },
          ],
        },
      ],
    },
  },
])
