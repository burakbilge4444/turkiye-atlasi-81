import { defineConfig } from "astro/config";

// BASE: GitHub Pages yedeği için alt dizin (ör. /81-il/). AWS Amplify'da boş kalır.
export default defineConfig({
  base: process.env.BASE || "/",
  trailingSlash: "ignore",
  devToolbar: { enabled: false },
  // İl sayfaları üzerine gelince önceden yüklenir; haritadan geçişte bekleme olmaz
  prefetch: { prefetchAll: false, defaultStrategy: "hover" },
});
