# FitMate — AI-Powered Fitness App

FitMate is an Android fitness app that helps users track their diet, workouts, and health metrics with the help of AI.

---

## Team

| Name | GitHub | Module |
|---|---|---|
| Md Emon Hossain | [muhammad-emon](https://github.com/muhammad-emon) | Authentication, Diet Plan, Admin Panel |
| Tasnin Adiba Orny | [tasnin-adiba-orny](https://github.com/tasnin-adiba-orny) | Workout Planner, Dashboard |
| Md Khademul Islam | [mdkhademul04-stack](https://github.com/mdkhademul04-stack) | Health Metrics, Subscription Plan |
| Main Uddin | [mainuddin332](https://github.com/mainuddin332) | AI Chatbot, Feedback, Profile |

---

## Tech Stack

- React Native (Expo)
- Firebase Authentication & Firestore
- OpenAI API

---

## Features

- User authentication (login, signup, password reset)
- AI-generated weekly Bangladeshi diet plans with macro breakdown
- Personalized workout routines (rule-based + AI generation) with YouTube tutorials
- Health metrics — BMI, BMR, TDEE, Body Fat, Ideal Weight, Water Intake, Macros & AI Health Analysis
- Intermittent fasting tracker with history
- AI fitness coach chatbot (Zenith)
- Subscription tiers (Free, Pro, Ultra) with monthly usage limits
- Admin panel for user management (ban/unban, delete, feedback review)
- Jest unit test suite

---

## How to Run

1. Create a `.env` file in the project root with your OpenAI API key:
   ```env
   EXPO_PUBLIC_OPENAI_KEY=your_openai_api_key_here
   ```
2. Install dependencies and start Expo:
   ```bash
   npm install
   npx expo start
   ```
3. Scan the QR code with the **Expo Go** app on your phone.

## Running Unit Tests

```bash
npm test
npm run test:coverage
```
