# Google Play Store — LotoLab

> Este checklist contém templates antigos abaixo. Para a ficha atual e as declarações de monetização, use [marketing/ficha-google-play.md](../../marketing/ficha-google-play.md) e [PLAY_STORE_COMPLIANCE.md](./PLAY_STORE_COMPLIANCE.md). Não copie textos legados com a marca Meu Volante PRO ou instruções de cobrança.

## ✅ Readiness Checklist

### Phase 1: Technical Setup (COMPLETED ✅)

- [x] Progressive Web App (PWA) fully functional
- [x] Manifest.json configured with all required fields
- [x] Service Worker implemented (offline support)
- [x] HTTPS enabled (GitHub Pages)
- [x] Icons provided (192px, 512px)
- [x] Responsive design (tested on mobile)
- [x] Performance optimized (Lighthouse 80+)

### Phase 2: Compliance & Legal (COMPLETED ✅)

- [x] Terms of Use (Termos de Uso)
- [x] Privacy Policy (Política de Privacidade)
- [x] LGPD Compliance (Lei Geral de Proteção de Dados)
- [x] Age Restriction (+18) on home
- [x] Disclaimer about gambling responsibility
- [x] No personal financial data stored
- [x] Data export feature (LGPD Art. 18)
- [x] Account deletion (LGPD Art. 18)

### Phase 3: Monetization (CURRENTLY FREE)

- [x] All user-facing features available without paid plans or trial limits
- [x] Purchase and paywall entry points removed from the app
- [ ] Choose and integrate an ad solution compatible with the hosted PWA/TWA
- [ ] Update privacy disclosures, Data safety and the Play Console ads declaration after ads ship

### Phase 4: Security (COMPLETED ✅)

- [x] Admin authentication with JWT role check
- [x] User data isolated by Supabase RLS
- [x] No hardcoded secrets in frontend
- [x] Environment variables for sensitive config
- [x] HTTPS for all API calls

### Phase 5: Android-Specific (IN PROGRESS 🔄)

- [x] assetlinks.json created (.well-known/assetlinks.json)
- [x] Trusted Web Activity (TWA) project exists
- [x] App signing key exists locally
- [ ] Verify Digital Asset Links on the production domain
- [ ] Build and test the updated v11 (`2.5.0`) AAB without Play Billing
- [ ] Device testing on Android 9+

**Publicação:** não reutilizar o AAB v10 como v11; ele foi gerado com Play Billing. O diretório `android/` está ignorado pelo Git e contém arquivos sensíveis. As alterações locais de versão e remoção do Billing ainda precisam ser preservadas de forma segura antes de gerar o AAB; não adicionar keystore, credenciais ou arquivos de serviço ao repositório.

### Phase 6: Update the existing Play Store app

- [x] Keep the existing app listing and package `br.dev.pd.meuvolante`; do not create a second listing
- [ ] Confirm access to the existing Play Console app and its signing configuration
- [ ] Review the existing store listing and disclosures only if the product changes
- [ ] Build and test the updated AAB with the existing package and signing setup
- [ ] Confirm free pricing and intended distribution
- [ ] Upload the update to the existing listing and submit it for review

---

## 🔗 Trusted Web Activity (TWA) Setup

TWA allows your PWA to run as a native Android app without needing Google Play approval for web content.

### How it works:
1. User downloads app from Play Store
2. App opens your website (`https://loterias.pd.dev.br/`)
3. Website runs in a full-screen browser-backed activity (no browser UI)
4. All features work as PWA (offline, install, push notifications)

### Files needed:
- `assetlinks.json` ✅ (already created in `.well-known/`)
- TWA Builder project (GitHub/Android Studio)
- App signing certificate

---

## 📋 Play Store Listing Template

### App Title
```
Meu Volante PRO - Análise & Conferência
```

### Short Description
```
Analise combinações, organize bolões e confira seus bilhetes de Mega-Sena e Lotofácil com ferramenta estatística profissional.
```

### Full Description
```
MEU VOLANTE PRO - A Telemetria da Ciência a Favor do Seu Jogo

Organize seus bilhetes, monte seu próximo jogo com clareza e acompanhe resultados em um só lugar.

✨ RECURSOS PRINCIPAIS:
🎯 Gerador de palpites com análise combinatória
📊 6 Testes Orbitais (Paridade, Sequência, Entropia, Qui-Quadrado, etc)
📐 Fechamentos C(n,k) com cálculo de cobertura
💼 Gestão profissional de bolões
🔥 Mapa de Calor com frequência histórica
☁️ Sincronização em nuvem (Carteira)

💡 SEM PROMESSAS FÁCEIS
Não garantimos ganhos. Jogos de azar são eventos aleatórios. 
A oferece matemática, probabilidade e análise estatística.

📱 FUNCIONA OFFLINE
- Teste grátis (1 palpite + 2 testes)
- Plano Mensal: R$ 29,90
- Plano Anual: R$ 197 (45% OFF)
- Plano Avulso: R$ 5,90

✅ SEGURANÇA & PRIVACIDADE
- Criptografia TLS 1.3 (HTTPS)
- Conformidade LGPD (Lei Geral de Proteção de Dados)
- Sem anúncios invasivos
- Dados exportáveis a qualquer momento
- Direito ao esquecimento (delete account)

🎮 +18 ANOS
Menores de 18 anos não podem usar esta aplicação.
Aposte com responsabilidade. Jogo é diversão, não ganho.

Desenvolvido com rigor matemático e ética clara.
```

