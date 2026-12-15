import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({
  root: 'src',
  plugins: [vue(), viteSingleFile()],
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022' }
})
