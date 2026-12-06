import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Under "npm run dev" körs bara React-koden – PHP-filerna (upload.php,
// billetto-fetch.php, nortic-fetch.php m.fl.) finns inte där. Den här
// proxyn skickar vidare anrop till dem till en lokal PHP-server på port
// 8099 (starta med: php -S localhost:8099 -t public), så man kan testa
// Billetto/Nortic-hämtningen lokalt utan att ladda upp till one.com.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    proxy: {
      '^/(upload|sendmail|kontakt|billetto-fetch|nortic-fetch)\\.php': {
        target: 'http://localhost:8099',
        changeOrigin: true,
      },
    },
  },
})
