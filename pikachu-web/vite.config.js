import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Cache the geometry library independently of the lazy-loaded character designs.
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [
        {name:'three-core',test:/three[\\/]build[\\/]three\.core\.js$/},
        {name:'three-webgl',test:/three[\\/]build[\\/]three\.module\.js$/},
      ] } },
    },
  },
})
