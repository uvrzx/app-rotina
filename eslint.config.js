import hooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['out', 'dist', 'dist-web', 'src/renderer/public', 'test-results', 'playwright-report'] },
  ...tseslint.configs.recommendedTypeChecked,
  { languageOptions: { parserOptions: { projectService: { allowDefaultProject: ['eslint.config.js'] }, tsconfigRootDir: import.meta.dirname } } },
  hooks.configs.flat.recommended,
  { files: ['*.js'], ...tseslint.configs.disableTypeChecked },
);
