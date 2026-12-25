import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Cache the cloud client and 3D libraries independently of the changing game assets.
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [
        {name:'supabase',test:/node_modules[\\/]@supabase[\\/]/},
        {name:'three-core',test:/three[\\/]build[\\/]three\.core\.js$/},
        {name:'three-webgl',test:/three[\\/]build[\\/]three\.module\.js$/},
      ] } },
    },
  },
})
