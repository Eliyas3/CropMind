# CropMind — AI-Powered Smart Agriculture & Farm-to-Market Platform

**CropMind** is an integrated smart agriculture ecosystem that combines **IoT Field Monitoring**, **AI Plant Disease Detection**, **Voice Assistant (XiaoZhi MCP)**, and a **Direct Farm-to-Market Marketplace** into one unified web platform.

---

## 1. Problem & Solution
- **Problem:** Farmers often lack real-time soil/weather insights, struggle to identify crop diseases early, and lose profits to middlemen without transparent Mandi price benchmarks.
- **Solution:** CropMind connects hardware sensors, deep learning computer vision, voice AI, and direct agricultural trade in a single dashboard.

---

## 2. Core Modules & Features

| Module | What It Does |
|---|---|
| **CropMind IoT Monitoring & Sensor Telemetry** | Reads live Temperature, Humidity, Soil Moisture, and Rain Status from ESP8266 sensors & ThingSpeak cloud sync, updates live charts via Socket.IO, and combines with 5-day weather forecasts. |
| **AI Crop Advisory** | Recommends whether to irrigate, calculates water need, suggests suitable crops for current conditions, and flags disease risk. |
| **AI Plant Disease Detection** | Classifies uploaded leaf images using a trained **Swin Transformer** (`swin_base_patch4_window7_224`) across **13 plant disease classes** (Apple, Corn, Grape, Potato, Tomato), showing top-5 probabilities, symptoms, causes, treatment, and fertilizer advice. |
| **My Farm (Marketplace, Orders, Logistics, Market Prices)** | Farmers list produce, buyers place orders, track 8-stage delivery logistics, estimate transport costs, and compare live AGMARKNET/eNAM Mandi benchmark prices. |
| **FPO & Admin Dashboards** | Manage Farmer Producer Organizations (bulk stock pooling) and platform-wide verification/metrics (passcode-protected Admin Dashboard). |
| **XiaoZhi Voice Assistant (MCP)** | Lets farmers ask by voice about live sensor data, irrigation water percentage required, suitable crops, disease-prevention fertilizers/pesticides, marketplace listings, and outside Mandi rates. |
| **Dark / Light Mode** | Full theme toggle in the top header with saved user preference. |

---

## 3. System Architecture

1. **Frontend (`public/`):** HTML5, CSS3 (Light/Dark theme), Vanilla JavaScript, Chart.js, Socket.IO client.
2. **Backend (`server.js`, `routes/`, `database.js`):** Node.js + Express + Socket.IO + SQLite (`better-sqlite3`), plus automatic ThingSpeak cloud sync every 15 seconds.
3. **AI Microservice (`ai_service/inference.py`):** Python Flask server (port `5001`) running PyTorch + `timm` Swin Transformer inference.
4. **IoT Hardware (`ESP8266.ino`):** NodeMCU ESP8266 + DHT11 + Soil Moisture + Rain Sensor + SSD1306 OLED, pushing data to ThingSpeak & local Express server.
5. **Voice MCP (`ai_service/cropmind_mcp.py`):** Python MCP server bridging XiaoZhi Voice Assistant to CropMind REST APIs.

---

## 4. How to Run in VS Code

### Terminal 1 — AI Disease Detection Service (port `5001`)
```powershell
python ai_service\inference.py
```

### Terminal 2 — Backend & Frontend Server (port `4001`)
```powershell
node server.js
```

Open **http://localhost:4001** in your browser.

*(Or run both together with `.\start_cropmind.ps1`.)*

---

## 5. Demo Access Credentials
- **Farmer:** `Farmer` / `farm123`
- **Buyer:** `apex_foods` / `buyer123`
- **FPO:** `sahyadri_fpo` / `fpo123`
- **Logistics:** `greenroute_logistics` / `trans123`
- **Admin Dashboard Passcode:** `1234`

---

## 6. Team Contributions
- **D. Pavan:** Research Analysis, ML Algorithms
- **MD. Eliyas Khan:** IoT Integration, Website Backend
- **G. Ramesh:** ML Models Training, ML Analytics
- **K. Vamshi Krishna:** Frontend, Data Collection
- **Vaibhav Sharma:** Databases, Model Accuracy Analyzer
- **Vureti Praveen:** Website Marketplace Integration Module, Ecosystem Development
