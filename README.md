# Casting Board: Social Media Intern

A shortlist page for picking the social media intern. Open `index.html` in a browser (double-click works).

## Views
- **Board**: every applicant as a card, re-ranked live by the "What matters most" sliders. Filter by tier.
- **Profile**: one person in depth: samples with real stats, frame strips from their videos, their own words, resume summary, strengths and watch-outs, three AI reviewers (Claude, DeepSeek, Gemini), tailored interview questions and a test task. Use the left rail or the arrow keys to switch people.
- **Compare**: two or three people side by side. A star marks the best value in each row.

## Kavya's desk
On each profile: Shortlist / Maybe / Pass, notes, your own scores (they change the ranking), and "Add a sample" for links people send later. Everything saves in your browser. Use **Export my notes** to save a JSON file and **Import** to load it on another device.

## Data
- `data/applicants.json`: form answers, resume summaries, scores and verdicts (no phone numbers or emails).
- `data/gemini-take.json`: archetypes, hooks, interview questions, test tasks (Gemini).
- `data/deepseek-review.json`: independent ranking and notes (DeepSeek).
- `data/media-youtube.json`, `data/media-web.json`: collected sample stats and images.
- After editing any JSON, run `node build.mjs` to refresh `data/bundle.js`.
