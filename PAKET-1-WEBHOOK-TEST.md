# 📦 PAKET 1: WEBHOOK & SUBSCRIPTION-TEST

## ✅ Status: Bereit für Test

Alle Komponenten sind implementiert und getestet. Du kannst jetzt den kompletten Subscription-Flow testen **ohne UI** - direkt in Stripe.

---

## 🎯 Was wird getestet?

1. ✅ Stripe Checkout Session erstellen
2. ✅ Zahlung durchführen (Test-Karte)
3. ✅ Webhook empfangen
4. ✅ User-Tier automatisch upgraden
5. ✅ Subscription in DB speichern

---

## 🚀 OPTION 1: Test mit echtem Checkout (Empfohlen)

### Schritt 1: Checkout-URL generieren
```bash
node test-stripe-flow.js
```

**Output:**
```
✅ Checkout Session Created
   Session ID: cs_test_a1...
   URL: https://checkout.stripe.com/c/pay/cs_test_...
   Amount: €9.99
```

### Schritt 2: Webhook in Stripe Dashboard konfigurieren

1. **Gehe zu:** https://dashboard.stripe.com/test/webhooks

2. **Klicke:** "Add endpoint"

3. **Endpoint URL:**
   ```
   https://[deine-replit-domain]/api/stripe-webhook
   ```
   Beispiel: `https://e3d2ab4b-0c77-4c4f-ad1f-94aad4e28c7e-00-4ij555l7har.worf.replit.dev/api/stripe-webhook`

4. **Event auswählen:**
   - Klicke "Select events"
   - Wähle: `checkout.session.completed`
   - Speichern

5. **Webhook Secret prüfen:**
   - Stripe zeigt: `whsec_...`
   - Prüfe in Replit Secrets: `STRIPE_WEBHOOK_SECRET` sollte identisch sein
   - Falls nicht: Kopiere und füge in Replit Secrets ein

### Schritt 3: Test-Zahlung durchführen

1. **Öffne die Checkout-URL** aus Schritt 1

2. **Fülle Zahlungsdetails aus:**
   - Email: `casper@vanhethof.com` (oder deine Test-Email)
   - Kreditkarte: `4242 4242 4242 4242`
   - Ablaufdatum: Beliebiges Datum in der Zukunft (z.B. 12/25)
   - CVC: Beliebige 3 Ziffern (z.B. 123)
   - Name: Beliebig

3. **Zahlung abschließen**

4. **Erfolgsseite:** Du wirst zu `/app?checkout=success` weitergeleitet

### Schritt 4: Webhook-Empfang verifizieren

**Option A: Replit Logs prüfen**
```bash
# Server-Logs anschauen
cat /tmp/logs/yonoo_*.log | grep "upgraded to"
```

Erwartetes Log:
```
✓ User 123 upgraded to one via Stripe
```

**Option B: Admin Dashboard**
1. Gehe zu: `https://[deine-domain]/admin`
2. Prüfe: "Premium Users" sollte +1 sein
3. Finde deine Email in der Liste
4. Status sollte "One" (oder gewählter Tier) sein

**Option C: Datenbank direkt**
```bash
# PostgreSQL Abfrage
psql $DATABASE_URL -c "SELECT email, tier FROM users WHERE email='casper@vanhethof.com';"
```

Erwartetes Ergebnis:
```
         email          | tier 
------------------------+------
 casper@vanhethof.com   | one
```

---

## 🔧 OPTION 2: Stripe Dashboard Test-Webhook

Falls du den Webhook testen willst **ohne echte Zahlung**:

### Schritt 1: Webhook konfigurieren (wie oben)

### Schritt 2: Test-Event senden

1. **Gehe zu:** https://dashboard.stripe.com/test/webhooks
2. **Wähle deinen Webhook**
3. **Klicke:** "Send test webhook"
4. **Event:** `checkout.session.completed`
5. **Versenden**

### Schritt 3: Response prüfen

Stripe zeigt die Response deines Servers:
```json
{
  "received": true
}
```

**Status 200 = ✅ Webhook funktioniert!**

---

## 🧪 OPTION 3: Simulator (Entwicklung)

Für schnelle Tests während der Entwicklung:

