# AniQuiz

A fast-paced anime character guessing game. Pick your anime in the lobby, choose
difficulty / time limit / question count, then name the character in the picture
before the timer runs out. Signed-in players get persistent stats, streaks,
favourites, friends, and a leaderboard. Guests can play instantly — scores just
aren't saved.

Built with React 19 + TypeScript + Vite, React Router, and Firebase
(Auth + Firestore). Anime data comes from the [Jikan API](https://jikan.moe)
(MyAnimeList) and character data/art from the [AniList API](https://anilist.co).

## Getting started

```bash
npm install
cp .env.example .env   # then fill in your Firebase web app keys
npm run dev
```

### Firebase setup

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com).
2. Enable **Authentication** → Email/Password and Google providers.
3. Create a **Cloud Firestore** database.
4. Copy `.env.example` to `.env` and fill in the `VITE_FIREBASE_*` values from
   your web app configuration.
5. Deploy the bundled security rules and indexes:
   ```bash
   firebase deploy --only firestore
   ```
   (requires `npm i -g firebase-tools` and `firebase login`)

If no Firebase keys are configured, the app still runs: guests can play the
quiz, but accounts, profiles, friends, and the leaderboard stay empty.

## Scripts

| Command           | Description                                  |
| ----------------- | -------------------------------------------- |
| `npm run dev`     | Start the Vite dev server                    |
| `npm run build`   | Type-check and build for production (`dist/`)|
| `npm run preview` | Preview the production build                 |
| `npm run lint`    | Run ESLint                                   |
| `npm test`        | Run unit tests (Vitest)                      |

## How it works

- **Lobby** (`src/pages/lobby`) — search anime via Jikan, build a selection,
  pick difficulty/time/questions. Stored as a game session (persisted in
  `sessionStorage`, so refreshing mid-quiz keeps your game).
- **Play** (`src/pages/play`, logic in `src/features/quiz/useQuizGame.ts`) —
  each round fetches characters for a random selected anime from AniList
  (best title match, 1-hour in-memory cache). Difficulty controls the answer
  pool: Easy = most popular characters, Normal = top 65%, Hard = anyone.
  Three distractors come from the same anime.
- **Results** — score + per-round breakdown. Logged-in players' sessions are
  written to Firestore atomically (session doc + updated aggregates).
- **Profile / Leaderboard / Friends** — stats (quizzes, accuracy, current &
  best streaks, favourite anime), a GitHub-style streak calendar, username
  search with friend requests, and a top-25 leaderboard by average score.

## Data model (Firestore)

```
users/{uid}                    identity + denormalized aggregates
  uid, username, usernameLower, provider, createdAt
  totalQuizzesPlayed, totalQuestionsAttempted, totalCorrectAnswers
  averageScore (%), currentStreak, bestStreak, lastPlayedAt
  favoriteAnime[], activityDays[], dailyActivityCounts{YYYY-MM-DD: n}
  (no email stored — it lives in Firebase Auth only)

users/{uid}/games/{sessionId}  one doc per finished quiz
  animeTitle, score, totalRounds, timestamp, rounds[{animeTitle, score, timestamp}]

friendships/{uidA__uidB}       sorted-uid deterministic ID
  members[2], requesterUid/Username, addresseeUid/Username
  status: "pending" | "accepted", createdAt, updatedAt, acceptedAt
```

## Project structure

```
src/
  providers/        AuthProvider, GameSessionProvider
  contexts/         context definitions + hooks (useAuth, useGameSession)
  features/quiz/    useQuizGame — the quiz state machine / timers
  pages/            Home, Lobby, Play, Results, Profile, Users, Leaderboard,
                    Settings, About, auth/Login, auth/Register, NotFound
  components/       Navbar, ChoiceBox, SearchDropdown, profile widgets, guards
  services/         auth-facing Firestore services (users, friends)
  auth/             playerAuth (email/password + Google)
  api/              Jikan + AniList clients, in-memory cache
  lib/              pure stats helpers, username validation
  constants/        paths, colours, limits, API URLs
  types/            game domain types, AniList API types
```

## Deployment

`npm run build` produces `dist/`. Deploy to Firebase Hosting (config in
`firebase.json`, SPA rewrite included):

```bash
firebase deploy --only hosting
```

## Notes

- There is no custom backend — all persistence is Firebase Auth + Firestore,
  governed by `firestore.rules` in this repo.
- Jikan is rate-limited; failed searches degrade to an empty result list.
