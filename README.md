<h1 align="center">UFC Fight Prediction Web App</h1>

<p align="center">
  A machine learning web application that predicts the outcome of UFC and MMA matchups.
  <br />
  Select two fighters, get the predicted winner with win probabilities, and retrain the model with new results, all from the browser.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.9%2B-blue?logo=python&logoColor=white" alt="Python" />
  <img src="https://img.shields.io/badge/Flask-Backend-000000?logo=flask&logoColor=white" alt="Flask" />
  <img src="https://img.shields.io/badge/scikit--learn-Model-F7931E?logo=scikitlearn&logoColor=white" alt="scikit-learn" />
  <img src="https://img.shields.io/badge/pandas-Data-150458?logo=pandas&logoColor=white" alt="pandas" />
  <img src="https://img.shields.io/badge/License-MIT-green" alt="License" />
</p>

---

## Overview

This project serves a trained machine learning model through a clean Flask web interface. A user picks two fighters, and the app returns the predicted winner along with a win probability for each. The model can also be retrained directly from the browser by uploading new fight results or entering a single fight by hand.

The prediction logic is fully point-in-time, meaning each fighter's features are computed only from fights that happened before the matchup. This prevents any future information from leaking into the prediction.

## Features

- Predict the winner of any matchup between two fighters
- Win probability shown for both fighters
- Searchable fighter list with key career stats
- Retrain the model by uploading a CSV of new fights
- Retrain by entering a single fight result manually
- Clean REST API powering the frontend

## How Prediction Works

For each fighter, the model uses five features computed from their fight history:

| Feature | Description |
| --- | --- |
| Age | Fighter age at the time of the fight |
| Layoff | Days since the fighter's previous fight |
| Win percentage | Career wins divided by total fights |
| Finish rate | KO, TKO and submission wins as a share of wins |
| Decision win rate | Decision wins as a share of wins |

The model compares Fighter A and Fighter B on these five features and predicts the winner.

## Project Structure

```
.
├── app.py                   # Flask app and API routes
├── ufc_pipeline.py          # Model functions (build, train, retrain, predict)
├── requirements.txt         # Python dependencies
├── templates/
│   └── index.html           # Web interface
├── static/                  # CSS and JavaScript
├── ufc_model.joblib         # Trained model
├── ufc_scaler.joblib        # Feature scaler
├── fighter_features.csv     # Latest features for every known fighter
├── fights_history.csv       # Full fight history used for training
├── fighters_profiles.csv    # Fighter profiles including date of birth
└── new_results_template.csv # Template for adding new fights
```

## Getting Started

### Run locally

```bash
# 1. Install dependencies
pip install -r requirements.txt

# 2. Start the app
python app.py

# 3. Open in the browser
# http://127.0.0.1:5000
```

### Deploy online

The app runs on any host that supports a Python web server, such as Render.

1. Push the project to a GitHub repository.
2. On Render, create a new **Web Service** and connect the repository.
3. Use these settings:

   | Setting | Value |
   | --- | --- |
   | Build Command | `pip install -r requirements.txt` |
   | Start Command | `gunicorn app:app` |
   | Instance Type | Free |

4. Deploy. The app goes live at the URL Render provides.

> On a free instance the app sleeps when idle. The first request after sleeping can take up to a minute to wake, then it responds normally.

## API Reference

<details>
<summary><strong>GET /api/fighters</strong> — list all fighters with stats</summary>

```json
[
  {
    "name": "Fighter Name",
    "age": 29.5,
    "layoff_days": 210,
    "win_pct": 0.62,
    "finish_rate": 0.4,
    "decision_rate": 0.6,
    "prior_fights": 12,
    "prior_wins": 8
  }
]
```
</details>

<details>
<summary><strong>POST /api/predict</strong> — predict a matchup</summary>

Request:

```json
{
  "fighter_a": "Fighter A Name",
  "fighter_b": "Fighter B Name"
}
```

Response:

```json
{
  "predicted_winner": "Fighter A Name",
  "Fighter A Name": 0.61,
  "Fighter B Name": 0.39
}
```
</details>

<details>
<summary><strong>POST /api/retrain</strong> — retrain with new fight results</summary>

Accepts either a CSV file upload or a single fight as JSON.

CSV upload: a file with columns `Event_Date, Fighter_1, Fighter_2, Winner, Method`.

Single fight as JSON:

```json
{
  "Event_Date": "2026-05-10",
  "Fighter_1": "Fighter One",
  "Fighter_2": "Fighter Two",
  "Winner": "Fighter One",
  "Method": "Decision"
}
```

Response:

```json
{
  "status": "success",
  "message": "Model retrained successfully!",
  "total_fights": 10817
}
```
</details>

## Adding New Fights

New fight rows need five columns:

- `Event_Date` in the format `YYYY-MM-DD`
- `Fighter_1`
- `Fighter_2`
- `Winner`, which must match Fighter_1 or Fighter_2
- `Method`, one of `KO/TKO`, `Submission`, or `Decision`

Use `new_results_template.csv` as a starting point.

## Model Performance

Tested on the most recent unseen fights, not used during training:

| Metric | Score |
| --- | --- |
| Accuracy | about 62% |
| AUC | about 0.67 |

These numbers are in line with public UFC prediction baselines for simple feature sets. Accuracy is limited by the five simple features, not by the model. Adding features such as reach, striking stats, and recent form can raise accuracy in a future version.

## Tech Stack

- **Backend:** Python, Flask
- **Model:** scikit-learn
- **Data:** pandas
- **Frontend:** HTML, CSS, JavaScript
- **Serving:** gunicorn

## License

Released under the MIT License.