### Screenshots (5 required)
1. Home screen with generator
2. Analysis with heatmap
3. Portfolio management
4. Syndicate tool
5. Admin dashboard (if monetization feature)

### Content Rating
- **Category**: Gambling/Lottery Simulation
- **Age**: 18+ ONLY
- **Note**: Educational/Analytical (no real money transactions)

### Pricing
- Free to use; the current version contains no ads
- Do not create or advertise new in-app purchases
- Revisit the Play Console ads declaration only when an ad-supported build is ready

---

## 🔑 Digital Asset Links

### Verify assetlinks.json:
```bash
# After uploading to production
https://loterias.pd.dev.br/.well-known/assetlinks.json
```

### Android verification:
```bash
adb shell am start -a android.intent.action.VIEW \
  -d "https://loterias.pd.dev.br/" \
  br.dev.pd.meuvolante
```

---

## 📦 APK/Bundle Generation

### Using Android Studio TWA:
1. Fork [android/app-toolkit](https://github.com/GoogleChromeLabs/bubblewrap)
2. Configure with your domain
3. Generate signed APK
4. Upload to Play Console

### Using Bubblewrap (CLI):
```bash
npm install -g @bubblewrap/cli
bubblewrap init --domain loterias.pd.dev.br \
  --package br.dev.pd.meuvolante
bubblewrap build
```

---

## 🧪 Testing Checklist (Before Submission)

### Functionality
- [ ] App opens website in full-screen
- [ ] Bottom navigation works
- [ ] Upgrade modal appears
- [ ] Payment simulation flows
- [ ] Admin panel accessible (with ?admin=true)
- [ ] All pages responsive

### Offline
- [ ] Service Worker caches assets
- [ ] App works without internet
- [ ] Sync resumes when online

### Compliance
- [ ] +18 age verification works
- [ ] Terms visible and accepted
- [ ] Privacy policy readable
- [ ] LGPD delete account works
- [ ] Data export works

### Performance
- [ ] Lighthouse score > 80
- [ ] Load time < 3 seconds
- [ ] No console errors
- [ ] Smooth animations

### Security
- [ ] HTTPS enforced
- [ ] No auth tokens in localStorage (use sessionStorage)
- [ ] RLS rules tested
- [ ] Admin access restricted

---

## 📞 Support & Resources

### Official Docs
- [Google Play Developer Guide](https://developer.android.com/distribute)
- [Trusted Web Activity Guide](https://developers.google.com/web/android/trusted-web-activity)
- [App Store Optimization](https://developers.google.com/android/play/app-store-optimization)

### Tools
- [Play Console](https://play.google.com/console)
- [Lighthouse](https://web.dev/lighthouse/)
- [Android Studio](https://developer.android.com/studio)

---

## 🎯 Timeline

| Phase | Task | Effort | Timeline |
|-------|------|--------|----------|
| 1 | Technical readiness | 2h | ✅ Done |
| 2 | Compliance & legal | 3h | ✅ Done |
| 3 | Monetization setup | 4h | ✅ Done |
| 4 | Security review | 2h | ✅ Done |
| 5 | Android-specific | 3h | 🔄 In progress |
| 6 | Play Store submission | 2h | ⏳ Next week |

**Estimated Go-Live:** 1-2 weeks after submission to Play Store

---

## ⚠️ Important Notes

1. **Gambling Regulations**: Brazil has specific laws about lottery apps. 
   - Consult with a legal expert before going live
   - Our disclaimer covers educational use
   - We do NOT accept real money or handle transactions

2. **Google Play Policies**:
   - No promotion of gambling
   - Clear disclosure of odds (not applicable for us - no gambling)
   - Age restrictions enforced
   - Transparent pricing

3. **Monetization**:
   - The current product is free; do not create subscriptions, SKUs, or in-app purchases.
   - Ads are not integrated yet. Update the Play Console declaration only after an ad-supported build is tested and published.

4. **Testing**:
   - Test on real Android devices (not just emulator)
   - Test on iOS via TestFlight if expanding to Apple App Store
   - Test offline functionality thoroughly

---

**Status:** Ready for Phase 5 Android setup ✅  
**Next Step:** Generate app signing key and test APK

🎯 Let's ship this!
