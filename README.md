<div align="center">

# 🦐 AquaMark

**B2B Aquaculture Seed Exchange & Direct Settlement Platform**

[[https://img.shields.io/badge/Web%20App-aquamark.pages.dev-0d9488?style=for-the-badge]](https://aquamark.pages.dev)
[[https://img.shields.io/badge/Android%20APK-v1.0.0--beta-16a34a?style=for-the-badge]](https://github.com/nagavarunsandeep/AquaMark/releases)
[[https://img.shields.io/badge/Language-English%20%7C%20%E0%B0%A4%E0%B1%86%E0%B0%B2%E0%B1%81%E0%B0%97%E0%B1%81-2563eb?style=for-the-badge]](#)

Connecting **Shrimp Farmers (Buyers)**, **CAA-Verified Hatcheries (Sellers)**, and **Aquaculture Brokers** across Coastal Andhra Pradesh with transparent batch discovery, packing slot booking, and instant digital settlements.

</div>

---

## 📸 App Screenshots *(Tap any image to zoom)*

| | | | | | |
| :---: | :---: | :---: | :---: | :---: | :---: |
| <img width="160" alt="Screen 1" src="https://github.com/user-attachments/assets/005aab5b-2ae0-4295-a19c-4587d584cf43" /> | <img width="160" alt="Screen 2" src="https://github.com/user-attachments/assets/66c99a03-4da0-48e2-94ef-a3ed47eed27d" /> | <img width="160" alt="Screen 3" src="https://github.com/user-attachments/assets/24741c2f-7ba6-46b1-a24a-93fb1305cecf" /> | <img width="160" alt="Screen 4" src="https://github.com/user-attachments/assets/7b23191f-1de9-4f44-82d8-d3d90a9e0ae1" /> | <img width="160" alt="Screen 5" src="https://github.com/user-attachments/assets/29c750aa-774d-48bf-806e-e255123a2226" /> | <img width="160" alt="Screen 6" src="https://github.com/user-attachments/assets/bc478304-fced-42f5-82c0-c55b085f7409" /> |

---

## ✨ Key Features by Portal

| Portal | Core Capabilities |
| :--- | :--- |
| **🧑‍🌾 Buyer (Farmer)** | • Browse verified seed batches by species, broodstock line, coastal zone, and PL stage<br>• Book packing slots with **5% advance**, custom partial, or full payment via Razorpay<br>• Instant **QR Packing Gate Pass**, digital receipts, and balance payment tracking<br>• Built-in **DOC 1–110 Feeding Chart**, Pond Manager, and Water Lab SOS tools |
| **🏭 Seller (Hatchery)** | • Publish and edit live seed batches with dynamic stock & pause controls<br>• Upload **PCR lab certificates**, seed photos, and tank videos via Backblaze B2<br>• Scan Buyer **QR Gate Passes** at packing for instant order verification<br>• Manage Hatchery profile, Google Maps pin, and bank/UPI payout details |
| **🤝 Mediator (Broker)** | • Maintain a farmer directory and place seed bookings on behalf of farmers<br>• Track broker margins, settlements, and live dispatch updates automatically |
| **🛡️ Super Admin** | • Dedicated console (`?portal=admin`) for bookings, dispatch queue, hatcheries & brokers<br>• Analytics, security alerts, portal announcements, and 2-tier **Support Ticket Desk** |

---

## 🛠️ Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React + Vite + Tailwind CSS (PWA) | Mobile-first responsive UI, bilingual **English / Telugu**, offline detection |
| **Database & Auth** | Supabase (PostgreSQL + Auth) | User accounts, batches, bookings, key-value store, 6-digit Email OTP |
| **Hosting & API** | Cloudflare Pages + Functions (`_worker.js`) | Global edge hosting and secure serverless API routes |
| **Media Storage** | Backblaze B2 (`aquamark-storage`) | Zero-egress cloud storage for PCR PDFs, seed photos, and tank videos |
| **Payments** | Razorpay Checkout | Unified UPI, Cards, Netbanking, and Bank Transfer with verification |
| **Transactional Email** | Brevo SMTP | Reliable 6-digit OTP delivery for sign-up and password recovery |

---

## 📂 Project Structure

```text
AquaMark/
├── public/
│   ├── _worker.js          # Cloudflare Pages Functions (Razorpay & Backblaze B2 APIs)
│   ├── manifest.webmanifest
│   └── icons / assets
├── src/
│   ├── App.jsx             # Main Buyer, Seller, Broker portals & Auth/Policy views
│   ├── SuperAdmin.jsx      # Executive Super Admin Console
│   ├── supabaseClient.js   # Supabase client configuration
│   ├── main.jsx
│   └── index.css
├── index.html
├── vite.config.js
└── package.json
