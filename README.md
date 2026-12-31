# Car Survival Battleground

1. Run `npm install`.
2. In the Firebase console add a Web app.
3. Authentication > Sign-in method: enable **Anonymous** and **Google**.
4. Create a **Realtime Database**, paste `database.rules.json` into its Rules tab and publish.
5. Copy `.env.example` to `.env` and fill in all five values (the database URL is shown on the Realtime Database page).
6. `npm run dev` to play, `npm run build` to host. Add your domain under Authentication > Settings > Authorized domains.

Game data is saved only in Realtime Database. Firebase Authentication keeps its own sign-in session in the browser.
Without `.env`, progress lasts only until the page is closed.
Scores are sent by the browser, so a determined player could fake one.
