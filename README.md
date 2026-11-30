# Smart Waste Management & Municipal Alert System

An IoT-enabled smart dustbin monitoring platform built with an **ESP32 DevKit**, an **HC-SR04 Ultrasonic Distance Sensor**, a **Node.js/Express** backend deployed on **Render**, and a **React (Vite)** Municipal Command Dashboard deployed on **Vercel**.

---

## System Architecture

```text
HC-SR04 Ultrasonic Sensor (TRIG: GPIO 5, ECHO: GPIO 18)
        │
        ▼ (5-second continuous threshold check: distance <= 10.0 cm)
ESP32 DevKit (WiFiClientSecure HTTPS POST)
        │
        ▼
Express Backend on Render (/api/bin/update)
        │
        ▼ (Live polling via GET /api/bin)
React Municipal Command Dashboard on Vercel

## Project Structure

smart-dustbin/
├── backend/
│   ├── server.js          # Express REST API (/api/bin & /api/bin/update)
│   ├── package.json
│   └── .env               # Local environment variables (gitignored)
├── frontend/
│   ├── src/
│   │   └── App.jsx        # Product Overview & Municipal Command Dashboard
│   ├── package.json
│   └── .env               # Local Vite environment variables (gitignored)
├── firmware/
│   └── smart_dustbin.ino  # ESP32 C++ Ultrasonic + WiFiClientSecure sketch
├── .gitignore
└── README.md# smart_dustbin
