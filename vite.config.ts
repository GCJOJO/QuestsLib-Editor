import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'

// Dossier du mod QuestsLib, pour `bun run build:mod`
const modDir = process.env.QUESTSLIB_DIR ?? '../MCMods/QuestsLib'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: mode === 'mod' ? '/' : '/QuestsLib-Editor/',
  // Les 75 Mo de rendus ne servent qu'au site : dans le mod, le jeu dessine les icônes.
  publicDir: mode === 'mod' ? false : 'public',
  build: mode === 'mod'
    ? { outDir: `${modDir}/common/src/main/resources/questslib_editor`, emptyOutDir: true }
    : {},
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] })
  ],
}))