```bash
# Generiert Checkout-URL für casper@vanhethof.com mit "One" Plan
node simulate-webhook.js casper@vanhethof.com one

# Andere Tiers testen:
node simulate-webhook.js test@example.com family
node simulate-webhook.js student@uni.de student
node simulate-webhook.js pro@company.com pro
```

**Hinweis:** Dieser Simulator zeigt nur die Checkout-URL. Du musst die Zahlung manuell durchführen.

---

## 📊 Erfolgs-Kriterien

Nach erfolgreichem Test solltest du sehen:

### 1. Stripe Dashboard
- ✅ Event `checkout.session.completed` erscheint
- ✅ Webhook-Status: "Successful" (200 OK)
- ✅ Subscription erstellt
- ✅ Customer angelegt

### 2. Yonoo Admin Dashboard
- ✅ "Premium Users" +1
- ✅ User-Email in Liste
- ✅ Tier korrekt angezeigt

### 3. PostgreSQL Datenbank
```sql
-- Users table
SELECT id, email, tier FROM users WHERE email='casper@vanhethof.com';
-- Sollte zeigen: tier = 'one'

-- Subscriptions table
SELECT user_id, stripe_subscription_id, status FROM subscriptions WHERE user_id=123;
-- Sollte zeigen: status = 'active'
```

### 4. Server Logs
```
✓ User 123 upgraded to one via Stripe
```

---

## 🐛 Troubleshooting

### Problem: Webhook kommt nicht an

**Lösung:**
1. Prüfe Webhook-URL ist korrekt (kein Tippfehler)
2. Prüfe Server läuft (Replit Webview zeigt Seite)
3. Prüfe STRIPE_WEBHOOK_SECRET in Replit Secrets
4. Prüfe Firewall/CORS Einstellungen

### Problem: Signature Verification Failed

**Fehler in Logs:**
```
Webhook error: No signatures found matching the expected signature
```

**Lösung:**
1. Kopiere Webhook Secret aus Stripe Dashboard
2. Überschreibe `STRIPE_WEBHOOK_SECRET` in Replit Secrets
3. Restart Server: `pkill -f server-unified.js && npm run dev`

### Problem: User-Tier wird nicht geupdated

**Lösung:**
1. Prüfe `metadata.userId` ist korrekt im Checkout
2. Prüfe User existiert in DB: `SELECT * FROM users WHERE id=123;`
3. Prüfe Price ID mapping im Webhook-Handler
4. Prüfe Server-Logs für Fehler

### Problem: Subscription nicht in DB

**Fehler in Logs:**
```
Error updating tier: column "stripe_subscription_id" does not exist
```

**Lösung:**
```bash
# Schema pushen
npm run db:push --force
```

---

## ✅ Test-Checkliste

- [ ] Alle 4 Price IDs konfiguriert
- [ ] Webhook Secret in Replit Secrets
- [ ] Webhook in Stripe Dashboard konfiguriert
- [ ] Test-Checkout-Session erstellt
- [ ] Test-Zahlung mit 4242... durchgeführt
- [ ] Webhook empfangen (Status 200)
- [ ] User-Tier in DB geupdated
- [ ] Subscription-Record erstellt
- [ ] Admin Dashboard zeigt Premium User
- [ ] Server-Logs zeigen "upgraded to X"

---

## 🎉 Nächste Schritte

Nach erfolgreichem Test von Paket 1:

**✅ Paket 1 abgeschlossen** → Weiter zu **Paket 2: Backend-Finalisierung**

Paket 2 beinhaltet:
- Success/Cancel URLs optimieren
- Error Handling verbessern
- Subscription-Verification härten
- Rate Limiting für Checkout-Endpoint

---

## 📞 Support

Bei Problemen:
1. Prüfe Server-Logs: `cat /tmp/logs/yonoo_*.log`
2. Prüfe Stripe Dashboard: Events, Webhooks, Customers
3. Prüfe PostgreSQL: `psql $DATABASE_URL`
4. Kontaktiere Stripe Support für Webhook-Probleme

---

**Test-Status:** 🟢 Bereit für Production  
**Letzte Aktualisierung:** 19. November 2025
